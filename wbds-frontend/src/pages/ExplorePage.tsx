import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Flame, MessageSquare, Search, ShieldCheck, X } from 'lucide-react';
import { fetchExplore } from '../api/endpoints';
import { CHANNEL_META, PANCA_META, type ExploreItem, type PancaLevel } from '../api/types';
import { clampPancaLevel, formatRelativeTime, renderRedactedText } from '../utils/format';

export const ExplorePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQ = searchParams.get('q') ?? '';
  const urlChannel = searchParams.get('channel') ?? '';

  const [qInput, setQInput] = useState(urlQ);
  const [pancaLevel, setPancaLevel] = useState<number>(0);
  const [minBeliefPct, setMinBeliefPct] = useState<number>(0);
  const [results, setResults] = useState<ExploreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQInput(urlQ);
  }, [urlQ]);

  const updateUrlParams = useCallback(
    (nextQ: string, nextChannel: string) => {
      const next = new URLSearchParams();
      const trimmed = nextQ.trim();
      if (trimmed) next.set('q', trimmed);
      if (nextChannel) next.set('channel', nextChannel);
      setSearchParams(next, { replace: true });
    },
    [setSearchParams],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchExplore({
      q: urlQ.trim() || undefined,
      channel: urlChannel || undefined,
      pancaLevel: pancaLevel || undefined,
      minBeliefPct: minBeliefPct || undefined,
    })
      .then((res) => {
        if (active) {
          setResults(res.data);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError('No pudimos filtrar las historias en este momento.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [urlQ, urlChannel, pancaLevel, minBeliefPct]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateUrlParams(qInput, urlChannel);
  };

  const handleResetFilters = () => {
    setQInput('');
    setPancaLevel(0);
    setMinBeliefPct(0);
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const channelEntries = Object.entries(CHANNEL_META);
  const hasFilters = Boolean(urlQ || urlChannel || pancaLevel > 0 || minBeliefPct > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="wbds-page-header">
        <div>
          <h1 className="wbds-h2">Explorar</h1>
          <p className="wbds-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
            Busca historias y filtra por canal, picante o credibilidad.
          </p>
        </div>

        {hasFilters && (
          <button type="button" className="wbds-btn wbds-btn-sm" onClick={handleResetFilters}>
            Limpiar filtros
          </button>
        )}
      </header>

      {/* Unified Filter Card */}
      <section className="wbds-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <form
          onSubmit={handleSearchSubmit}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}
        >
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={16}
              color="var(--mute)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="wbds-input"
              style={{ paddingLeft: 36, paddingRight: qInput ? 34 : 12 }}
              placeholder="Buscar..."
              aria-label="Buscar"
              value={qInput}
              onChange={(e) => {
                const val = e.target.value;
                setQInput(val);
                if (val === '' && urlQ !== '') updateUrlParams('', urlChannel);
              }}
            />
            {qInput && (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => {
                  setQInput('');
                  updateUrlParams('', urlChannel);
                }}
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--mute)',
                  cursor: 'pointer',
                  padding: 4,
                  display: 'inline-flex',
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>
          <button type="submit" className="wbds-btn wbds-btn-primary">
            Buscar
          </button>
        </form>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: 12,
          }}
        >
          <div>
            <label className="wbds-label" htmlFor="exp-channel">Canal</label>
            <select
              id="exp-channel"
              className="wbds-select"
              value={urlChannel}
              onChange={(e) => updateUrlParams(qInput, e.target.value)}
            >
              <option value="">Todos los canales</option>
              {channelEntries.map(([slug, meta]) => (
                <option key={slug} value={slug}>
                  {meta.emoji} {meta.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="wbds-label" htmlFor="exp-panca">Picante</label>
            <select
              id="exp-panca"
              className="wbds-select"
              value={pancaLevel}
              onChange={(e) => setPancaLevel(Number(e.target.value))}
            >
              <option value={0}>Cualquier picante</option>
              {([1, 2, 3] as PancaLevel[]).map((lvl) => (
                <option key={lvl} value={lvl}>
                  {PANCA_META[lvl].badge} ({PANCA_META[lvl].temp}+)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="wbds-label" htmlFor="exp-belief">Credibilidad</label>
            <select
              id="exp-belief"
              className="wbds-select"
              value={minBeliefPct}
              onChange={(e) => setMinBeliefPct(Number(e.target.value))}
            >
              <option value={0}>Cualquier credibilidad</option>
              <option value={50}>50%+ creíble</option>
              <option value={80}>80%+ muy creíble</option>
            </select>
          </div>
        </div>
      </section>

      {/* Compact 5 Channel Pills */}
      <div className="wbds-chips" role="group" aria-label="Filtrar por canal">
        {channelEntries.map(([slug, meta]) => {
          const active = urlChannel === slug;
          return (
            <button
              key={slug}
              type="button"
              onClick={() => updateUrlParams(qInput, active ? '' : slug)}
              className={`wbds-chip ${active ? 'active' : ''}`}
            >
              <span>{meta.emoji}</span>
              <span>{meta.name}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="wbds-pill wbds-pill-warn" style={{ borderRadius: 12, padding: '10px 14px' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="wbds-card wbds-muted">Buscando historias...</div>
      ) : results.length === 0 ? (
        <div className="wbds-card wbds-empty-state">
          <p style={{ margin: '0 0 12px' }}>No encontramos historias con esos filtros.</p>
          <button type="button" className="wbds-btn wbds-btn-primary wbds-btn-sm" onClick={handleResetFilters}>
            Ver todas las historias
          </button>
        </div>
      ) : (
        <div className="wbds-grid-2">
          {results.map((item) => {
            const panca = PANCA_META[clampPancaLevel(item.pancaLevel)];
            const chMeta = item.channel ? CHANNEL_META[item.channel.slug] : undefined;

            return (
              <article
                key={item.id}
                className="wbds-card wbds-card-hover"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
                      <span style={{ fontSize: '1.1rem' }}>{item.avatarEmoji}</span>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{item.alias}</div>
                        <div className="wbds-muted" style={{ fontSize: '0.76rem' }}>
                          {item.channel ? `${chMeta?.emoji ?? '#'} ${item.channel.name}` : '#general'} ·{' '}
                          {formatRelativeTime(item.createdAt)}
                        </div>
                      </div>
                    </div>

                    <span className="wbds-pill">{panca.badge}</span>
                  </div>

                  <p style={{ margin: 0, color: 'var(--soft)', lineHeight: 1.54, fontSize: '0.94rem' }}>
                    {renderRedactedText(item.content)}
                  </p>
                </div>

                <div className="wbds-action-bar">
                  <div className="wbds-action-group" style={{ fontSize: '0.82rem' }}>
                    <span className="wbds-pill wbds-pill-caliz" style={{ padding: '4px 10px' }}>
                      <ShieldCheck size={13} />
                      <span>{item.beliefPct}% creíble</span>
                    </span>
                    <span className="wbds-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Flame size={13} color="var(--panca-ember)" />
                      {item.pancaCount}
                    </span>
                    <span className="wbds-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MessageSquare size={13} />
                      {item.replyCount}
                    </span>
                  </div>

                  <Link to={`/hilo/${item.id}`} className="wbds-btn wbds-btn-sm">
                    Abrir →
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
