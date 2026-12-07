import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Lock } from 'lucide-react';
import { WbdsLogo } from '../components/layout/WbdsLogo';
import { useSession } from '../context/SessionContext';

const PACT_STORAGE_KEY = 'wbds_pact_accepted';

const GUARANTEES = [
  '🎭 Cero registro',
  '🛡️ Filtro Anti-Doxx',
  '🌶️ Termómetro social',
];

const RULES = [
  {
    title: 'Se cuenta el milagro, no el santo',
    detail: 'Cero nombres propios, DNI, celulares ni rostros sin pixelar.',
  },
  {
    title: 'Cero datos privados',
    detail: 'El filtro Anti-Doxx censura información sensible antes de publicar.',
  },
  {
    title: 'Disfraz efímero 24h',
    detail: 'Tu alias temporal vive solo un día en este navegador y puedes quemarlo al toque.',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { session } = useSession();

  const [pactAccepted, setPactAccepted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(PACT_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleTogglePact = (checked: boolean) => {
    setPactAccepted(checked);
    try {
      window.localStorage.setItem(PACT_STORAGE_KEY, checked ? 'true' : 'false');
    } catch {
      // Ignorar restricciones de almacenamiento en modo privado
    }
  };

  const handleEnter = () => {
    if (!pactAccepted) return;
    navigate(session ? '/muro' : '/disfraz');
  };

  return (
    <section className="wbds-split-7-5" style={{ alignItems: 'center', paddingTop: 12 }}>
      {/* Columna izquierda: Identidad, propuesta y garantías */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <WbdsLogo height={54} />

        <h1 className="wbds-h1" style={{ margin: 0 }}>
          Suelta el chisme sin palta. Nadie sabe quién eres, pero todos votan si es verdad.
        </h1>

        <p
          style={{
            margin: 0,
            color: 'var(--soft)',
            fontSize: '1.02rem',
            lineHeight: 1.58,
            maxWidth: 580,
          }}
        >
          El callejón digital anónimo donde cuentas lo que pasa en la chamba, la U o la combi.
          Sin cuentas ni rastreo: puro termómetro de Ají Panca y consenso del barrio.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {GUARANTEES.map((item) => (
            <span key={item} className="wbds-pill">
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Columna derecha: Código del Barrio */}
      <aside className="wbds-card wbds-card-accent" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <span
              className="wbds-mono"
              style={{ fontSize: '0.74rem', color: 'var(--panca-blush)', letterSpacing: '0.06em' }}
            >
              PACTO DE CONVIVENCIA
            </span>
            <h2 className="wbds-h2" style={{ margin: '2px 0 0' }}>
              Código del Barrio
            </h2>
          </div>

          <span className="wbds-pill wbds-pill-caliz">
            <Lock size={13} />
            Anónimo, no impune
          </span>
        </div>

        <ol
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {RULES.map((rule, idx) => (
            <li
              key={rule.title}
              style={{
                display: 'flex',
                gap: 12,
                padding: '11px 13px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(11, 11, 13, 0.72)',
                border: '1px solid var(--line)',
              }}
            >
              <span
                className="wbds-mono"
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 999,
                  background: 'rgba(172, 37, 43, 0.35)',
                  border: '1px solid rgba(212, 75, 66, 0.65)',
                  color: '#ffffff',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: 1,
                }}
              >
                0{idx + 1}
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.91rem', color: 'var(--chalk)' }}>
                  {rule.title}
                </div>
                <div className="wbds-muted" style={{ fontSize: '0.81rem', lineHeight: 1.45, marginTop: 2 }}>
                  {rule.detail}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <label
          htmlFor="wbds-pact-checkbox"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 11,
            padding: '12px 14px',
            borderRadius: 'var(--radius-sm)',
            border: pactAccepted
              ? '1px solid rgba(109, 150, 69, 0.75)'
              : '1px solid var(--line-soft)',
            background: pactAccepted ? 'rgba(45, 89, 36, 0.2)' : 'rgba(11, 11, 13, 0.85)',
            cursor: 'pointer',
          }}
        >
          <input
            id="wbds-pact-checkbox"
            type="checkbox"
            checked={pactAccepted}
            onChange={(e) => handleTogglePact(e.target.checked)}
            style={{
              width: 18,
              height: 18,
              marginTop: 2,
              accentColor: '#ac252b',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          />
          <span style={{ fontSize: '0.86rem', lineHeight: 1.45, color: 'var(--chalk)' }}>
            Acepto las reglas y el filtro anti-doxxing
          </span>
        </label>

        <button
          type="button"
          className="wbds-btn wbds-btn-primary"
          disabled={!pactAccepted}
          onClick={handleEnter}
          style={{ width: '100%', minHeight: 46, fontSize: '0.94rem' }}
        >
          Entrar a Wbds →
        </button>

        {session && pactAccepted && (
          <div
            role="status"
            className="wbds-pill wbds-pill-caliz"
            style={{ justifyContent: 'center', width: '100%', borderRadius: 'var(--radius-sm)' }}
          >
            <CheckCircle2 size={14} />
            Disfraz activo: {session.avatarEmoji} {session.alias}
          </div>
        )}
      </aside>
    </section>
  );
};
