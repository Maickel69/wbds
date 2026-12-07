import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Check, Flag, MessageSquare, Share2 } from 'lucide-react';
import { resolveMediaUrl } from '../../api/client';
import {
  CHANNEL_META,
  PANCA_META,
  type ThreadSummary,
} from '../../api/types';
import { clampPancaLevel, formatRelativeTime, renderRedactedText } from '../../utils/format';

interface ThreadCardProps {
  thread: ThreadSummary;
  onPancaVote?: (id: string) => void;
  onBeliefVote?: (id: string, isReal: boolean) => void;
  onBookmark?: (id: string) => void;
  onReport?: (id: string) => void;
  compact?: boolean;
}

export const ThreadCard: React.FC<ThreadCardProps> = ({
  thread,
  onPancaVote,
  onBeliefVote,
  onBookmark,
  onReport,
  compact = false,
}) => {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
    },
    [],
  );

  const totalBelief = thread.beliefYesCount + thread.beliefNoCount;
  const yesPct = totalBelief > 0 ? Math.round((thread.beliefYesCount / totalBelief) * 100) : 50;
  const noPct = 100 - yesPct;

  const pancaLevel = clampPancaLevel(thread.pancaLevel);
  const spice = PANCA_META[pancaLevel];
  const channelSlug = thread.channel?.slug ?? 'huevadas';
  const channelMeta = CHANNEL_META[channelSlug];

  const handleShare = async () => {
    const url = `${window.location.origin}/hilo/${thread.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Si el portapapeles falla no mostramos "Copiado".
    }
  };

  return (
    <article className="wbds-card wbds-card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'var(--slate)',
              border: '1px solid var(--line-soft)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.1rem',
              flexShrink: 0,
            }}
          >
            {thread.avatarEmoji}
          </span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.94rem', color: '#ffffff' }}>
              {thread.alias}
            </div>
            <div className="wbds-muted" style={{ fontSize: '0.78rem' }}>
              {channelMeta ? `${channelMeta.emoji} ${channelMeta.name}` : thread.channel?.name || 'General'} ·{' '}
              {formatRelativeTime(thread.createdAt)}
            </div>
          </div>
        </div>

        <span
          className={`wbds-pill ${pancaLevel === 3 ? 'wbds-pill-panca' : ''}`}
          title={`Picante ${spice.label}`}
        >
          {[1, 2, 3].map((idx) => (
            <img
              key={idx}
              src="/assets/aji-panca.svg"
              alt=""
              style={{
                width: 13,
                height: 13,
                opacity: idx <= pancaLevel ? 1 : 0.2,
                filter: idx <= pancaLevel ? 'none' : 'grayscale(1)',
              }}
            />
          ))}
          <span>{spice.label}</span>
        </span>
      </header>

      <div style={{ fontSize: '0.97rem', lineHeight: 1.56, color: 'var(--chalk)' }}>
        {renderRedactedText(thread.content)}
      </div>

      {thread.mediaUrl && (
        <Link
          to={`/hilo/${thread.id}`}
          style={{
            display: 'block',
            borderRadius: 12,
            overflow: 'hidden',
            border: '1px solid var(--line)',
            background: '#050507',
          }}
        >
          <img
            src={resolveMediaUrl(thread.mediaUrl)}
            alt="Captura adjunta protegida"
            loading="lazy"
            style={{ width: '100%', maxHeight: 320, objectFit: 'cover', display: 'block' }}
          />
        </Link>
      )}

      {/* Encuesta ¿Te la crees? */}
      <div className="wbds-poll-box">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.78rem',
            color: 'var(--mute)',
          }}
        >
          <strong style={{ color: 'var(--soft)' }}>¿Te la crees?</strong>
          <span className="wbds-mono">{totalBelief} votos</span>
        </div>

        <div
          className="wbds-belief-track"
          role="img"
          aria-label={`${yesPct}% de la comunidad la cree real`}
        >
          <div className="wbds-belief-yes" style={{ width: `${yesPct}%` }} />
        </div>

        {!compact && onBeliefVote && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => onBeliefVote(thread.id, true)}
              aria-pressed={thread.myBelief === true}
              className={`wbds-btn wbds-btn-sm ${thread.myBelief === true ? 'wbds-btn-caliz' : ''}`}
              style={{ flex: 1 }}
            >
              Sí, es real · {yesPct}%
            </button>
            <button
              type="button"
              onClick={() => onBeliefVote(thread.id, false)}
              aria-pressed={thread.myBelief === false}
              className={`wbds-btn wbds-btn-sm ${thread.myBelief === false ? 'wbds-btn-danger' : ''}`}
              style={{ flex: 1 }}
            >
              Puro humo · {noPct}%
            </button>
          </div>
        )}
      </div>

      <footer className="wbds-action-bar">
        <div className="wbds-action-group">
          <button
            type="button"
            onClick={() => onPancaVote?.(thread.id)}
            aria-pressed={thread.voted}
            className={`wbds-btn wbds-btn-sm ${thread.voted ? 'wbds-btn-primary' : ''}`}
            title="Dar Ají Panca"
          >
            <img src="/assets/aji-panca.svg" alt="" style={{ width: 14, height: 14 }} />
            <span className="wbds-mono">{thread.pancaCount}</span>
          </button>

          <Link to={`/hilo/${thread.id}`} className="wbds-btn wbds-btn-sm">
            <MessageSquare size={14} />
            <span>{thread.replyCount}</span>
          </Link>

          {onBookmark && (
            <button
              type="button"
              onClick={() => onBookmark(thread.id)}
              aria-pressed={thread.saved}
              className={`wbds-btn wbds-btn-sm ${thread.saved ? 'wbds-btn-caliz' : ''}`}
            >
              <Bookmark size={14} />
              <span>{thread.saved ? 'Guardado' : 'Guardar'}</span>
            </button>
          )}
        </div>

        <div className="wbds-action-group">
          <button type="button" onClick={handleShare} className="wbds-icon-btn" title="Copiar enlace">
            {copied ? <Check size={14} color="#6d9645" /> : <Share2 size={14} />}
            <span>{copied ? 'Copiado' : 'Compartir'}</span>
          </button>

          {onReport && (
            <button
              type="button"
              onClick={() => onReport(thread.id)}
              className="wbds-icon-btn danger"
              title="Reportar hilo"
            >
              <Flag size={14} />
              <span>Reportar</span>
            </button>
          )}
        </div>
      </footer>
    </article>
  );
};
