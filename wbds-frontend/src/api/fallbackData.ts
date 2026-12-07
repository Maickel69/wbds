import type {
  AdminKpis,
  AdminQueueItem,
  Channel,
  DoxxRule,
  ExploreItem,
  ModerationLog,
  PresetDisguise,
  ThermometerResponse,
  ThreadDetail,
  ThreadSummary,
  TribunalCase,
} from './types';

export const DEMO_CHANNELS: Channel[] = [
  { id: 1, slug: 'huevadas', name: 'Huevadas', description: 'Pensamientos random, cosas de la combi y debates absurdos del día' },
  { id: 2, slug: 'chamba', name: 'Chamba', description: 'Oficinas, gerentes, prácticas, RRHH y secretos de agencia' },
  { id: 3, slug: 'u', name: 'La U', description: 'Campus, profes, sustentaciones y vida universitaria' },
  { id: 4, slug: 'farandula', name: 'Farándula', description: 'Influencers, eventos, noches de Barranco y Cieneguilla' },
  { id: 5, slug: 'amor', name: 'Amores', description: 'Exs que vuelven a escribir, vistos y dramas sentimentales' },
];

export const DEMO_PRESETS: PresetDisguise[] = [
  { alias: 'Vecino del 3B', avatarEmoji: '🕶️', bio: 'Escucha todo desde el balcón' },
  { alias: 'La de contabilidad', avatarEmoji: '🧾', bio: 'Sabe quién debe viáticos' },
  { alias: 'Señora del emoliente', avatarEmoji: '🍵', bio: 'Conoce las movidas de la esquina' },
  { alias: 'Practicante resentido', avatarEmoji: '🧃', bio: 'Trabaja gratis pero todo ve' },
  { alias: 'Delegado del salón', avatarEmoji: '📚', bio: 'Tiene el grupo de WhatsApp real' },
  { alias: 'El que pide yapa', avatarEmoji: '🌶️', bio: 'Siempre quiere más contexto' },
];

export const DEMO_THREADS: ThreadSummary[] = [
  {
    id: '33333333-3333-4333-8333-333333333301',
    alias: 'La de contabilidad',
    avatarEmoji: '🧾',
    channel: DEMO_CHANNELS[1],
    content:
      'En la agencia botaron hoy a dos gerentes. Usaban la plata de la pauta de Meta para pagarse viajes a Máncora con practicantes. Y adivinen quién cuadró las facturas...',
    pancaLevel: 3,
    status: 'ACTIVE',
    pancaCount: 189,
    beliefYesCount: 142,
    beliefNoCount: 31,
    replyCount: 2,
    reportCount: 0,
    scovilleScore: 96.4,
    mediaUrl: null,
    createdAt: new Date(Date.now() - 45 * 60_000).toISOString(),
    voted: false,
    saved: false,
    myBelief: null,
  },
  {
    id: '33333333-3333-4333-8333-333333333302',
    alias: 'Practicante resentido',
    avatarEmoji: '🧃',
    channel: DEMO_CHANNELS[2],
    content:
      'Un grupo de 9no ciclo entregó el informe con pie de página de 2024 y el jurado recién se dio cuenta en plena sustentación con proyector prendido.',
    pancaLevel: 3,
    status: 'ACTIVE',
    pancaCount: 134,
    beliefYesCount: 112,
    beliefNoCount: 18,
    replyCount: 1,
    reportCount: 0,
    scovilleScore: 89.2,
    mediaUrl: null,
    createdAt: new Date(Date.now() - 110 * 60_000).toISOString(),
    voted: false,
    saved: false,
    myBelief: null,
  },
  {
    id: '33333333-3333-4333-8333-333333333303',
    alias: 'Señora del emoliente',
    avatarEmoji: '🍵',
    channel: DEMO_CHANNELS[0],
    content:
      'Debate serio de madrugada: si el pan con chicharrón lleva camote frito, ¿técnicamente cuenta como porción de verduras o me estoy engañando solo?',
    pancaLevel: 1,
    status: 'ACTIVE',
    pancaCount: 78,
    beliefYesCount: 44,
    beliefNoCount: 40,
    replyCount: 1,
    reportCount: 0,
    scovilleScore: 62.4,
    mediaUrl: null,
    createdAt: new Date(Date.now() - 210 * 60_000).toISOString(),
    voted: false,
    saved: false,
    myBelief: null,
  },
  {
    id: '33333333-3333-4333-8333-333333333304',
    alias: 'Vecino del 3B',
    avatarEmoji: '🕶️',
    channel: DEMO_CHANNELS[4],
    content:
      'Descubrí que mi flaco guardaba a su ex como "Soporte Técnico Sunat" y me di cuenta recién cuando le sonó el WhatsApp a las 11 de la noche.',
    pancaLevel: 2,
    status: 'ACTIVE',
    pancaCount: 95,
    beliefYesCount: 79,
    beliefNoCount: 11,
    replyCount: 0,
    reportCount: 0,
    scovilleScore: 76.0,
    mediaUrl: null,
    createdAt: new Date(Date.now() - 320 * 60_000).toISOString(),
    voted: false,
    saved: false,
    myBelief: null,
  },
];

export const DEMO_THREAD_DETAILS: Record<string, ThreadDetail> = {
  '33333333-3333-4333-8333-333333333301': {
    ...DEMO_THREADS[0],
    replies: [
      {
        id: '44444444-4444-4444-8444-444444444401',
        threadId: '33333333-3333-4333-8333-333333333301',
        parentReplyId: null,
        alias: 'Señora del emoliente',
        avatarEmoji: '🍵',
        content: 'Clásico de agencia en Miraflores, encima dicen "somos familia" antes de recortar bonos.',
        depth: 0,
        createdAt: new Date(Date.now() - 32 * 60_000).toISOString(),
      },
      {
        id: '44444444-4444-4444-8444-444444444402',
        threadId: '33333333-3333-4333-8333-333333333301',
        parentReplyId: '44444444-4444-4444-8444-444444444401',
        alias: 'Practicante resentido',
        avatarEmoji: '🧃',
        content: 'Confirmo, la semana pasada nos pagaron las horas extra con vale de empanada.',
        depth: 1,
        createdAt: new Date(Date.now() - 21 * 60_000).toISOString(),
      },
    ],
  },
};

export const DEMO_THERMOMETER: ThermometerResponse = {
  ranking: DEMO_THREADS.slice()
    .sort((a, b) => b.scovilleScore - a.scovilleScore)
    .map((t, index) => ({
      rank: index + 1,
      id: t.id,
      alias: t.alias,
      avatarEmoji: t.avatarEmoji,
      channel: t.channel,
      content: t.content,
      pancaLevel: t.pancaLevel,
      pancaCount: t.pancaCount,
      beliefYesCount: t.beliefYesCount,
      beliefNoCount: t.beliefNoCount,
      replyCount: t.replyCount,
      scovilleScore: t.scovilleScore,
      temperatureC: Math.min(100, Math.round(45 + t.scovilleScore * 0.55)),
      createdAt: t.createdAt,
    })),
  channels: DEMO_CHANNELS.map((c) => {
    const matching = DEMO_THREADS.filter((t) => t.channel?.slug === c.slug);
    return {
      slug: c.slug,
      name: c.name,
      threadsCount: matching.length,
      totalPanca: matching.reduce((acc, t) => acc + t.pancaCount, 0),
    };
  }),
};

export const DEMO_EXPLORE: ExploreItem[] = DEMO_THREADS.map((t) => {
  const total = t.beliefYesCount + t.beliefNoCount;
  return {
    id: t.id,
    alias: t.alias,
    avatarEmoji: t.avatarEmoji,
    channel: t.channel,
    content: t.content,
    pancaLevel: t.pancaLevel,
    pancaCount: t.pancaCount,
    beliefYesCount: t.beliefYesCount,
    beliefNoCount: t.beliefNoCount,
    beliefPct: total > 0 ? Math.round((t.beliefYesCount / total) * 100) : 0,
    replyCount: t.replyCount,
    scovilleScore: t.scovilleScore,
    createdAt: t.createdAt,
  };
});

export const DEMO_TRIBUNAL_CASES: TribunalCase[] = [
  {
    id: '33333333-3333-4333-8333-333333333305',
    alias: 'Vecino del 3B',
    channel: DEMO_CHANNELS[1],
    sanitizedContent:
      'El que chocó la reja del estacionamiento fue el del auto placa [PLACA VEHICULAR PERÚ CENSURADO] que siempre se estaciona en doble fila.',
    reportCount: 3,
    deleteVotes: 0,
    censorKeepVotes: 0,
    myDecision: null,
    createdAt: new Date(Date.now() - 400 * 60_000).toISOString(),
  },
];

export const DEMO_ADMIN_KPIS: AdminKpis = {
  activeThreads: 4,
  quarantineThreads: 1,
  activeSessions: 4,
  regexHits: 6,
  activeRulesCount: 5,
};

export const DEMO_ADMIN_QUEUE: AdminQueueItem[] = [
  {
    id: '33333333-3333-4333-8333-333333333305',
    alias: 'Vecino del 3B',
    channel: 'Chamba',
    originalContent:
      'El que chocó la reja del estacionamiento fue el del auto placa ABC-123 que siempre se estaciona en doble fila.',
    sanitizedContent:
      'El que chocó la reja del estacionamiento fue el del auto placa [PLACA VEHICULAR PERÚ CENSURADO] que siempre se estaciona en doble fila.',
    reportCount: 3,
    createdAt: new Date(Date.now() - 400 * 60_000).toISOString(),
  },
];

export const DEMO_ADMIN_RULES: DoxxRule[] = [
  { id: 1, name: 'DNI Peruano (8 dígitos)', pattern: '\\b\\d{8}\\b', action: 'BLOCK', hitsCount: 2, isActive: true, createdAt: new Date().toISOString() },
  { id: 2, name: 'Celular Perú (9 dígitos)', pattern: '\\b9\\d{8}\\b', action: 'BLOCK', hitsCount: 3, isActive: true, createdAt: new Date().toISOString() },
  { id: 3, name: 'Correo Electrónico', pattern: '[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}', action: 'REDACT', hitsCount: 1, isActive: true, createdAt: new Date().toISOString() },
  { id: 4, name: 'Placa Vehicular Perú', pattern: '\\b[A-Z0-9]{3}-\\d{3}\\b', action: 'QUARANTINE', hitsCount: 0, isActive: true, createdAt: new Date().toISOString() },
  { id: 5, name: 'Mención con @usuario', pattern: '@[A-Za-z0-9_.]{3,}', action: 'REDACT', hitsCount: 0, isActive: true, createdAt: new Date().toISOString() },
];

export const DEMO_ADMIN_LOGS: ModerationLog[] = [
  {
    id: 'log-demo-1',
    threadId: '33333333-3333-4333-8333-333333333305',
    adminId: null,
    admin: null,
    action: 'AUTO_QUARANTINE_REPORTS',
    metadata: { reports: 3, reason: 'DOXXING' },
    createdAt: new Date(Date.now() - 180 * 60_000).toISOString(),
  },
];
