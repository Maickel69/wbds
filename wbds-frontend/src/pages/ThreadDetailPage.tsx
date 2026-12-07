import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowLeft,
  CornerDownRight,
  MessageSquarePlus,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  createReply,
  fetchThreadDetail,
  toggleBookmark,
  togglePancaVote,
  voteBelief,
} from '../api/endpoints';
import { ApiError } from '../api/client';
import type { ReplyItem, ThreadDetail } from '../api/types';
import { ReportModal } from '../components/feed/ReportModal';
import { ThreadCard } from '../components/feed/ThreadCard';
import { useSession } from '../context/SessionContext';
import { detectDoxxPatterns, maskSensitiveText } from '../utils/antiDoxx';
import { formatRelativeTime, renderRedactedText } from '../utils/format';

function orderReplyTree(replies: ReplyItem[]): ReplyItem[] {
  if (replies.length <= 1) return replies;

  const byId = new Set(replies.map((r) => r.id));
  const childrenMap = new Map<string | null, ReplyItem[]>();

  for (const rep of replies) {
    const parentKey = rep.parentReplyId && byId.has(rep.parentReplyId) ? rep.parentReplyId : null;
    const list = childrenMap.get(parentKey) ?? [];
    list.push(rep);
    childrenMap.set(parentKey, list);
  }

  const ordered: ReplyItem[] = [];
  const visited = new Set<string>();

  const walk = (parentKey: string | null) => {
    for (const child of childrenMap.get(parentKey) ?? []) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      ordered.push(child);
      walk(child.id);
    }
  };

  walk(null);

  for (const rep of replies) {
    if (!visited.has(rep.id)) ordered.push(rep);
  }

  return ordered;
}

export const ThreadDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const threadId = id ?? '';
  const { session, isBackendOnline } = useSession();

  const [detail, setDetail] = useState<ThreadDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [replyText, setReplyText] = useState('');
  const [replyParent, setReplyParent] = useState<ReplyItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'warn' | 'ok' } | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!threadId) {
      setLoadError('Identificador de hilo inválido.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const { data } = await fetchThreadDetail(threadId);
      setDetail(data);
    } catch (err) {
      setLoadError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar el detalle de este hilo.',
      );
    } finally {
      setLoading(false);
    }
  }, [threadId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const replyDoxxAlerts = useMemo(() => detectDoxxPatterns(replyText), [replyText]);
  const orderedReplies = useMemo(
    () => (detail ? orderReplyTree(detail.replies) : []),
    [detail],
  );

  const requireLiveSession = (): boolean => {
    if (isBackendOnline === false) {
      setNotice({
        text: 'Vista previa offline: inicia el backend para votar, responder o reportar.',
        tone: 'warn',
      });
      return false;
    }
    if (!session) {
      setNotice({
        text: 'Activa tu disfraz en El Vestidor para interactuar o responder.',
        tone: 'warn',
      });
      return false;
    }
    return true;
  };

  const handlePancaVote = async (tid: string) => {
    if (!requireLiveSession()) return;
    try {
      const res = await togglePancaVote(tid);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              voted: res.voted,
              pancaCount: res.pancaCount,
              scovilleScore: res.scovilleScore,
            }
          : prev,
      );
    } catch (err) {
      setNotice({
        text: err instanceof ApiError ? err.message : 'No se pudo registrar tu Ají Panca.',
        tone: 'warn',
      });
    }
  };

  const handleBeliefVote = async (tid: string, isReal: boolean) => {
    if (!requireLiveSession()) return;
    try {
      const res = await voteBelief(tid, isReal);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              myBelief: res.myBelief,
              beliefYesCount: res.beliefYesCount,
              beliefNoCount: res.beliefNoCount,
            }
          : prev,
      );
    } catch (err) {
      setNotice({
        text: err instanceof ApiError ? err.message : 'No se pudo registrar tu voto.',
        tone: 'warn',
      });
    }
  };

  const handleBookmark = async (tid: string) => {
    if (!requireLiveSession()) return;
    try {
      const res = await toggleBookmark(tid);
      setDetail((prev) => (prev ? { ...prev, saved: res.saved } : prev));
      setNotice({
        text: res.saved ? 'Hilo guardado en Mi Baúl.' : 'Quitado de Mi Baúl.',
        tone: 'ok',
      });
    } catch (err) {
      setNotice({
        text: err instanceof ApiError ? err.message : 'Error al guardar en Mi Baúl.',
        tone: 'warn',
      });
    }
  };

  const handleOpenReport = (tid: string) => {
    if (!requireLiveSession()) return;
    setReportingId(tid);
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!requireLiveSession() || !detail) return;

    const trimmed = replyText.trim();
    if (trimmed.length < 2) {
      setNotice({ text: 'Escribe al menos 2 caracteres en tu yapa.', tone: 'warn' });
      return;
    }

    setSubmitting(true);
    try {
      const created = await createReply(detail.id, {
        content: trimmed,
        parentReplyId: replyParent?.id,
      });
      setReplyText('');
      setReplyParent(null);
      setNotice({
        text:
          created.redactedRules.length > 0
            ? `Respuesta publicada con filtro Anti-Doxx (${created.redactedRules.join(', ')}).`
            : 'Yapa publicada en el hilo.',
        tone: 'ok',
      });
      await loadDetail();
    } catch (err) {
      setNotice({
        text: err instanceof ApiError ? err.message : 'Error al publicar tu respuesta.',
        tone: 'warn',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="wbds-card wbds-muted">Cargando hilo...</div>;
  }

  if (loadError || !detail) {
    return (
      <div className="wbds-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ margin: 0, color: '#ffd0d3' }}>{loadError ?? 'Hilo no encontrado.'}</p>
        <div>
          <Link to="/muro" className="wbds-btn wbds-btn-sm">
            <ArrowLeft size={15} />
            <span>Volver al muro</span>
          </Link>
        </div>
      </div>
    );
  }

  const channelSlug = detail.channel?.slug ?? 'huevadas';

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Barra superior limpia */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <Link to="/muro" className="wbds-btn wbds-btn-sm">
            <ArrowLeft size={15} />
            <span>Volver al muro</span>
          </Link>

          <span className="wbds-pill wbds-mono" style={{ fontSize: '0.76rem' }}>
            #{channelSlug} · {formatRelativeTime(detail.createdAt)}
          </span>
        </div>

        {/* Hilo principal reutilizando ThreadCard */}
        <ThreadCard
          thread={detail}
          onPancaVote={(tid) => void handlePancaVote(tid)}
          onBeliefVote={(tid, isReal) => void handleBeliefVote(tid, isReal)}
          onBookmark={(tid) => void handleBookmark(tid)}
          onReport={handleOpenReport}
        />

        {notice && (
          <div
            className={`wbds-pill ${notice.tone === 'ok' ? 'wbds-pill-caliz' : 'wbds-pill-warn'}`}
            style={{ borderRadius: 12, padding: '9px 13px', width: '100%', justifyContent: 'space-between' }}
            role="status"
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={15} />
              <span>{notice.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                cursor: 'pointer',
                padding: 2,
              }}
              aria-label="Cerrar aviso"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Formulario de respuesta */}
        <form
          className="wbds-card"
          onSubmit={(e) => void handleReply(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 11 }}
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
              <h2 className="wbds-h3" style={{ margin: 0, fontSize: '0.98rem' }}>
                Soltar una yapa
              </h2>
              {replyParent && (
                <span className="wbds-pill wbds-pill-panca" style={{ fontSize: '0.74rem' }}>
                  Respondiendo a {replyParent.avatarEmoji} {replyParent.alias}
                  <button
                    type="button"
                    onClick={() => setReplyParent(null)}
                    aria-label="Cancelar respuesta anidada"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'inherit',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'inline-flex',
                    }}
                  >
                    <X size={13} />
                  </button>
                </span>
              )}
            </div>

            <span className="wbds-mono wbds-muted" style={{ fontSize: '0.75rem' }}>
              {replyText.length}/400
            </span>
          </div>

          <textarea
            className="wbds-textarea"
            rows={3}
            required
            minLength={2}
            maxLength={400}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Suelta tu yapa sin quemar DNIs, celulares ni placas..."
          />

          {replyDoxxAlerts.length > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
                padding: '7px 11px',
                borderRadius: 10,
                background: 'rgba(172, 37, 43, 0.2)',
                border: '1px solid rgba(226, 68, 76, 0.6)',
                fontSize: '0.79rem',
                color: '#ffd0d3',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <AlertOctagon size={14} />
                <span>
                  Anti-Doxx: {replyDoxxAlerts.map((a) => a.label).join(', ')} detectado.
                </span>
              </span>
              <button
                type="button"
                onClick={() => setReplyText((prev) => maskSensitiveText(prev))}
                className="wbds-btn wbds-btn-sm wbds-btn-caliz"
              >
                🛡️ Enmascarar
              </button>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span className="wbds-muted" style={{ fontSize: '0.77rem' }}>
              {session
                ? `Comentando como ${session.avatarEmoji} ${session.alias}`
                : 'Activa tu disfraz en El Vestidor para responder.'}
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="wbds-btn wbds-btn-primary wbds-btn-sm"
            >
              <MessageSquarePlus size={15} />
              <span>{submitting ? 'Enviando...' : 'Responder'}</span>
            </button>
          </div>
        </form>

        {/* Lista de respuestas anidadas */}
        <section className="wbds-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 className="wbds-h3" style={{ margin: 0 }}>
            Respuestas ({orderedReplies.length})
          </h2>

          {orderedReplies.length === 0 ? (
            <p className="wbds-muted" style={{ margin: 0, fontSize: '0.9rem' }}>
              Nadie ha soltado yapa todavía. Sé el primero en comentar sin doxxear.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {orderedReplies.map((rep) => {
                const depth = Math.min(Math.max(rep.depth, 0), 3);
                return (
                  <article
                    key={rep.id}
                    style={{
                      marginLeft: depth * 22,
                      padding: '11px 13px',
                      borderRadius: 12,
                      background: 'var(--ink)',
                      border: '1px solid var(--line)',
                      borderLeft:
                        depth > 0 ? '3px solid var(--panca-ember)' : '1px solid var(--line)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        marginBottom: 6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
                        <span>{rep.avatarEmoji}</span>
                        <strong style={{ color: 'var(--chalk)' }}>{rep.alias}</strong>
                        <span className="wbds-muted" style={{ fontSize: '0.76rem' }}>
                          · {formatRelativeTime(rep.createdAt)}
                        </span>
                      </div>

                      {rep.depth < 3 && (
                        <button
                          type="button"
                          onClick={() => setReplyParent(rep)}
                          className="wbds-icon-btn"
                        >
                          <CornerDownRight size={13} />
                          <span>Responder</span>
                        </button>
                      )}
                    </div>

                    <div
                      style={{
                        fontSize: '0.92rem',
                        color: 'var(--soft)',
                        lineHeight: 1.52,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {renderRedactedText(rep.content)}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ReportModal
        threadId={reportingId}
        onClose={() => setReportingId(null)}
        onReported={(message) => setNotice({ text: message, tone: 'ok' })}
      />
    </>
  );
};
