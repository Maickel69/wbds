import { ApiError, apiFetch } from './client';
import {
  DEMO_ADMIN_KPIS,
  DEMO_ADMIN_LOGS,
  DEMO_ADMIN_QUEUE,
  DEMO_ADMIN_RULES,
  DEMO_CHANNELS,
  DEMO_EXPLORE,
  DEMO_PRESETS,
  DEMO_THERMOMETER,
  DEMO_THREAD_DETAILS,
  DEMO_THREADS,
  DEMO_TRIBUNAL_CASES,
} from './fallbackData';
import type {
  AdminKpis,
  AdminQueueItem,
  Channel,
  DoxxAction,
  DoxxRule,
  ExploreItem,
  ModerationLog,
  PaginatedThreads,
  PresetDisguise,
  ReportReason,
  SessionInfo,
  ThermometerResponse,
  ThreadDetail,
  ThreadSummary,
  TribunalCase,
  TribunalDecision,
  VaultResponse,
} from './types';

async function withOfflineFallback<T>(
  fn: () => Promise<T>,
  fallback: () => T,
): Promise<{ data: T; offline: boolean }> {
  try {
    const data = await fn();
    return { data, offline: false };
  } catch (err) {
    if (err instanceof ApiError && err.isNetworkError) {
      return { data: fallback(), offline: true };
    }
    throw err;
  }
}

export async function checkHealth(): Promise<{ online: boolean; database: string }> {
  try {
    const res = await apiFetch<{ status: string; database: string }>('/health', { useSession: false });
    // "degraded" significa que la API vive pero MySQL no responde: para la UI
    // eso equivale a estar sin conexión, porque las consultas van a fallar.
    return { online: res.status === 'ok' && res.database === 'ok', database: res.database };
  } catch {
    return { online: false, database: 'offline' };
  }
}

export async function fetchChannels() {
  return withOfflineFallback<Channel[]>(
    () => apiFetch<Channel[]>('/channels', { useSession: false }),
    () => DEMO_CHANNELS,
  );
}

export async function fetchPresets() {
  return withOfflineFallback<PresetDisguise[]>(
    () => apiFetch<PresetDisguise[]>('/sessions/presets', { useSession: false }),
    () => DEMO_PRESETS,
  );
}

export async function createEphemeralSession(input: {
  alias?: string;
  avatarEmoji?: string;
  pin?: string;
}) {
  return apiFetch<{ token: string; session: SessionInfo }>('/sessions', {
    method: 'POST',
    body: JSON.stringify(input),
    useSession: false,
  });
}

export async function fetchMySession() {
  return apiFetch<SessionInfo>('/sessions/me');
}

export async function updateMyDisguise(input: { alias?: string; avatarEmoji?: string }) {
  return apiFetch<SessionInfo>('/sessions/me/disguise', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function burnMySession() {
  return apiFetch<{ burned: boolean; message: string }>('/sessions/me/panic', {
    method: 'POST',
  });
}

export async function uploadAmpayImage(dataUrl: string) {
  return apiFetch<{ mediaUrl: string }>('/uploads/ampay', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
}

export async function fetchThreads(params: {
  channel?: string;
  sort?: 'recent' | 'hot' | 'real';
  q?: string;
  pancaLevel?: number;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params.channel) qs.set('channel', params.channel);
  if (params.sort) qs.set('sort', params.sort);
  if (params.q) qs.set('q', params.q);
  if (params.pancaLevel) qs.set('pancaLevel', String(params.pancaLevel));
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  return withOfflineFallback<PaginatedThreads>(
    () => apiFetch<PaginatedThreads>(`/threads?${qs.toString()}`),
    () => {
      let items = [...DEMO_THREADS];
      if (params.channel) {
        items = items.filter((t) => t.channel?.slug === params.channel);
      }
      if (params.q) {
        const term = params.q.toLowerCase();
        items = items.filter(
          (t) =>
            t.content.toLowerCase().includes(term) ||
            t.alias.toLowerCase().includes(term),
        );
      }
      if (params.pancaLevel) {
        items = items.filter((t) => t.pancaLevel >= (params.pancaLevel ?? 1));
      }
      if (params.sort === 'hot') {
        items.sort((a, b) => b.scovilleScore - a.scovilleScore);
      } else if (params.sort === 'real') {
        items.sort((a, b) => b.beliefYesCount - a.beliefYesCount);
      }
      return {
        total: items.length,
        page: 1,
        limit: items.length,
        items,
      };
    },
  );
}

export async function createThread(input: {
  channelSlug: string;
  content: string;
  pancaLevel: number;
  mediaUrl?: string;
}) {
  return apiFetch<{ quarantined: boolean; redactedRules: string[]; thread: ThreadSummary }>(
    '/threads',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export async function fetchThreadDetail(id: string) {
  return withOfflineFallback<ThreadDetail>(
    () => apiFetch<ThreadDetail>(`/threads/${id}`),
    () => {
      if (DEMO_THREAD_DETAILS[id]) return DEMO_THREAD_DETAILS[id];
      const base = DEMO_THREADS.find((t) => t.id === id) ?? DEMO_THREADS[0];
      return { ...base, replies: [] };
    },
  );
}

export async function createReply(
  threadId: string,
  input: { content: string; parentReplyId?: string },
) {
  return apiFetch<{
    id: string;
    threadId: string;
    parentReplyId: string | null;
    alias: string;
    avatarEmoji: string;
    content: string;
    depth: number;
    createdAt: string;
    redactedRules: string[];
  }>(`/threads/${threadId}/replies`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function voteBelief(threadId: string, isReal: boolean) {
  return apiFetch<{
    threadId: string;
    myBelief: boolean;
    beliefYesCount: number;
    beliefNoCount: number;
  }>(`/threads/${threadId}/belief`, {
    method: 'POST',
    body: JSON.stringify({ isReal }),
  });
}

export async function togglePancaVote(threadId: string) {
  return apiFetch<{
    threadId: string;
    voted: boolean;
    pancaCount: number;
    scovilleScore: number;
  }>(`/threads/${threadId}/panca`, {
    method: 'POST',
  });
}

export async function toggleBookmark(threadId: string) {
  return apiFetch<{ threadId: string; saved: boolean }>(`/threads/${threadId}/bookmark`, {
    method: 'POST',
  });
}

export async function fetchVault() {
  return apiFetch<VaultResponse>('/vault');
}

export async function fetchThermometer() {
  return withOfflineFallback<ThermometerResponse>(
    () => apiFetch<ThermometerResponse>('/discovery/thermometer', { useSession: false }),
    () => DEMO_THERMOMETER,
  );
}

export async function fetchExplore(params: {
  q?: string;
  channel?: string;
  pancaLevel?: number;
  minBeliefPct?: number;
}) {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.channel) qs.set('channel', params.channel);
  if (params.pancaLevel) qs.set('pancaLevel', String(params.pancaLevel));
  if (params.minBeliefPct) qs.set('minBeliefPct', String(params.minBeliefPct));

  return withOfflineFallback<ExploreItem[]>(
    () => apiFetch<ExploreItem[]>(`/discovery/explore?${qs.toString()}`, { useSession: false }),
    () => {
      return DEMO_EXPLORE.filter((item) => {
        if (params.channel && item.channel?.slug !== params.channel) return false;
        if (params.pancaLevel && item.pancaLevel < params.pancaLevel) return false;
        if (params.minBeliefPct && item.beliefPct < params.minBeliefPct) return false;
        if (params.q) {
          const term = params.q.toLowerCase();
          if (!item.content.toLowerCase().includes(term) && !item.alias.toLowerCase().includes(term)) {
            return false;
          }
        }
        return true;
      });
    },
  );
}

export async function reportThread(
  threadId: string,
  input: { reason: ReportReason; note?: string },
) {
  return apiFetch<{ threadId: string; reportCount: number; quarantined: boolean }>(
    `/threads/${threadId}/reports`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

export async function fetchTribunalCases() {
  return withOfflineFallback<TribunalCase[]>(
    () => apiFetch<TribunalCase[]>('/tribunal/cases'),
    () => DEMO_TRIBUNAL_CASES,
  );
}

export async function voteTribunalCase(caseId: string, decision: TribunalDecision) {
  return apiFetch<{
    threadId: string;
    myDecision: TribunalDecision;
    deleteVotes: number;
    censorKeepVotes: number;
  }>(`/tribunal/cases/${caseId}/vote`, {
    method: 'POST',
    body: JSON.stringify({ decision }),
  });
}

export async function adminLogin(username: string, password: string) {
  return apiFetch<{ accessToken: string; admin: { id: string; username: string; role: string } }>(
    '/admin/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ username, password }),
      useSession: false,
    },
  );
}

export async function fetchAdminDashboardOfflineFallback() {
  return {
    kpis: DEMO_ADMIN_KPIS,
    queue: DEMO_ADMIN_QUEUE,
    rules: DEMO_ADMIN_RULES,
    logs: DEMO_ADMIN_LOGS,
  };
}

export async function fetchAdminKpis() {
  return apiFetch<AdminKpis>('/admin/kpis', { useSession: false, useAdmin: true });
}

export async function fetchAdminQueue() {
  return apiFetch<AdminQueueItem[]>('/admin/queue', { useSession: false, useAdmin: true });
}

export async function moderateAdminThread(
  threadId: string,
  input: { decision: 'APPROVE_CENSORED' | 'PURGE'; sanitizedContent?: string },
) {
  return apiFetch<{ id: string; status: string; sanitizedContent: string }>(
    `/admin/threads/${threadId}/moderate`,
    {
      method: 'POST',
      body: JSON.stringify(input),
      useSession: false,
      useAdmin: true,
    },
  );
}

export async function fetchAdminRules() {
  return apiFetch<DoxxRule[]>('/admin/rules', { useSession: false, useAdmin: true });
}

export async function createAdminRule(input: { name: string; pattern: string; action: DoxxAction }) {
  return apiFetch<DoxxRule>('/admin/rules', {
    method: 'POST',
    body: JSON.stringify(input),
    useSession: false,
    useAdmin: true,
  });
}

export async function updateAdminRule(id: number, input: { isActive?: boolean; action?: DoxxAction }) {
  return apiFetch<DoxxRule>(`/admin/rules/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
    useSession: false,
    useAdmin: true,
  });
}

export async function fetchAdminLogs() {
  return apiFetch<ModerationLog[]>('/admin/logs', { useSession: false, useAdmin: true });
}
