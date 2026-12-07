import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertOctagon, Flame, Plus, ShieldAlert, X } from 'lucide-react';
import {
  createThread,
  fetchThermometer,
  fetchThreads,
  toggleBookmark,
  togglePancaVote,
  voteBelief,
} from '../api/endpoints';
import { ApiError } from '../api/client';
import {
  CHANNEL_META,
  PANCA_META,
  type PancaLevel,
  type ThermometerResponse,
  type ThreadSummary,
} from '../api/types';
import { ReportModal } from '../components/feed/ReportModal';
import { ThreadCard } from '../components/feed/ThreadCard';
import { useSession } from '../context/SessionContext';
import { detectDoxxPatterns, maskSensitiveText } from '../utils/antiDoxx';

const FEED_TABS: Array<{ slug: string; label: string }> = [
  { slug: '', label: '✨ Para ti' },
  { slug: 'huevadas', label: '😂 Huevadas' },
  { slug: 'chamba', label: '💼 Chamba' },
  { slug: 'u', label: '🎓 La U' },
  { slug: 'farandula', label: '🎬 Farándula' },
  { slug: 'amor', label: '💔 Amores' },
];

const SORT_OPTIONS: Array<{ value: 'recent' | 'hot' | 'real'; label: string }> = [
  { value: 'recent', label: 'Recientes' },
  { value: 'hot', label: 'Más picantes' },
  { value: 'real', label: 'Más creíbles' },
];

export const FeedPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    session,
    isBackendOnline,
    feedRefreshKey,
    openPublisher,
    notifyFeedUpdated,
  } = useSession();

  const [selectedChannel, setSelectedChannel] = useState<string>(
    () => searchParams.get('channel') ?? '',
  );
  const [sort, setSort] = useState<'recent' | 'hot' | 'real'>('recent');
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [thermometer, setThermometer] = useState<ThermometerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<{ text: string; tone: 'warn' | 'ok' } | null>(null);

  // Compositor rápido inline
  const [quickContent, setQuickContent] = useState('');
  const [quickPanca, setQuickPanca] = useState<PancaLevel>(2);
  const [quickSubmitting, setQuickSubmitting] = useState(false);

  // Modal de reporte compartido
  const [reportingId, setReportingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [thRes, thermoRes] = await Promise.all([
        fetchThreads({ channel: selectedChannel || undefined, sort }),
        fetchThermometer(),
      ]);
      setThreads(thRes.data.items);
      setThermometer(thermoRes.data);
    } catch {
      setActionMsg({
        text: 'No se pudo refrescar el muro en este momento.',
        tone: 'warn',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedChannel, sort, feedRefreshKey]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const quickDoxxAlerts = useMemo(() => detectDoxxPatterns(quickContent), [quickContent]);

  const requireLiveSession = (): boolean => {
    if (isBackendOnline === false) {
      setActionMsg({
        text: 'Vista previa offline: inicia el backend para publicar, votar o reportar.',
        tone: 'warn',
      });
      return false;
    }
    if (!session) {
      setActionMsg({
        text: 'Activa tu disfraz en El Vestidor para soltar chismes, votar o reportar.',
        tone: 'warn',
      });
      return false;
    }
    return true;
  };

  const handleQuickPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    if (!requireLiveSession()) return;

    const trimmed = quickContent.trim();
    if (trimmed.length < 8) {
      setActionMsg({
        text: 'Suelta al menos 8 caracteres para publicar tu chisme.',
        tone: 'warn',
      });
      return;
    }

    setQuickSubmitting(true);
    try {
      const targetChannel = selectedChannel || 'huevadas';
      const res = await createThread({
        channelSlug: targetChannel,
        content: trimmed,
        pancaLevel: quickPanca,
      });
      setQuickContent('');
      setActionMsg({
        text:
          res.redactedRules.length > 0
            ? `Publicado en #${targetChannel} con filtro Anti-Doxx (${res.redactedRules.join(', ')}).`
            : `Chisme publicado en #${targetChannel}.`,
        tone: 'ok',
      });
      notifyFeedUpdated();
    } catch (err) {
      setActionMsg({
        text: err instanceof ApiError ? err.message : 'No se pudo publicar tu chisme.',
        tone: 'warn',
      });
    } finally {
      setQuickSubmitting(false);
    }
  };

  const handlePanca = async (id: string) => {
    if (!requireLiveSession()) return;
    try {
      const res = await togglePancaVote(id);
      setThreads((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, voted: res.voted, pancaCount: res.pancaCount, scovilleScore: res.scovilleScore }
            : t,
        ),
      );
    } catch (err) {
      setActionMsg({
        text: err instanceof ApiError ? err.message : 'Error al dar Ají Panca.',
        tone: 'warn',
      });
    }
  };

  const handleBelief = async (id: string, isReal: boolean) => {
    if (!requireLiveSession()) return;
    try {
      const res = await voteBelief(id, isReal);
      setThreads((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                myBelief: res.myBelief,
                beliefYesCount: res.beliefYesCount,
                beliefNoCount: res.beliefNoCount,
              }
            : t,
        ),
      );
    } catch (err) {
      setActionMsg({
        text: err instanceof ApiError ? err.message : 'Error al registrar tu voto.',
        tone: 'warn',
      });
    }
  };

  const handleBookmark = async (id: string) => {
    if (!requireLiveSession()) return;
    try {
      const res = await toggleBookmark(id);
      setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, saved: res.saved } : t)));
      setActionMsg({
        text: res.saved ? 'Guardado en Mi Baúl.' : 'Quitado de Mi Baúl.',
        tone: 'ok',
      });
    } catch (err) {
      setActionMsg({
        text: err instanceof ApiError ? err.message : 'Error al guardar en Mi Baúl.',
        tone: 'warn',
      });
    }
  };

  const handleOpenReport = (id: string) => {
    if (!requireLiveSession()) return;
    setReportingId(id);
  };

  const top = thermometer?.ranking?.[0] ?? null;

  const channelStatsMap = useMemo(() => {
    const map = new Map<string, { threadsCount: number; totalPanca: number }>();
    for (const ch of thermometer?.channels ?? []) {
      map.set(ch.slug, { threadsCount: ch.threadsCount, totalPanca: ch.totalPanca });
    }
    return map;
  }, [thermometer]);

  return (
    <>
      <div className="wbds-feed-layout">
        {/* Columna principal */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          {/* Tira de canales en una sola línea */}
          <div className="wbds-channel-strip" role="tablist" aria-label="Canales del muro">
            {FEED_TABS.map((tab) => (
              <button
                key={tab.slug || 'all'}
                type="button"
                role="tab"
                aria-selected={selectedChannel === tab.slug}
                className={`wbds-chip ${selectedChannel === tab.slug ? 'active' : ''}`}
                onClick={() => setSelectedChannel(tab.slug)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Compositor rápido compacto */}
          <form
            className="wbds-card"
            onSubmit={(e) => void handleQuickPublish(e)}
            style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <textarea
              className="wbds-textarea"
              rows={2}
              minLength={8}
              maxLength={600}
              value={quickContent}
              onChange={(e) => setQuickContent(e.target.value)}
              placeholder="¿Qué pasó en la oficina, la U o la combi? Suéltalo sin nombres..."
            />

            {quickDoxxAlerts.length > 0 && (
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
                    Anti-Doxx: {quickDoxxAlerts.map((a) => a.label).join(', ')} detectado.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setQuickContent((prev) => maskSensitiveText(prev))}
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
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div className="wbds-chips" role="group" aria-label="Nivel de picante">
                {([1, 2, 3] as PancaLevel[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setQuickPanca(level)}
                    className={`wbds-chip ${quickPanca === level ? 'active' : ''}`}
                    style={{ padding: '5px 11px', fontSize: '0.78rem' }}
                  >
                    {PANCA_META[level].label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => openPublisher(selectedChannel || 'huevadas')}
                  className="wbds-btn wbds-btn-sm"
                  title="Modo Ampay Seguro con pixelado de fotos"
                >
                  📷 Captura
                </button>
                <button
                  type="submit"
                  disabled={quickSubmitting}
                  className="wbds-btn wbds-btn-primary wbds-btn-sm"
                >
                  {quickSubmitting ? 'Publicando...' : 'Publicar'}
                </button>
              </div>
            </div>
          </form>

          {/* Barra de orden + conteo */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div className="wbds-chips" role="tablist" aria-label="Ordenar hilos">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={sort === opt.value}
                  className={`wbds-chip ${sort === opt.value ? 'active' : ''}`}
                  onClick={() => setSort(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <span className="wbds-mono wbds-muted" style={{ fontSize: '0.76rem' }}>
              {threads.length} hilos
            </span>
          </div>

          {actionMsg && (
            <div
              className={`wbds-pill ${actionMsg.tone === 'ok' ? 'wbds-pill-caliz' : 'wbds-pill-warn'}`}
              style={{ borderRadius: 12, padding: '9px 13px', width: '100%', justifyContent: 'space-between' }}
              role="status"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={15} />
                <span>{actionMsg.text}</span>
              </span>
              <button
                type="button"
                onClick={() => setActionMsg(null)}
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

          {/* Lista de hilos */}
          {loading ? (
            <div className="wbds-card wbds-muted">Cargando chismes del barrio...</div>
          ) : threads.length === 0 ? (
            <div className="wbds-card wbds-empty-state">
              <p style={{ margin: '0 0 12px', color: 'var(--soft)' }}>
                No hay chismes en este canal todavía. Abre la conversación sin nombres.
              </p>
              <button
                type="button"
                onClick={() => openPublisher(selectedChannel || 'huevadas')}
                className="wbds-btn wbds-btn-primary wbds-btn-sm"
              >
                <Plus size={15} />
                <span>Soltar chisme</span>
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {threads.map((thread) => (
                <ThreadCard
                  key={thread.id}
                  thread={thread}
                  onPancaVote={(id) => void handlePanca(id)}
                  onBeliefVote={(id, isReal) => void handleBelief(id, isReal)}
                  onBookmark={(id) => void handleBookmark(id)}
                  onReport={handleOpenReport}
                />
              ))}
            </div>
          )}
        </section>

        {/* Barra lateral derecha */}
        <aside className="wbds-feed-sidebar">
          {top && (
            <div className="wbds-card wbds-card-accent" style={{ padding: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <Flame size={16} color="#d44b42" />
                <h2 className="wbds-h3" style={{ margin: 0, fontSize: '0.98rem' }}>
                  🔥 El chisme del día
                </h2>
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
                {top.avatarEmoji} {top.alias}{' '}
                <span className="wbds-mono" style={{ color: 'var(--panca-blush)' }}>
                  · {top.temperatureC}°C
                </span>
              </div>
              <p
                className="wbds-muted"
                style={{
                  fontSize: '0.83rem',
                  lineHeight: 1.48,
                  margin: '0 0 12px',
                  display: '-webkit-box',
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {top.content}
              </p>
              <Link
                to={`/hilo/${top.id}`}
                className="wbds-btn wbds-btn-primary wbds-btn-sm"
                style={{ width: '100%' }}
              >
                Ver hilo →
              </Link>
            </div>
          )}

          <div className="wbds-card" style={{ padding: 16 }}>
            <h2 className="wbds-h3" style={{ margin: '0 0 12px', fontSize: '0.98rem' }}>
              Canales activos
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {Object.entries(CHANNEL_META).map(([slug, meta]) => {
                const stats = channelStatsMap.get(slug);
                const active = selectedChannel === slug;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => setSelectedChannel(slug)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: `1px solid ${active ? 'var(--panca-ember)' : 'var(--line)'}`,
                      background: active ? 'rgba(125, 17, 25, 0.25)' : 'var(--ink)',
                      color: 'var(--chalk)',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                      {meta.emoji} {meta.name}
                    </span>
                    <span className="wbds-mono wbds-muted" style={{ fontSize: '0.73rem' }}>
                      {stats?.threadsCount ?? 0} hilos · 🌶️ {stats?.totalPanca ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      <ReportModal
        threadId={reportingId}
        onClose={() => setReportingId(null)}
        onReported={(message, quarantined) => {
          setActionMsg({ text: message, tone: 'ok' });
          if (quarantined) {
            notifyFeedUpdated();
          }
        }}
      />
    </>
  );
};
