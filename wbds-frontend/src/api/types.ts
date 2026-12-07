export type ThreadStatus = 'ACTIVE' | 'QUARANTINE' | 'REMOVED';
export type ReportReason = 'DOXXING' | 'HARASSMENT' | 'SPAM';
export type TribunalDecision = 'DELETE' | 'CENSOR_KEEP';
export type DoxxAction = 'REDACT' | 'BLOCK' | 'QUARANTINE';
export type PancaLevel = 1 | 2 | 3;

export const PANCA_META: Record<
  PancaLevel,
  { level: PancaLevel; label: string; badge: string; temp: string; short: string }
> = {
  1: { level: 1, label: 'Tibio', badge: '🌶️ Tibio', temp: '45°C', short: 'Calentando' },
  2: { level: 2, label: 'Picante', badge: '🌶️🌶️ Picante', temp: '75°C', short: 'Pica rico' },
  3: { level: 3, label: 'Bomba', badge: '🌶️🌶️🌶️ Bomba', temp: '100°C', short: 'Escándalo' },
};

export const CHANNEL_META: Record<
  string,
  { emoji: string; name: string; tagline: string }
> = {
  huevadas: { emoji: '😂', name: 'Huevadas', tagline: 'Combi, madrugada y humor de pasillo' },
  chamba: { emoji: '💼', name: 'Chamba', tagline: 'Oficinas, gerentes y secretos de agencia' },
  u: { emoji: '🎓', name: 'La U', tagline: 'Campus, profes, grupos fantasma y tesis' },
  farandula: { emoji: '🎬', name: 'Farándula', tagline: 'Eventos, podcasts y ampays locales' },
  amor: { emoji: '💔', name: 'Amores', tagline: 'Exs que escriben de noche y dramas reales' },
};

export interface Channel {
  id: number;
  slug: string;
  name: string;
  description: string;
}

export interface PresetDisguise {
  alias: string;
  avatarEmoji: string;
  bio: string;
}

export interface SessionInfo {
  id: string;
  alias: string;
  avatarEmoji: string;
  status: string;
  expiresAt: string;
  createdAt?: string;
  hasPin?: boolean;
}

export interface ThreadSummary {
  id: string;
  alias: string;
  avatarEmoji: string;
  channel: { id: number; slug: string; name: string } | null;
  content: string;
  pancaLevel: number;
  status: ThreadStatus;
  pancaCount: number;
  beliefYesCount: number;
  beliefNoCount: number;
  replyCount: number;
  reportCount: number;
  scovilleScore: number;
  mediaUrl: string | null;
  createdAt: string;
  voted: boolean;
  saved: boolean;
  myBelief: boolean | null;
}

export interface ReplyItem {
  id: string;
  threadId: string;
  parentReplyId: string | null;
  alias: string;
  avatarEmoji: string;
  content: string;
  depth: number;
  createdAt: string;
}

export interface ThreadDetail extends ThreadSummary {
  replies: ReplyItem[];
}

export interface PaginatedThreads {
  total: number;
  page: number;
  limit: number;
  items: ThreadSummary[];
}

export interface ThermometerItem {
  rank: number;
  id: string;
  alias: string;
  avatarEmoji: string;
  channel: { slug: string; name: string } | null;
  content: string;
  pancaLevel: number;
  pancaCount: number;
  beliefYesCount: number;
  beliefNoCount: number;
  replyCount: number;
  scovilleScore: number;
  temperatureC: number;
  createdAt: string;
}

export interface ThermometerResponse {
  ranking: ThermometerItem[];
  channels: Array<{
    slug: string;
    name: string;
    threadsCount: number;
    totalPanca: number;
  }>;
}

export interface ExploreItem {
  id: string;
  alias: string;
  avatarEmoji: string;
  channel: { slug: string; name: string } | null;
  content: string;
  pancaLevel: number;
  pancaCount: number;
  beliefYesCount: number;
  beliefNoCount: number;
  beliefPct: number;
  replyCount: number;
  scovilleScore: number;
  createdAt: string;
}

export interface VaultResponse {
  session: {
    id: string;
    alias: string;
    avatarEmoji: string;
    expiresAt: string;
  };
  savedThreads: Array<{
    id: string;
    alias: string;
    avatarEmoji: string;
    channel: string;
    content: string;
    pancaLevel: number;
    pancaCount: number;
    createdAt: string;
  }>;
  authoredThreads: Array<{
    id: string;
    channel: string;
    content: string;
    status: ThreadStatus;
    pancaCount: number;
    replyCount: number;
    createdAt: string;
  }>;
}

export interface TribunalCase {
  id: string;
  alias: string;
  channel: { slug: string; name: string } | null;
  sanitizedContent: string;
  reportCount: number;
  deleteVotes: number;
  censorKeepVotes: number;
  myDecision?: TribunalDecision | null;
  createdAt: string;
}

export interface AdminKpis {
  activeThreads: number;
  quarantineThreads: number;
  activeSessions: number;
  regexHits: number;
  activeRulesCount: number;
}

export interface AdminQueueItem {
  id: string;
  alias: string;
  channel: string;
  originalContent: string;
  sanitizedContent: string;
  reportCount: number;
  createdAt: string;
}

export interface DoxxRule {
  id: number;
  name: string;
  pattern: string;
  action: DoxxAction;
  hitsCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface ModerationLog {
  id: string;
  threadId: string | null;
  adminId: string | null;
  admin?: { id: string; username: string; role: string } | null;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}
