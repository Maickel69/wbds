import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Dices, Lock, ShieldCheck } from 'lucide-react';
import { fetchPresets } from '../api/endpoints';
import { DEMO_PRESETS } from '../api/fallbackData';
import type { PresetDisguise } from '../api/types';
import { useSession } from '../context/SessionContext';

const EMOJI_CHOICES = [
  '🌶️',
  '🕶️',
  '🧾',
  '🍵',
  '🧃',
  '📚',
  '🎭',
  '🦉',
  '🦙',
  '🚕',
  '🕵️',
  '🎧',
];

const EXTRA_ROULETTE_ALIASES = [
  'Pata del Metropolitano',
  'Chismoso de Barranco',
  'Caserita del Mercado',
  'El de Sistemas',
  'Tía de los Audios',
  'Mototaxista Filósofo',
];

function computePreviewCode(alias: string, emoji: string): string {
  const seed = `${alias.trim() || 'WBDS'}-${emoji}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `#WBDS-${hex.slice(0, 4)}`;
}

export const VestidorPage: React.FC = () => {
  const navigate = useNavigate();
  const { session, shortTokenCode, activateDisguise, rotateDisguise } = useSession();

  const [presets, setPresets] = useState<PresetDisguise[]>(DEMO_PRESETS);
  const [alias, setAlias] = useState<string>(() => session?.alias || DEMO_PRESETS[0].alias);
  const [avatarEmoji, setAvatarEmoji] = useState<string>(
    () => session?.avatarEmoji || DEMO_PRESETS[0].avatarEmoji,
  );
  const [pin, setPin] = useState<string>('');

  const [isSpinning, setIsSpinning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const userEditedRef = useRef(false);
  const spinIntervalRef = useRef<number | null>(null);
  const spinTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchPresets()
      .then((res) => {
        if (active && res.data.length > 0) {
          setPresets(res.data);
        }
      })
      .catch(() => {
        // El fallback local ya se aplica dentro de fetchPresets
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (session && !userEditedRef.current) {
      setAlias(session.alias);
      setAvatarEmoji(session.avatarEmoji);
    }
  }, [session]);

  useEffect(() => {
    return () => {
      if (spinIntervalRef.current !== null) {
        window.clearInterval(spinIntervalRef.current);
      }
      if (spinTimeoutRef.current !== null) {
        window.clearTimeout(spinTimeoutRef.current);
      }
    };
  }, []);

  const previewCode = useMemo(() => {
    if (
      session &&
      shortTokenCode &&
      alias.trim() === session.alias &&
      avatarEmoji === session.avatarEmoji
    ) {
      return shortTokenCode;
    }
    return computePreviewCode(alias, avatarEmoji);
  }, [session, shortTokenCode, alias, avatarEmoji]);

  const handleSelectPreset = (preset: PresetDisguise) => {
    userEditedRef.current = true;
    setAlias(preset.alias);
    setAvatarEmoji(preset.avatarEmoji);
    setErrorMsg(null);
    setFeedbackMsg(`Disfraz "${preset.alias}" listo.`);
  };

  const handleSpinRoulette = () => {
    if (isSpinning) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    setIsSpinning(true);
    userEditedRef.current = true;

    const pool = [
      ...presets.map((p) => ({ alias: p.alias, emoji: p.avatarEmoji })),
      ...EXTRA_ROULETTE_ALIASES.map((name, idx) => ({
        alias: name,
        emoji: EMOJI_CHOICES[(idx + 3) % EMOJI_CHOICES.length],
      })),
    ];

    if (spinIntervalRef.current !== null) {
      window.clearInterval(spinIntervalRef.current);
    }
    if (spinTimeoutRef.current !== null) {
      window.clearTimeout(spinTimeoutRef.current);
    }

    spinIntervalRef.current = window.setInterval(() => {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) {
        setAlias(pick.alias);
        setAvatarEmoji(pick.emoji);
      }
    }, 75);

    spinTimeoutRef.current = window.setTimeout(() => {
      if (spinIntervalRef.current !== null) {
        window.clearInterval(spinIntervalRef.current);
        spinIntervalRef.current = null;
      }
      const winner = pool[Math.floor(Math.random() * pool.length)];
      if (winner) {
        setAlias(winner.alias);
        setAvatarEmoji(winner.emoji);
        setFeedbackMsg(`Ruleta: ${winner.emoji} ${winner.alias}`);
      }
      setIsSpinning(false);
    }, 720);
  };

  const handleConfirm = async () => {
    const trimmedAlias = alias.trim();
    const trimmedPin = pin.trim();

    if (trimmedAlias.length < 3 || trimmedAlias.length > 36) {
      setErrorMsg('Tu alias debe tener entre 3 y 36 caracteres.');
      setFeedbackMsg(null);
      return;
    }
    if (trimmedPin.length > 0 && (trimmedPin.length < 4 || trimmedPin.length > 8)) {
      setErrorMsg('El PIN opcional debe tener entre 4 y 8 caracteres.');
      setFeedbackMsg(null);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      if (session && !trimmedPin) {
        await rotateDisguise({ alias: trimmedAlias, avatarEmoji });
      } else {
        await activateDisguise({
          alias: trimmedAlias,
          avatarEmoji,
          ...(trimmedPin ? { pin: trimmedPin } : {}),
        });
        setPin('');
      }
      navigate('/muro');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo activar tu disfraz. Verifica la conexión.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <header className="wbds-page-header">
        <div>
          <h1 className="wbds-h2" style={{ fontSize: '1.85rem', marginBottom: 4 }}>
            Elige tu disfraz temporal
          </h1>
          <p className="wbds-muted" style={{ margin: 0, fontSize: '0.94rem' }}>
            Dura 24 horas en este navegador. Sin cuentas ni rastreo.
          </p>
        </div>
      </header>

      <div className="wbds-split-7-5">
        {/* Columna izquierda: Ruleta, presets en 2 columnas y personalización colapsable */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <button
            type="button"
            className="wbds-btn wbds-btn-primary"
            onClick={handleSpinRoulette}
            disabled={isSpinning || submitting}
            style={{ width: '100%', minHeight: 46, fontSize: '0.95rem' }}
          >
            <Dices size={18} />
            <span>{isSpinning ? 'Girando ruleta...' : '🎲 Girar ruleta aleatoria'}</span>
          </button>

          <div className="wbds-grid-2" style={{ gap: 12 }}>
            {presets.map((preset) => {
              const selected =
                alias.trim() === preset.alias && avatarEmoji === preset.avatarEmoji;
              return (
                <button
                  key={preset.alias}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className="wbds-card-hover"
                  aria-pressed={selected}
                  style={{
                    textAlign: 'left',
                    padding: 14,
                    borderRadius: 'var(--radius-sm)',
                    background: selected
                      ? 'rgba(125, 17, 25, 0.34)'
                      : 'rgba(20, 20, 23, 0.92)',
                    border: selected
                      ? '1px solid var(--panca-ember)'
                      : '1px solid var(--line)',
                    color: 'var(--chalk)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <span
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 999,
                      background: 'var(--slate)',
                      border: '1px solid var(--line-soft)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.3rem',
                      flexShrink: 0,
                    }}
                  >
                    {preset.avatarEmoji}
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span
                      style={{
                        display: 'block',
                        fontWeight: 700,
                        fontSize: '0.92rem',
                        color: '#ffffff',
                      }}
                    >
                      {preset.alias}
                    </span>
                    <span
                      className="wbds-muted"
                      style={{ display: 'block', fontSize: '0.78rem', marginTop: 2 }}
                    >
                      {preset.bio}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <details className="wbds-card" style={{ padding: '14px 18px' }}>
            <summary
              style={{
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.92rem',
                color: 'var(--chalk)',
              }}
            >
              Personalizar alias, emoji o PIN
            </summary>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 14 }}>
              <div>
                <label htmlFor="wbds-alias-input" className="wbds-label">
                  Alias anónimo (3 a 36 caracteres)
                </label>
                <input
                  id="wbds-alias-input"
                  type="text"
                  className="wbds-input"
                  maxLength={36}
                  value={alias}
                  onChange={(e) => {
                    userEditedRef.current = true;
                    setAlias(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Ej. Vecino del 3B"
                />
              </div>

              <div>
                <span className="wbds-label">Avatar emoji</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {EMOJI_CHOICES.map((emoji) => {
                    const active = avatarEmoji === emoji;
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          userEditedRef.current = true;
                          setAvatarEmoji(emoji);
                        }}
                        aria-label={`Elegir emoji ${emoji}`}
                        aria-pressed={active}
                        className={`wbds-chip ${active ? 'active' : ''}`}
                        style={{
                          width: 38,
                          height: 38,
                          padding: 0,
                          justifyContent: 'center',
                          fontSize: '1.15rem',
                        }}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="wbds-pin-input" className="wbds-label">
                  PIN opcional (4–8 caracteres)
                </label>
                <input
                  id="wbds-pin-input"
                  type="password"
                  className="wbds-input"
                  maxLength={8}
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Opcional · protege tu disfraz local"
                />
              </div>
            </div>
          </details>
        </div>

        {/* Columna derecha: Tu Credencial Anónima */}
        <aside
          className="wbds-card wbds-card-accent"
          style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 84 }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <h2 className="wbds-h3" style={{ margin: 0, fontSize: '1.18rem' }}>
              Tu Credencial Anónima
            </h2>
            <span className="wbds-pill wbds-pill-caliz">
              <ShieldCheck size={13} />
              24 horas · Sin IP
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              padding: '22px 16px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(11, 11, 13, 0.78)',
              border: '1px solid var(--line)',
              gap: 10,
            }}
          >
            <div
              style={{
                width: 82,
                height: 82,
                borderRadius: 999,
                background:
                  'radial-gradient(circle at 30% 25%, rgba(212, 75, 66, 0.38), rgba(29, 30, 34, 0.95))',
                border: '2px solid var(--panca-ember)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '2.4rem',
              }}
            >
              {avatarEmoji}
            </div>

            <div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '1.22rem',
                  color: '#ffffff',
                }}
              >
                {alias.trim() || 'Anónimo sin nombre'}
              </div>
              <div
                className="wbds-mono"
                style={{
                  fontSize: '0.84rem',
                  color: 'var(--panca-blush)',
                  marginTop: 4,
                  fontWeight: 600,
                }}
              >
                {previewCode}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="wbds-pill wbds-pill-panca"
              style={{ width: '100%', borderRadius: 'var(--radius-sm)', justifyContent: 'flex-start' }}
            >
              <Lock size={14} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {feedbackMsg && !errorMsg && (
            <div
              role="status"
              className="wbds-pill wbds-pill-caliz"
              style={{ width: '100%', borderRadius: 'var(--radius-sm)', justifyContent: 'flex-start' }}
            >
              <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
              <span>{feedbackMsg}</span>
            </div>
          )}

          <button
            type="button"
            className="wbds-btn wbds-btn-primary"
            disabled={submitting || isSpinning}
            onClick={() => void handleConfirm()}
            style={{ width: '100%', minHeight: 46, fontSize: '0.94rem' }}
          >
            {submitting ? 'Activando disfraz...' : 'Confirmar e ir al Muro →'}
          </button>
        </aside>
      </div>
    </div>
  );
};
