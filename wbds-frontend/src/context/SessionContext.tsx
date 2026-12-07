import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  burnMySession,
  checkHealth,
  createEphemeralSession,
  fetchChannels,
  fetchMySession,
  updateMyDisguise,
} from '../api/endpoints';
import { ApiError, getStoredSessionToken, setStoredSessionToken } from '../api/client';
import type { Channel, SessionInfo } from '../api/types';

interface SessionContextValue {
  session: SessionInfo | null;
  shortTokenCode: string | null;
  channels: Channel[];
  loadingSession: boolean;
  isBackendOnline: boolean | null;
  dbStatus: string;
  publisherOpen: boolean;
  publisherDefaultChannel: string;
  feedRefreshKey: number;
  openPublisher: (defaultChannel?: string) => void;
  closePublisher: () => void;
  notifyFeedUpdated: () => void;
  refreshHealth: () => Promise<void>;
  activateDisguise: (input: { alias?: string; avatarEmoji?: string; pin?: string }) => Promise<SessionInfo>;
  rotateDisguise: (input: { alias?: string; avatarEmoji?: string }) => Promise<SessionInfo>;
  panicBurn: () => Promise<string>;
  panicAndRotate: () => Promise<{ message: string; nextSession?: SessionInfo }>;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export const SessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loadingSession, setLoadingSession] = useState(true);
  const [isBackendOnline, setIsBackendOnline] = useState<boolean | null>(null);
  const [dbStatus, setDbStatus] = useState<string>('checking');

  const [publisherOpen, setPublisherOpen] = useState(false);
  const [publisherDefaultChannel, setPublisherDefaultChannel] = useState('huevadas');
  const [feedRefreshKey, setFeedRefreshKey] = useState(0);

  const refreshHealth = useCallback(async () => {
    const status = await checkHealth();
    setIsBackendOnline(status.online);
    setDbStatus(status.database);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      await refreshHealth();
      try {
        const ch = await fetchChannels();
        if (active) setChannels(ch.data);
      } catch {
        // fallback already handled in endpoints
      }

      const existingToken = getStoredSessionToken();
      if (!existingToken) {
        if (active) setLoadingSession(false);
        return;
      }
      try {
        const me = await fetchMySession();
        if (active) {
          setSession(me);
          setIsBackendOnline(true);
        }
      } catch (err) {
        // Solo descartamos el token si el servidor lo rechaza de forma definitiva.
        // Un fallo de red o un 5xx puede ser transitorio: conservamos la sesión.
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setStoredSessionToken(null);
          if (active) setSession(null);
        }
      } finally {
        if (active) setLoadingSession(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [refreshHealth]);

  const shortTokenCode = useMemo(() => {
    if (!session?.id) return null;
    const clean = session.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    return `#WBDS-${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
  }, [session]);

  const openPublisher = useCallback((defaultChannel?: string) => {
    if (defaultChannel) setPublisherDefaultChannel(defaultChannel);
    setPublisherOpen(true);
  }, []);

  const closePublisher = useCallback(() => {
    setPublisherOpen(false);
  }, []);

  const notifyFeedUpdated = useCallback(() => {
    setFeedRefreshKey((k) => k + 1);
  }, []);

  const activateDisguise = useCallback(
    async (input: { alias?: string; avatarEmoji?: string; pin?: string }) => {
      const res = await createEphemeralSession(input);
      setStoredSessionToken(res.token);
      setSession(res.session);
      setIsBackendOnline(true);
      return res.session;
    },
    [],
  );

  const rotateDisguise = useCallback(
    async (input: { alias?: string; avatarEmoji?: string }) => {
      const updated = await updateMyDisguise(input);
      setSession(updated);
      setIsBackendOnline(true);
      return updated;
    },
    [],
  );

  const panicBurn = useCallback(async () => {
    const token = getStoredSessionToken();
    let message = 'Token local eliminado y sesión cerrada.';
    try {
      // Intentamos quemar la sesión en el servidor siempre que haya token y no
      // sepamos con certeza que el backend está caído.
      if (token && isBackendOnline !== false) {
        const res = await burnMySession();
        message = res.message;
      }
    } catch {
      message = 'No se pudo avisar al servidor, pero tu token local fue eliminado.';
    } finally {
      setStoredSessionToken(null);
      setSession(null);
    }
    return message;
  }, [isBackendOnline]);

  const panicAndRotate = useCallback(async () => {
    const burnMsg = await panicBurn();
    if (isBackendOnline === false) {
      return { message: burnMsg };
    }
    try {
      const fresh = await createEphemeralSession({});
      setStoredSessionToken(fresh.token);
      setSession(fresh.session);
      return {
        message: `${burnMsg} Nueva identidad efímera asignada: ${fresh.session.avatarEmoji} ${fresh.session.alias}.`,
        nextSession: fresh.session,
      };
    } catch {
      return { message: `${burnMsg} No se pudo crear una identidad nueva (sin conexión).` };
    }
  }, [isBackendOnline, panicBurn]);

  return (
    <SessionContext.Provider
      value={{
        session,
        shortTokenCode,
        channels,
        loadingSession,
        isBackendOnline,
        dbStatus,
        publisherOpen,
        publisherDefaultChannel,
        feedRefreshKey,
        openPublisher,
        closePublisher,
        notifyFeedUpdated,
        refreshHealth,
        activateDisguise,
        rotateDisguise,
        panicBurn,
        panicAndRotate,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
};

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession debe usarse dentro de SessionProvider');
  }
  return ctx;
}
