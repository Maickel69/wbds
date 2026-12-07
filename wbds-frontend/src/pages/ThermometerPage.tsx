import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, MessageSquare, RefreshCw, ShieldCheck, Thermometer, TrendingUp } from 'lucide-react';
import { fetchThermometer } from '../api/endpoints';
import { CHANNEL_META, PANCA_META, type ThermometerResponse } from '../api/types';
import { clampPancaLevel, formatRelativeTime, renderRedactedText } from '../utils/format';

const PODIUM_CLASS: Record<number, string> = {
  1: 'wbds-podium-1 wbds-card-accent',
  2: 'wbds-podium-2',
  3: 'wbds-podium-3',
};

const PODIUM_PILL: Record<number, string> = {
  1: 'wbds-pill-panca',
  2: 'wbds-pill-warn',
  3: 'wbds-pill-caliz',
};

export const ThermometerPage: React.FC = () => {
  const [data, setData] = useState<ThermometerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetchThermometer();
      setData(res.data);
      setError(null);
    } catch {
      setError('No pudimos cargar el ranking picante en este momento.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchThermometer()
      .then((res) => {
        if (active) {
          setData(res.data);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError('No pudimos cargar el ranking picante en este momento.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const channelBars = useMemo(() => {
    const apiMap = new Map((data?.channels ?? []).map((ch) => [ch.slug, ch]));
    const items = Object.entries(CHANNEL_META).map(([slug, meta]) => {
      const stats = apiMap.get(slug);
      return {
        slug,
        emoji: meta.emoji,
        name: stats?.name || meta.name,
        threadsCount: stats?.threadsCount ?? 0,
        totalPanca: stats?.totalPanca ?? 0,
      };
    });
    const sumPanca = items.reduce((acc, c) => acc + c.totalPanca, 0);
    const sumThreads = items.reduce((acc, c) => acc + c.threadsCount, 0);

    return items.map((item) => {
      const pct =
        sumPanca > 0
          ? Math.round((item.totalPanca / sumPanca) * 100)
          : sumThreads > 0
            ? Math.round((item.threadsCount / sumThreads) * 100)
            : 0;
      return { ...item, pct };
    });
  }, [data]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header className="wbds-page-header">
        <div>
          <h1 className="wbds-h2">Ranking Picante</h1>
          <p className="wbds-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
            Hilos ordenados por temperatura Scoville y votación comunitaria.
          </p>
        </div>

        <button
          type="button"
          className="wbds-btn wbds-btn-sm"
          onClick={() => void loadData(true)}
          disabled={refreshing || loading}
        >
          <RefreshCw size={14} />
          <span>{refreshing ? 'Actualizando...' : 'Actualizar'}</span>
        </button>
      </header>

      {error && (
        <div className="wbds-pill wbds-pill-warn" style={{ borderRadius: 12, padding: '10px 14px' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="wbds-card wbds-muted" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Thermometer size={18} color="var(--panca-blush)" />
          <span>Midiendo temperatura Scoville en vivo...</span>
        </div>
      ) : (
        <div className="wbds-split-8-4">
          <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {!data || data.ranking.length === 0 ? (
              <div className="wbds-card wbds-empty-state">
                Aún no hay hilos en el ranking. Suelta el primer chisme sin palta.
              </div>
            ) : (
              data.ranking.map((item) => {
                const totalBelief = item.beliefYesCount + item.beliefNoCount;
                const beliefPct = totalBelief > 0 ? Math.round((item.beliefYesCount / totalBelief) * 100) : 50;
                const panca = PANCA_META[clampPancaLevel(item.pancaLevel)];
                const chMeta = item.channel ? CHANNEL_META[item.channel.slug] : undefined;
                const excerpt = item.content.length > 210 ? `${item.content.slice(0, 207)}...` : item.content;

                return (
                  <article
                    key={item.id}
                    className={`wbds-card wbds-card-hover ${PODIUM_CLASS[item.rank] ?? ''}`}
                    style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className={`wbds-pill wbds-mono ${PODIUM_PILL[item.rank] ?? ''}`}>
                          #{item.rank}
                        </span>
                        <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                          {item.avatarEmoji} {item.alias}
                        </span>
                        {item.channel && (
                          <span className="wbds-muted" style={{ fontSize: '0.8rem' }}>
                            {chMeta?.emoji ?? '#'} {item.channel.name}
                          </span>
                        )}
                        <span className="wbds-muted" style={{ fontSize: '0.78rem' }}>
                          · {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="wbds-pill wbds-pill-panca wbds-mono">
                          {item.temperatureC} °C
                        </span>
                        <span className="wbds-pill">{panca.label}</span>
                      </div>
                    </div>

                    <p style={{ margin: 0, color: 'var(--soft)', lineHeight: 1.55, fontSize: '0.94rem' }}>
                      {renderRedactedText(excerpt)}
                    </p>

                    <div className="wbds-action-bar">
                      <div className="wbds-action-group" style={{ fontSize: '0.82rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#b7e191' }}>
                          <ShieldCheck size={14} />
                          <strong>{beliefPct}%</strong> creíble
                        </span>
                        <span className="wbds-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Flame size={14} color="var(--panca-ember)" />
                          {item.pancaCount}
                        </span>
                        <span className="wbds-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <MessageSquare size={14} />
                          {item.replyCount}
                        </span>
                      </div>

                      <Link to={`/hilo/${item.id}`} className="wbds-btn wbds-btn-sm wbds-btn-primary">
                        Ver hilo →
                      </Link>
                    </div>
                  </article>
                );
              })
            )}
          </section>

          <aside>
            <div className="wbds-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TrendingUp size={18} color="var(--panca-blush)" />
                <h2 className="wbds-h3" style={{ margin: 0 }}>Calor por canal</h2>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {channelBars.map((ch) => (
                  <Link
                    key={ch.slug}
                    to={`/explorar?channel=${ch.slug}`}
                    className="wbds-card-hover"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                      padding: '11px 13px',
                      borderRadius: 12,
                      background: 'rgba(11, 11, 13, 0.55)',
                      border: '1px solid var(--line)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                        {ch.emoji} {ch.name}
                      </span>
                      <span className="wbds-mono" style={{ fontSize: '0.8rem', color: 'var(--panca-blush)' }}>
                        {ch.pct}%
                      </span>
                    </div>

                    <div
                      style={{
                        height: 7,
                        borderRadius: 999,
                        background: 'var(--slate)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.max(ch.pct, ch.threadsCount > 0 || ch.totalPanca > 0 ? 6 : 0)}%`,
                          background: 'linear-gradient(90deg, var(--panca), var(--panca-ember))',
                          borderRadius: 999,
                          transition: 'width 0.25s ease',
                        }}
                      />
                    </div>

                    <div className="wbds-muted" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                      <span>{ch.threadsCount} hilos</span>
                      <span>{ch.totalPanca} ajíes</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
