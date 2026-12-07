import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  Archive,
  Bookmark,
  Clock,
  Flame,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  VenetianMask,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { fetchVault } from '../api/endpoints';
import { CHANNEL_META, type ThreadStatus, type VaultResponse } from '../api/types';
import { useSession } from '../context/SessionContext';
import { formatRelativeTime, renderRedactedText } from '../utils/format';

function statusPillClass(status: ThreadStatus): string {
  if (status === 'ACTIVE') return 'wbds-pill wbds-pill-caliz';
  if (status === 'QUARANTINE') return 'wbds-pill wbds-pill-warn';
  return 'wbds-pill wbds-pill-panca';
}

export const VaultPage: React.FC = () => {
  const { session, shortTokenCode, isBackendOnline, panicBurn, panicAndRotate } = useSession();
  const [vault, setVault] = useState<VaultResponse | null>(null);
  const [loadingVault, setLoadingVault] = useState(false);
  const [tab, setTab] = useState<'saved' | 'authored'>('saved');
  const [confirmPanic, setConfirmPanic] = useState(false);
  const [panicBusy, setPanicBusy] = useState(false);
  const [panicMessage, setPanicMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!session || isBackendOnline === false) {
      setVault(null);
      setLoadingVault(false);
      return () => {
        active = false;
      };
    }
    setLoadingVault(true);
    fetchVault()
      .then((res) => {
        if (active) {
          setVault(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setVault(null);
          if (err instanceof ApiError && !err.isNetworkError) {
            setError(err.message);
          }
        }
      })
      .finally(() => {
        if (active) setLoadingVault(false);
      });
    return () => {
      active = false;
    };
  }, [session, isBackendOnline]);

  const metrics = useMemo(() => {
    const authored = vault?.authoredThreads ?? [];
    const saved = vault?.savedThreads ?? [];
    return {
      authoredCount: authored.length,
      totalPanca: authored.reduce((sum, t) => sum + t.pancaCount, 0),
      savedCount: saved.length,
    };
  }, [vault]);

  const handlePanicBurn = async () => {
    setPanicBusy(true);
    setError(null);
    try {
      const msg = await panicBurn();
      setVault(null);
      setConfirmPanic(false);
      setPanicMessage(msg);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos quemar tu disfraz en este momento.');
    } finally {
      setPanicBusy(false);
    }
  };

  const handlePanicRotate = async () => {
    setPanicBusy(true);
    setError(null);
    try {
      const res = await panicAndRotate();
      setVault(null);
      setConfirmPanic(false);
      setPanicMessage(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No pudimos rotar tu identidad en este momento.');
    } finally {
      setPanicBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="wbds-page-header">
        <div>
          <h1 className="wbds-h2">Mi Baúl</h1>
          <p className="wbds-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
            Tu sesión efímera actual, hilos guardados y botón de pánico.
          </p>
        </div>
      </header>

      {panicMessage && (
        <div
          className="wbds-pill wbds-pill-caliz"
          style={{ borderRadius: 12, padding: '10px 14px', width: 'fit-content', maxWidth: '100%' }}
        >
          <ShieldCheck size={16} />
          <span>{panicMessage}</span>
        </div>
      )}

      {error && (
        <div className="wbds-pill wbds-pill-warn" style={{ borderRadius: 12, padding: '10px 14px' }}>
          {error}
        </div>
      )}

      <div className="wbds-split-5-7">
        {/* Left: Active disguise, 3 stats, Zona de Pánico */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="wbds-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="wbds-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                Disfraz activo
              </span>
              <span className={`wbds-pill ${session ? 'wbds-pill-caliz' : 'wbds-pill-warn'}`}>
                {session ? 'Activo' : 'Sin sesión'}
              </span>
            </div>

            {session ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 14,
                      background: 'var(--slate)',
                      border: '1px solid var(--line-soft)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.75rem',
                      flexShrink: 0,
                    }}
                  >
                    {session.avatarEmoji}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="wbds-h3" style={{ margin: 0 }}>{session.alias}</div>
                    <div className="wbds-mono" style={{ fontSize: '0.8rem', color: 'var(--panca-blush)', marginTop: 2 }}>
                      {shortTokenCode ?? '#WBDS-EFIMERO'}
                    </div>
                  </div>
                </div>

                <div
                  className="wbds-muted wbds-mono"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.78rem',
                    padding: '9px 12px',
                    borderRadius: 10,
                    background: 'rgba(11, 11, 13, 0.55)',
                    border: '1px solid var(--line)',
                  }}
                >
                  <Clock size={14} color="var(--panca-blush)" />
                  <span>Expira: {new Date(session.expiresAt).toLocaleString('es-PE')}</span>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <p className="wbds-muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                  Activa un disfraz efímero para guardar hilos y publicar sin exponer tu identidad.
                </p>
                <Link to="/disfraz" className="wbds-btn wbds-btn-primary">
                  <VenetianMask size={16} />
                  <span>Ir a El Vestidor</span>
                </Link>
              </div>
            )}
          </div>

          <div className="wbds-stat-grid">
            <div className="wbds-card" style={{ padding: '14px 10px', textAlign: 'center' }}>
              <div className="wbds-mono" style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                {metrics.authoredCount}
              </div>
              <div className="wbds-muted" style={{ fontSize: '0.76rem', marginTop: 3 }}>
                Publicados
              </div>
            </div>

            <div className="wbds-card" style={{ padding: '14px 10px', textAlign: 'center' }}>
              <div className="wbds-mono" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--panca-blush)' }}>
                {metrics.totalPanca}
              </div>
              <div className="wbds-muted" style={{ fontSize: '0.76rem', marginTop: 3 }}>
                Ajíes
              </div>
            </div>

            <div className="wbds-card" style={{ padding: '14px 10px', textAlign: 'center' }}>
              <div className="wbds-mono" style={{ fontSize: '1.35rem', fontWeight: 800, color: '#d6f5bd' }}>
                {metrics.savedCount}
              </div>
              <div className="wbds-muted" style={{ fontSize: '0.76rem', marginTop: 3 }}>
                Guardados
              </div>
            </div>
          </div>

          <div className="wbds-card wbds-card-accent" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertOctagon size={19} color="var(--danger)" />
              <h2 className="wbds-h3" style={{ margin: 0 }}>Zona de Pánico</h2>
            </div>

            <p className="wbds-muted" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.5 }}>
              Revoca tu token efímero y borra cualquier rastro en este navegador al instante.
            </p>

            {!confirmPanic ? (
              <button
                type="button"
                className="wbds-btn wbds-btn-danger"
                onClick={() => setConfirmPanic(true)}
                disabled={!session || panicBusy}
              >
                <Flame size={15} />
                <span>Activar pánico</span>
              </button>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  type="button"
                  className="wbds-btn wbds-btn-danger"
                  onClick={() => void handlePanicBurn()}
                  disabled={panicBusy}
                >
                  <Flame size={15} />
                  <span>{panicBusy ? 'Quemando...' : 'Quemar disfraz'}</span>
                </button>
                <button
                  type="button"
                  className="wbds-btn wbds-btn-primary"
                  onClick={() => void handlePanicRotate()}
                  disabled={panicBusy}
                >
                  <RefreshCw size={15} />
                  <span>{panicBusy ? 'Rotando...' : 'Quemar y rotar identidad'}</span>
                </button>
                <button
                  type="button"
                  className="wbds-btn wbds-btn-sm"
                  onClick={() => setConfirmPanic(false)}
                  disabled={panicBusy}
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right: 2 tabs (Guardados | Mis publicaciones) */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="wbds-chips" role="tablist" aria-label="Contenido del Baúl">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'saved'}
              className={`wbds-chip ${tab === 'saved' ? 'active' : ''}`}
              onClick={() => setTab('saved')}
            >
              Guardados ({metrics.savedCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'authored'}
              className={`wbds-chip ${tab === 'authored' ? 'active' : ''}`}
              onClick={() => setTab('authored')}
            >
              Mis publicaciones ({metrics.authoredCount})
            </button>
          </div>

          {loadingVault ? (
            <div className="wbds-card wbds-muted">Abriendo tu baúl...</div>
          ) : tab === 'saved' ? (
            !vault || vault.savedThreads.length === 0 ? (
              <div className="wbds-card wbds-empty-state">
                <Bookmark size={24} color="var(--mute)" style={{ marginBottom: 8 }} />
                <p style={{ margin: '0 0 12px' }}>No tienes hilos guardados todavía.</p>
                <Link to="/muro" className="wbds-btn wbds-btn-sm wbds-btn-primary">
                  Ir al Muro →
                </Link>
              </div>
            ) : (
              vault.savedThreads.map((item) => {
                const chMeta = CHANNEL_META[item.channel];
                return (
                  <article
                    key={item.id}
                    className="wbds-card wbds-card-hover"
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
                        <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                          {item.avatarEmoji} {item.alias}
                        </span>
                        <span className="wbds-pill">
                          {chMeta ? `${chMeta.emoji} ${chMeta.name}` : item.channel}
                        </span>
                      </div>
                      <span className={statusPillClass('ACTIVE')}>ACTIVE</span>
                    </div>

                    <p style={{ margin: 0, color: 'var(--soft)', lineHeight: 1.54, fontSize: '0.94rem' }}>
                      {renderRedactedText(item.content)}
                    </p>

                    <div className="wbds-action-bar">
                      <span className="wbds-muted" style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Flame size={14} color="var(--panca-ember)" />
                        {item.pancaCount} ajíes · {formatRelativeTime(item.createdAt)}
                      </span>
                      <Link to={`/hilo/${item.id}`} className="wbds-btn wbds-btn-sm">
                        Ver hilo →
                      </Link>
                    </div>
                  </article>
                );
              })
            )
          ) : !vault || vault.authoredThreads.length === 0 ? (
            <div className="wbds-card wbds-empty-state">
              <Archive size={24} color="var(--mute)" style={{ marginBottom: 8 }} />
              <p style={{ margin: '0 0 12px' }}>Aún no has publicado con este disfraz.</p>
              <Link to="/muro" className="wbds-btn wbds-btn-sm wbds-btn-primary">
                Publicar en el Muro →
              </Link>
            </div>
          ) : (
            vault.authoredThreads.map((item) => {
              const chMeta = CHANNEL_META[item.channel];
              return (
                <article
                  key={item.id}
                  className="wbds-card wbds-card-hover"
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
                    <span className="wbds-pill">
                      {chMeta ? `${chMeta.emoji} ${chMeta.name}` : item.channel}
                    </span>
                    <span className={statusPillClass(item.status)}>{item.status}</span>
                  </div>

                  <p style={{ margin: 0, color: 'var(--soft)', lineHeight: 1.54, fontSize: '0.94rem' }}>
                    {renderRedactedText(item.content)}
                  </p>

                  <div className="wbds-action-bar">
                    <div className="wbds-action-group wbds-muted" style={{ fontSize: '0.8rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Flame size={14} color="var(--panca-ember)" />
                        {item.pancaCount} ajíes
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <MessageSquare size={14} />
                        {item.replyCount}
                      </span>
                      <span>· {formatRelativeTime(item.createdAt)}</span>
                    </div>
                    <Link to={`/hilo/${item.id}`} className="wbds-btn wbds-btn-sm">
                      Ver hilo →
                    </Link>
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
