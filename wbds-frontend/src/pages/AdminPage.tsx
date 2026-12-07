import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Lock, LogOut, Plus, Shield, Trash2 } from 'lucide-react';
import { ApiError, getStoredAdminToken, setStoredAdminToken } from '../api/client';
import {
  adminLogin,
  createAdminRule,
  fetchAdminDashboardOfflineFallback,
  fetchAdminKpis,
  fetchAdminLogs,
  fetchAdminQueue,
  fetchAdminRules,
  moderateAdminThread,
  updateAdminRule,
} from '../api/endpoints';
import type {
  AdminKpis,
  AdminQueueItem,
  DoxxAction,
  DoxxRule,
  ModerationLog,
} from '../api/types';
import { useSession } from '../context/SessionContext';

type AdminTab = 'queue' | 'rules' | 'logs';

export const AdminPage: React.FC = () => {
  const { isBackendOnline } = useSession();
  const [adminToken, setAdminToken] = useState<string | null>(() => getStoredAdminToken());
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('queue');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [kpis, setKpis] = useState<AdminKpis | null>(null);
  const [queue, setQueue] = useState<AdminQueueItem[]>([]);
  const [editedSanitized, setEditedSanitized] = useState<Record<string, string>>({});
  const [rules, setRules] = useState<DoxxRule[]>([]);
  const [logs, setLogs] = useState<ModerationLog[]>([]);

  const [newRuleName, setNewRuleName] = useState('');
  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleAction, setNewRuleAction] = useState<DoxxAction>('REDACT');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const syncQueueDrafts = useCallback((items: AdminQueueItem[]) => {
    setEditedSanitized((prev) => {
      const next: Record<string, string> = {};
      for (const item of items) {
        next[item.id] = prev[item.id] ?? item.sanitizedContent;
      }
      return next;
    });
  }, []);

  const loadDashboard = useCallback(async () => {
    if (isBackendOnline === false) {
      const demo = await fetchAdminDashboardOfflineFallback();
      setKpis(demo.kpis);
      setQueue(demo.queue);
      syncQueueDrafts(demo.queue);
      setRules(demo.rules);
      setLogs(demo.logs);
      return;
    }

    if (!getStoredAdminToken()) return;
    try {
      const [k, q, r, l] = await Promise.all([
        fetchAdminKpis(),
        fetchAdminQueue(),
        fetchAdminRules(),
        fetchAdminLogs(),
      ]);
      setKpis(k);
      setQueue(q);
      syncQueueDrafts(q);
      setRules(r);
      setLogs(l);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStoredAdminToken(null);
        setAdminToken(null);
        setError('Tu sesión JWT expiró. Ingresa nuevamente.');
      } else if (err instanceof ApiError && err.isNetworkError) {
        const demo = await fetchAdminDashboardOfflineFallback();
        setKpis(demo.kpis);
        setQueue(demo.queue);
        syncQueueDrafts(demo.queue);
        setRules(demo.rules);
        setLogs(demo.logs);
      } else {
        setError(err instanceof ApiError ? err.message : 'No pudimos cargar el panel de moderación.');
      }
    }
  }, [isBackendOnline, syncQueueDrafts]);

  useEffect(() => {
    let active = true;
    loadDashboard().catch(() => {
      if (active) setError('Error al sincronizar el panel de moderación.');
    });
    return () => {
      active = false;
    };
  }, [loadDashboard, adminToken]);

  const handleUseDemoAccount = () => {
    setUsername('admin');
    setPassword('AdminWbds2026!');
    setError(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (isBackendOnline === false) {
      await loadDashboard();
      return;
    }

    setLoginBusy(true);
    try {
      const res = await adminLogin(username.trim(), password);
      setStoredAdminToken(res.accessToken);
      setAdminToken(res.accessToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Credenciales inválidas.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleModerate = async (threadId: string, decision: 'APPROVE_CENSORED' | 'PURGE') => {
    setError(null);
    setNotice(null);
    if (isBackendOnline === false) {
      setError('Conecta la API para aplicar acciones reales de moderación.');
      return;
    }

    const item = queue.find((q) => q.id === threadId);
    const sanitizedContent =
      decision === 'APPROVE_CENSORED'
        ? (editedSanitized[threadId] ?? item?.sanitizedContent ?? '').trim()
        : undefined;

    setBusyAction(`mod-${threadId}`);
    try {
      await moderateAdminThread(threadId, { decision, sanitizedContent });
      setNotice(
        decision === 'APPROVE_CENSORED'
          ? 'Publicación aprobada con censura aplicada.'
          : 'Publicación purgada definitivamente.',
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo moderar la publicación.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (isBackendOnline === false) {
      setError('Conecta la API para guardar nuevas reglas Anti-Doxx.');
      return;
    }

    setBusyAction('create-rule');
    try {
      await createAdminRule({
        name: newRuleName.trim(),
        pattern: newRulePattern.trim(),
        action: newRuleAction,
      });
      setNewRuleName('');
      setNewRulePattern('');
      setNotice('Regla Anti-Doxx creada y activada.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al crear la regla.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleRule = async (rule: DoxxRule) => {
    setError(null);
    setNotice(null);
    if (isBackendOnline === false) {
      setError('Conecta la API para actualizar reglas Anti-Doxx.');
      return;
    }

    setBusyAction(`rule-${rule.id}`);
    try {
      await updateAdminRule(rule.id, { isActive: !rule.isActive });
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar la regla.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleLogout = () => {
    setStoredAdminToken(null);
    setAdminToken(null);
    setNotice(null);
    setError(null);
  };

  if (!adminToken && isBackendOnline !== false) {
    return (
      <div style={{ maxWidth: 440, margin: '28px auto' }}>
        <form
          className="wbds-card wbds-card-accent"
          onSubmit={handleLogin}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Lock size={20} color="var(--panca-blush)" />
            <h1 className="wbds-h3" style={{ margin: 0 }}>Panel de Moderación</h1>
          </div>

          <p className="wbds-muted" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.45 }}>
            Inicia sesión con tu cuenta de moderación JWT para revisar cuarentena, reglas Anti-Doxx y auditoría.
          </p>

          <div>
            <label className="wbds-label" htmlFor="adm-user">Usuario</label>
            <input
              id="adm-user"
              className="wbds-input"
              placeholder="admin"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="wbds-label" htmlFor="adm-pass">Contraseña</label>
            <input
              id="adm-pass"
              type="password"
              className="wbds-input"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div className="wbds-pill wbds-pill-warn" style={{ borderRadius: 10, padding: '9px 12px' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {import.meta.env.DEV ? (
              <button type="button" className="wbds-icon-btn" onClick={handleUseDemoAccount}>
                Usar cuenta demo
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="wbds-btn wbds-btn-primary" disabled={loginBusy}>
              <Shield size={15} />
              <span>{loginBusy ? 'Validando...' : 'Ingresar'}</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="wbds-page-header">
        <div>
          <h1 className="wbds-h2">Panel de Moderación</h1>
          <p className="wbds-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
            Control de cuarentena, reglas Anti-Doxx y bitácora de auditoría.
          </p>
        </div>

        {adminToken && (
          <button type="button" className="wbds-btn wbds-btn-sm wbds-btn-danger" onClick={handleLogout}>
            <LogOut size={14} />
            <span>Cerrar sesión</span>
          </button>
        )}
      </header>

      {error && (
        <div className="wbds-pill wbds-pill-warn" style={{ borderRadius: 12, padding: '10px 14px' }}>
          {error}
        </div>
      )}

      {notice && (
        <div className="wbds-pill wbds-pill-caliz" style={{ borderRadius: 12, padding: '10px 14px' }}>
          <CheckCircle2 size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* 4 KPI Cards */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 12,
        }}
      >
        <div className="wbds-card" style={{ padding: 16 }}>
          <div className="wbds-muted" style={{ fontSize: '0.78rem' }}>Hilos activos</div>
          <div className="wbds-mono" style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: 4 }}>
            {kpis?.activeThreads ?? '—'}
          </div>
        </div>

        <div className="wbds-card" style={{ padding: 16 }}>
          <div className="wbds-muted" style={{ fontSize: '0.78rem' }}>Datos interceptados</div>
          <div className="wbds-mono" style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--panca-blush)', marginTop: 4 }}>
            {kpis?.regexHits ?? '—'}
          </div>
        </div>

        <div className="wbds-card" style={{ padding: 16 }}>
          <div className="wbds-muted" style={{ fontSize: '0.78rem' }}>En cuarentena</div>
          <div className="wbds-mono" style={{ fontSize: '1.65rem', fontWeight: 800, color: '#f9d988', marginTop: 4 }}>
            {kpis?.quarantineThreads ?? '—'}
          </div>
        </div>

        <div className="wbds-card" style={{ padding: 16 }}>
          <div className="wbds-muted" style={{ fontSize: '0.78rem' }}>Disfraces activos</div>
          <div className="wbds-mono" style={{ fontSize: '1.65rem', fontWeight: 800, color: '#d6f5bd', marginTop: 4 }}>
            {kpis?.activeSessions ?? '—'}
          </div>
        </div>
      </section>

      {/* 3 Clean Tabs */}
      <div className="wbds-chips" role="tablist" aria-label="Espacios de moderación">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'queue'}
          className={`wbds-chip ${tab === 'queue' ? 'active' : ''}`}
          onClick={() => setTab('queue')}
        >
          Cola de cuarentena ({queue.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'rules'}
          className={`wbds-chip ${tab === 'rules' ? 'active' : ''}`}
          onClick={() => setTab('rules')}
        >
          Reglas Anti-Doxx ({rules.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'logs'}
          className={`wbds-chip ${tab === 'logs' ? 'active' : ''}`}
          onClick={() => setTab('logs')}
        >
          Auditoría ({logs.length})
        </button>
      </div>

      {/* Tab 1: Cola de cuarentena */}
      {tab === 'queue' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {queue.length === 0 ? (
            <div className="wbds-card wbds-empty-state">
              No hay publicaciones pendientes en cuarentena.
            </div>
          ) : (
            queue.map((item) => {
              const draftText = editedSanitized[item.id] ?? item.sanitizedContent;
              const isBusy = busyAction === `mod-${item.id}`;

              return (
                <article
                  key={item.id}
                  className="wbds-card"
                  style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.94rem' }}>{item.alias}</strong>
                      <span className="wbds-pill">{item.channel}</span>
                      <span className="wbds-mono wbds-muted" style={{ fontSize: '0.74rem' }}>
                        {item.id.slice(0, 8)}
                      </span>
                    </div>
                    <span className="wbds-pill wbds-pill-warn wbds-mono">
                      {item.reportCount} reportes
                    </span>
                  </div>

                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'rgba(125, 17, 25, 0.2)',
                      border: '1px solid rgba(212, 75, 66, 0.45)',
                    }}
                  >
                    <div className="wbds-mono" style={{ fontSize: '0.72rem', color: 'var(--panca-blush)', marginBottom: 4 }}>
                      ORIGINAL
                    </div>
                    <div style={{ fontSize: '0.88rem', lineHeight: 1.5, color: '#ffd7cf' }}>
                      {item.originalContent}
                    </div>
                  </div>

                  <div>
                    <label className="wbds-label" htmlFor={`san-${item.id}`}>
                      Versión censurada
                    </label>
                    <textarea
                      id={`san-${item.id}`}
                      className="wbds-textarea"
                      rows={3}
                      value={draftText}
                      onChange={(e) =>
                        setEditedSanitized((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="wbds-btn wbds-btn-sm wbds-btn-caliz"
                      onClick={() => void handleModerate(item.id, 'APPROVE_CENSORED')}
                      disabled={isBusy}
                    >
                      <CheckCircle2 size={14} />
                      <span>Aprobar censurado</span>
                    </button>
                    <button
                      type="button"
                      className="wbds-btn wbds-btn-sm wbds-btn-danger"
                      onClick={() => void handleModerate(item.id, 'PURGE')}
                      disabled={isBusy}
                    >
                      <Trash2 size={14} />
                      <span>Purgar</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* Tab 2: Reglas Anti-Doxx */}
      {tab === 'rules' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form
            className="wbds-card"
            onSubmit={handleCreateRule}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
              alignItems: 'end',
            }}
          >
            <div>
              <label className="wbds-label" htmlFor="rule-name">Nombre</label>
              <input
                id="rule-name"
                className="wbds-input"
                placeholder="Ej. RUC Peruano"
                value={newRuleName}
                onChange={(e) => setNewRuleName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="wbds-label" htmlFor="rule-pattern">Patrón Regex</label>
              <input
                id="rule-pattern"
                className="wbds-input wbds-mono"
                placeholder="\\b(10|20)\\d{9}\\b"
                value={newRulePattern}
                onChange={(e) => setNewRulePattern(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="wbds-label" htmlFor="rule-action">Acción</label>
              <select
                id="rule-action"
                className="wbds-select"
                value={newRuleAction}
                onChange={(e) => setNewRuleAction(e.target.value as DoxxAction)}
              >
                <option value="REDACT">REDACT</option>
                <option value="BLOCK">BLOCK</option>
                <option value="QUARANTINE">QUARANTINE</option>
              </select>
            </div>

            <button
              type="submit"
              className="wbds-btn wbds-btn-primary"
              disabled={busyAction === 'create-rule'}
            >
              <Plus size={15} />
              <span>{busyAction === 'create-rule' ? 'Guardando...' : 'Agregar regla'}</span>
            </button>
          </form>

          <div className="wbds-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="wbds-table-wrap">
              <table className="wbds-table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Patrón</th>
                    <th>Acción</th>
                    <th>Hits</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => (
                    <tr key={rule.id}>
                      <td style={{ fontWeight: 700 }}>{rule.name}</td>
                      <td>
                        <code className="wbds-mono wbds-muted" style={{ fontSize: '0.78rem' }}>
                          {rule.pattern}
                        </code>
                      </td>
                      <td>
                        <span className="wbds-pill wbds-mono" style={{ fontSize: '0.72rem' }}>
                          {rule.action}
                        </span>
                      </td>
                      <td className="wbds-mono">{rule.hitsCount}</td>
                      <td>
                        <button
                          type="button"
                          onClick={() => void handleToggleRule(rule)}
                          disabled={busyAction === `rule-${rule.id}`}
                          className={`wbds-btn wbds-btn-sm ${rule.isActive ? 'wbds-btn-caliz' : ''}`}
                        >
                          {rule.isActive ? 'ON' : 'OFF'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rules.length === 0 && (
                    <tr>
                      <td colSpan={5} className="wbds-empty-state">
                        Sin reglas configuradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Tab 3: Auditoría */}
      {tab === 'logs' && (
        <div className="wbds-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="wbds-table-wrap">
            <table className="wbds-table">
              <thead>
                <tr>
                  <th>Acción</th>
                  <th>Actor</th>
                  <th>Hilo</th>
                  <th>Metadata</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <span className="wbds-pill wbds-mono" style={{ fontSize: '0.74rem' }}>
                        {log.action}
                      </span>
                    </td>
                    <td>{log.admin?.username ?? 'Auto-Regex'}</td>
                    <td className="wbds-mono" style={{ fontSize: '0.78rem' }}>
                      {log.threadId ? log.threadId.slice(0, 8) : '—'}
                    </td>
                    <td>
                      <code className="wbds-mono wbds-muted" style={{ fontSize: '0.75rem' }}>
                        {log.metadata ? JSON.stringify(log.metadata) : '{}'}
                      </code>
                    </td>
                    <td className="wbds-muted" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                      {new Date(log.createdAt).toLocaleString('es-PE')}
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="wbds-empty-state">
                      No hay registros de auditoría todavía.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
