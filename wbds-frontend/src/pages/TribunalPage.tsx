import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, EyeOff, Flag, Gavel, ShieldCheck, Trash2 } from 'lucide-react';
import { ApiError } from '../api/client';
import { fetchThreads, fetchTribunalCases, reportThread, voteTribunalCase } from '../api/endpoints';
import type { ReportReason, ThreadSummary, TribunalCase, TribunalDecision } from '../api/types';
import { useSession } from '../context/SessionContext';
import { formatRelativeTime, renderRedactedText } from '../utils/format';

const REPORT_REASONS: Array<{ value: ReportReason; label: string; desc: string }> = [
  {
    value: 'DOXXING',
    label: 'DOXXING · Datos personales expuestos',
    desc: 'DNI, celular, dirección exacta, placa o nombres privados sin censura.',
  },
  {
    value: 'HARASSMENT',
    label: 'HARASSMENT · Acoso o difamación directa',
    desc: 'Hostigamiento dirigido o amenazas contra una persona identificable.',
  },
  {
    value: 'SPAM',
    label: 'SPAM · Flood o enlaces maliciosos',
    desc: 'Estafas, bots o ruido repetitivo en el muro.',
  },
];

export const TribunalPage: React.FC = () => {
  const { session, isBackendOnline } = useSession();

  const [activeThreads, setActiveThreads] = useState<ThreadSummary[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string>('');
  const [reason, setReason] = useState<ReportReason>('DOXXING');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [cases, setCases] = useState<TribunalCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [votingCaseId, setVotingCaseId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [threadsRes, casesRes] = await Promise.all([
        fetchThreads({ limit: 12 }),
        fetchTribunalCases(),
      ]);
      setActiveThreads(threadsRes.data.items);
      setCases(casesRes.data);
      setSelectedThreadId((prev) =>
        prev && threadsRes.data.items.some((t) => t.id === prev)
          ? prev
          : (threadsRes.data.items[0]?.id ?? ''),
      );
    } catch {
      setNotice({ kind: 'warn', text: 'No pudimos cargar los expedientes del Tribunal.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchThreads({ limit: 12 }), fetchTribunalCases()])
      .then(([threadsRes, casesRes]) => {
        if (!active) return;
        setActiveThreads(threadsRes.data.items);
        setCases(casesRes.data);
        if (threadsRes.data.items[0]?.id) {
          setSelectedThreadId(threadsRes.data.items[0].id);
        }
      })
      .catch(() => {
        if (active) setNotice({ kind: 'warn', text: 'No pudimos cargar los expedientes del Tribunal.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    if (!selectedThreadId) {
      setNotice({ kind: 'warn', text: 'Selecciona una publicación activa para reportar.' });
      return;
    }
    if (isBackendOnline === false) {
      setNotice({ kind: 'warn', text: 'Modo offline: conecta la API para registrar reportes.' });
      return;
    }
    if (!session) {
      setNotice({ kind: 'warn', text: 'Activa un disfraz en El Vestidor para enviar reportes.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await reportThread(selectedThreadId, {
        reason,
        note: note.trim() || undefined,
      });
      setNote('');
      setNotice({
        kind: 'ok',
        text: res.quarantined
          ? `Reporte enviado (${res.reportCount}). La publicación pasó a cuarentena.`
          : `Reporte registrado (${res.reportCount}). Gracias por cuidar la comunidad.`,
      });
      await loadData();
    } catch (err) {
      setNotice({
        kind: 'warn',
        text: err instanceof ApiError ? err.message : 'No pudimos enviar el reporte.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (caseId: string, decision: TribunalDecision) => {
    setNotice(null);
    if (isBackendOnline === false) {
      setNotice({ kind: 'warn', text: 'Modo offline: conecta la API para emitir tu voto.' });
      return;
    }
    if (!session) {
      setNotice({ kind: 'warn', text: 'Activa un disfraz en El Vestidor para votar en el Tribunal.' });
      return;
    }

    setVotingCaseId(caseId);
    try {
      const res = await voteTribunalCase(caseId, decision);
      setCases((prev) =>
        prev.map((c) =>
          c.id === caseId
            ? {
                ...c,
                myDecision: res.myDecision,
                deleteVotes: res.deleteVotes,
                censorKeepVotes: res.censorKeepVotes,
              }
            : c,
        ),
      );
      setNotice({
        kind: 'ok',
        text: decision === 'DELETE' ? 'Voto registrado: Eliminar definitivo.' : 'Voto registrado: Mantener censurado.',
      });
    } catch (err) {
      setNotice({
        kind: 'warn',
        text: err instanceof ApiError ? err.message : 'No pudimos registrar tu voto.',
      });
    } finally {
      setVotingCaseId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="wbds-page-header">
        <div>
          <h1 className="wbds-h2">Tribunal Comunitario</h1>
          <p className="wbds-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
            Revisión ciudadana de publicaciones reportadas por posible exposición de datos.
          </p>
        </div>
      </header>

      {notice && (
        <div
          className={`wbds-pill ${notice.kind === 'ok' ? 'wbds-pill-caliz' : 'wbds-pill-warn'}`}
          style={{ borderRadius: 12, padding: '10px 14px', width: 'fit-content', maxWidth: '100%' }}
        >
          <ShieldCheck size={16} />
          <span>{notice.text}</span>
        </div>
      )}

      <div className="wbds-split-5-7">
        {/* Left: Reportar publicación */}
        <section className="wbds-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flag size={18} color="var(--panca-ember)" />
            <h2 className="wbds-h3" style={{ margin: 0 }}>Reportar publicación</h2>
          </div>

          <form onSubmit={handleReportSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="wbds-label" htmlFor="tribunal-thread-select">
                Publicación activa
              </label>
              <select
                id="tribunal-thread-select"
                className="wbds-select"
                value={selectedThreadId}
                onChange={(e) => setSelectedThreadId(e.target.value)}
                disabled={activeThreads.length === 0}
              >
                {activeThreads.length === 0 ? (
                  <option value="">Sin publicaciones disponibles</option>
                ) : (
                  activeThreads.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.avatarEmoji} {t.alias} — {t.content.slice(0, 56)}
                      {t.content.length > 56 ? '...' : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="wbds-label" style={{ marginBottom: 0 }}>Motivo</span>
              {REPORT_REASONS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setReason(item.value)}
                  className={`wbds-card ${reason === item.value ? 'wbds-card-accent' : ''}`}
                  style={{
                    padding: '10px 12px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--chalk)' }}>
                    {item.label}
                  </span>
                  <span className="wbds-muted" style={{ fontSize: '0.78rem', lineHeight: 1.35 }}>
                    {item.desc}
                  </span>
                </button>
              ))}
            </div>

            <div>
              <label className="wbds-label" htmlFor="tribunal-note">
                Nota adicional (opcional)
              </label>
              <textarea
                id="tribunal-note"
                className="wbds-textarea"
                rows={2}
                placeholder="Indica qué dato personal aparece expuesto..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={280}
              />
            </div>

            <button
              type="submit"
              className="wbds-btn wbds-btn-primary"
              disabled={submitting || !selectedThreadId}
            >
              <Flag size={15} />
              <span>{submitting ? 'Enviando...' : 'Enviar reporte'}</span>
            </button>
          </form>

          {!session && (
            <p className="wbds-muted" style={{ margin: 0, fontSize: '0.8rem' }}>
              ¿Sin disfraz activo?{' '}
              <Link to="/disfraz" style={{ color: 'var(--panca-blush)', textDecoration: 'underline' }}>
                Actívalo en El Vestidor
              </Link>
              .
            </p>
          )}
        </section>

        {/* Right: Casos en cuarentena */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gavel size={18} color="var(--panca-blush)" />
            <h2 className="wbds-h3" style={{ margin: 0 }}>Casos en cuarentena ({cases.length})</h2>
          </div>

          {loading ? (
            <div className="wbds-card wbds-muted">Cargando casos en cuarentena...</div>
          ) : cases.length === 0 ? (
            <div className="wbds-card wbds-empty-state">
              <ShieldCheck size={26} color="var(--caliz-rim)" style={{ marginBottom: 8 }} />
              <p style={{ margin: 0 }}>No hay casos pendientes en cuarentena por ahora.</p>
            </div>
          ) : (
            cases.map((c) => {
              const totalVotes = c.deleteVotes + c.censorKeepVotes;
              const keepPct = totalVotes > 0 ? Math.round((c.censorKeepVotes / totalVotes) * 100) : 50;
              const isBusy = votingCaseId === c.id;

              return (
                <article
                  key={c.id}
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="wbds-pill wbds-pill-warn">
                        <EyeOff size={13} />
                        <span>Cuarentena</span>
                      </span>
                      <span className="wbds-pill wbds-pill-panca wbds-mono">
                        {c.reportCount} reportes
                      </span>
                    </div>
                    <span className="wbds-muted" style={{ fontSize: '0.8rem' }}>
                      {c.alias} · {c.channel ? `#${c.channel.slug}` : '#general'} · {formatRelativeTime(c.createdAt)}
                    </span>
                  </div>

                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: 'rgba(11, 11, 13, 0.58)',
                      border: '1px solid var(--line)',
                      color: 'var(--soft)',
                      lineHeight: 1.55,
                      fontSize: '0.94rem',
                    }}
                  >
                    {renderRedactedText(c.sanitizedContent)}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.78rem',
                        color: 'var(--mute)',
                      }}
                    >
                      <span>Mantener censurado: {keepPct}%</span>
                      <span>Eliminar: {100 - keepPct}%</span>
                    </div>
                    <div className="wbds-belief-track">
                      <div className="wbds-belief-yes" style={{ width: `${keepPct}%` }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`wbds-btn wbds-btn-sm ${
                        c.myDecision === 'DELETE' ? 'wbds-btn-primary' : 'wbds-btn-danger'
                      }`}
                      style={{ flex: '1 1 180px' }}
                      onClick={() => void handleVote(c.id, 'DELETE')}
                      disabled={isBusy}
                    >
                      <Trash2 size={14} />
                      <span>Eliminar definitivo ({c.deleteVotes})</span>
                    </button>

                    <button
                      type="button"
                      className={`wbds-btn wbds-btn-sm ${
                        c.myDecision === 'CENSOR_KEEP' ? 'wbds-btn-caliz' : ''
                      }`}
                      style={{ flex: '1 1 180px' }}
                      onClick={() => void handleVote(c.id, 'CENSOR_KEEP')}
                      disabled={isBusy}
                    >
                      <CheckCircle2 size={14} />
                      <span>Mantener censurado ({c.censorKeepVotes})</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
};
