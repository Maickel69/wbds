import React from 'react';
import type { PancaLevel } from '../api/types';

export function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMin < 60) return `hace ${diffMin}m`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `hace ${diffHours}h`;
  return `hace ${Math.round(diffHours / 24)}d`;
}

export function clampPancaLevel(lvl: number): PancaLevel {
  if (lvl <= 1) return 1;
  if (lvl >= 3) return 3;
  return 2;
}

const REDACTED_SPLIT_RE = /(\[[^\]]*(?:CENSURADO|BLOQUEADO|OCULTO|REDACTED)[^\]]*\])/g;

export function renderRedactedText(text: string): React.ReactNode {
  const parts = text.split(REDACTED_SPLIT_RE);
  return parts.map((part, idx) =>
    part.startsWith('[') &&
    /(?:CENSURADO|BLOQUEADO|OCULTO|REDACTED)/.test(part) ? (
      <span key={idx} className="wbds-redacted" title="Dato sensible protegido por Anti-Doxx">
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    ),
  );
}
