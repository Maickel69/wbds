const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

/**
 * Convierte una ruta de recurso del backend (p. ej. "/uploads/foto.jpg")
 * en una URL absoluta que funcione aunque el frontend viva en otro dominio.
 */
export function resolveMediaUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const origin = API_BASE.startsWith('http')
    ? new URL(API_BASE).origin
    : window.location.origin;
  return `${origin}${path.startsWith('/') ? '' : '/'}${path}`;
}

export const SESSION_TOKEN_KEY = 'wbds_session_token';
export const ADMIN_TOKEN_KEY = 'wbds_admin_token';

export class ApiError extends Error {
  status: number;
  details?: unknown;
  isNetworkError: boolean;

  constructor(message: string, status: number, details?: unknown, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.isNetworkError = isNetworkError;
  }
}

export function getStoredSessionToken(): string | null {
  return localStorage.getItem(SESSION_TOKEN_KEY);
}

export function setStoredSessionToken(token: string | null) {
  if (token) {
    localStorage.setItem(SESSION_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(SESSION_TOKEN_KEY);
  }
}

export function getStoredAdminToken(): string | null {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setStoredAdminToken(token: string | null) {
  if (token) {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  }
}

interface FetchOptions extends RequestInit {
  useSession?: boolean;
  useAdmin?: boolean;
}

export async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { useSession = true, useAdmin = false, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (!headers.has('Content-Type') && rest.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (useSession) {
    const token = getStoredSessionToken();
    if (token) {
      headers.set('X-Session-Token', token);
    }
  }

  if (useAdmin) {
    const adminToken = getStoredAdminToken();
    if (adminToken) {
      headers.set('Authorization', `Bearer ${adminToken}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers,
    });
  } catch (err) {
    throw new ApiError(
      'No se pudo conectar con la API de Wbds en NestJS.',
      0,
      err,
      true,
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    const isJsonPayload = typeof payload === 'object' && payload !== null;
    const isProxyDown =
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504 ||
      (response.status === 500 && !isJsonPayload);
    const msg =
      typeof payload === 'object' && payload !== null && 'message' in payload
        ? Array.isArray((payload as { message: unknown }).message)
          ? String((payload as { message: string[] }).message[0])
          : String((payload as { message: string }).message)
        : `Error HTTP ${response.status}`;

    throw new ApiError(msg, response.status, payload, isProxyDown);
  }

  return payload as T;
}
