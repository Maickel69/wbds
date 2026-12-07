import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Archive,
  Compass,
  Flame,
  Gavel,
  Plus,
  RefreshCw,
  Sparkles,
  VenetianMask,
} from 'lucide-react';
import { useSession } from '../../context/SessionContext';
import { PublisherModal } from '../publisher/PublisherModal';
import { WbdsLogo } from './WbdsLogo';

const NAV_ITEMS = [
  { to: '/muro', label: 'Muro', icon: Sparkles },
  { to: '/termometro', label: 'Picante', icon: Flame },
  { to: '/explorar', label: 'Explorar', icon: Compass },
  { to: '/tribunal', label: 'Tribunal', icon: Gavel },
  { to: '/baul', label: 'Mi Baúl', icon: Archive },
];

export const LayoutShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    session,
    channels,
    isBackendOnline,
    publisherOpen,
    publisherDefaultChannel,
    refreshHealth,
    openPublisher,
    closePublisher,
    notifyFeedUpdated,
  } = useSession();

  return (
    <div className="wbds-bg">
      <header className="wbds-header">
        <div className="wbds-header-inner">
          <Link to={session ? '/muro' : '/'} className="wbds-brand" aria-label="Inicio Wbds">
            <WbdsLogo height={32} />
          </Link>

          <nav className="wbds-nav" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `wbds-nav-link${isActive ? ' active' : ''}`}
                >
                  <Icon size={14} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="wbds-session-bar">
            <button
              type="button"
              onClick={() => openPublisher()}
              className="wbds-btn wbds-btn-primary wbds-btn-sm"
            >
              <Plus size={14} />
              <span>Publicar</span>
            </button>

            <Link
              to="/disfraz"
              className={`wbds-pill ${session ? 'wbds-pill-panca' : ''}`}
              title="Cambiar disfraz temporal"
            >
              {session ? (
                <>
                  <span>{session.avatarEmoji}</span>
                  <span>{session.alias}</span>
                </>
              ) : (
                <>
                  <VenetianMask size={14} />
                  <span>Elegir disfraz</span>
                </>
              )}
            </Link>
          </div>
        </div>
      </header>

      {isBackendOnline === false && (
        <div className="wbds-offline-banner" role="status">
          <div className="wbds-offline-banner-inner">
            <span>
              <strong>Sin conexión al servidor:</strong> mostrando datos de demostración de solo lectura.
            </span>
            <button type="button" onClick={() => void refreshHealth()} className="wbds-btn wbds-btn-sm">
              <RefreshCw size={14} />
              <span>Reintentar</span>
            </button>
          </div>
        </div>
      )}

      <main className="wbds-main">
        <div className="wbds-container">{children}</div>
      </main>

      <footer className="wbds-footer">
        <div
          className="wbds-container"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span>
            <strong>Wbds</strong> · Ají Panca del Perú — Anónimo, no impune.
          </span>
          <div style={{ display: 'flex', gap: 16 }}>
            <Link to="/">Inicio y Reglas</Link>
            <Link to="/disfraz">Disfraz</Link>
            <Link to="/admin">Moderación</Link>
          </div>
        </div>
      </footer>

      <PublisherModal
        open={publisherOpen}
        onClose={closePublisher}
        channels={channels}
        defaultChannel={publisherDefaultChannel}
        onCreated={notifyFeedUpdated}
      />
    </div>
  );
};
