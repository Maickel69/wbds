import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Camera, ShieldCheck, X } from 'lucide-react';
import { createThread, uploadAmpayImage } from '../../api/endpoints';
import { ApiError } from '../../api/client';
import {
  CHANNEL_META,
  PANCA_META,
  type Channel,
  type PancaLevel,
} from '../../api/types';
import { useSession } from '../../context/SessionContext';
import { detectDoxxPatterns, maskSensitiveText } from '../../utils/antiDoxx';
import { AmpayCanvas } from './AmpayCanvas';

interface PublisherModalProps {
  open: boolean;
  onClose: () => void;
  channels: Channel[];
  defaultChannel?: string;
  onCreated: () => void;
}

export const PublisherModal: React.FC<PublisherModalProps> = ({
  open,
  onClose,
  channels,
  defaultChannel = 'huevadas',
  onCreated,
}) => {
  const { session, isBackendOnline } = useSession();

  const [channelSlug, setChannelSlug] = useState(defaultChannel);
  const [content, setContent] = useState('');
  const [pancaLevel, setPancaLevel] = useState<PancaLevel>(2);
  const [showAmpay, setShowAmpay] = useState(false);
  const [ampayDataUrl, setAmpayDataUrl] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (defaultChannel) {
      setChannelSlug(defaultChannel);
    }
  }, [defaultChannel]);

  const doxxMatches = useMemo(() => detectDoxxPatterns(content), [content]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!session) {
      setErrorMsg('Activa un disfraz en El Vestidor antes de publicar.');
      return;
    }
    if (isBackendOnline === false) {
      setErrorMsg('El servidor NestJS no está disponible en este momento.');
      return;
    }

    setSubmitting(true);
    try {
      let mediaUrl: string | undefined;
      if (showAmpay && ampayDataUrl) {
        const uploaded = await uploadAmpayImage(ampayDataUrl);
        mediaUrl = uploaded.mediaUrl;
      }

      await createThread({
        channelSlug,
        content: content.trim(),
        pancaLevel,
        mediaUrl,
      });

      setContent('');
      setAmpayDataUrl(undefined);
      setShowAmpay(false);
      onCreated();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo publicar el hilo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wbds-modal-backdrop" role="dialog" aria-modal="true" aria-label="Publicar chisme">
      <div className={`wbds-modal ${showAmpay ? 'wide' : ''}`}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <h2 className="wbds-h2" style={{ margin: 0 }}>
              Publicar chisme
            </h2>
            <div className="wbds-muted" style={{ fontSize: '0.82rem' }}>
              {session
                ? `Como ${session.avatarEmoji} ${session.alias} · Filtro Anti-Doxx activo`
                : 'Requiere un disfraz activo para publicar'}
            </div>
          </div>

          <button type="button" onClick={onClose} className="wbds-btn wbds-btn-sm" aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        {!session && (
          <div className="wbds-card" style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.88rem' }}>Primero elige un alias efímero para publicar.</span>
            <Link to="/disfraz" onClick={onClose} className="wbds-btn wbds-btn-primary wbds-btn-sm">
              Elegir disfraz
            </Link>
          </div>
        )}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className={showAmpay ? 'wbds-split-7-5' : undefined}
          style={showAmpay ? undefined : { display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="wbds-grid-2">
              <div>
                <label className="wbds-label" htmlFor="pub-channel">Canal</label>
                <select
                  id="pub-channel"
                  className="wbds-select"
                  value={channelSlug}
                  onChange={(e) => setChannelSlug(e.target.value)}
                >
                  {channels.map((ch) => (
                    <option key={ch.slug} value={ch.slug}>
                      {CHANNEL_META[ch.slug]?.emoji ?? '🌶️'} {ch.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="wbds-label">Nivel de picante</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {([1, 2, 3] as PancaLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setPancaLevel(lvl)}
                      className={`wbds-btn wbds-btn-sm ${pancaLevel === lvl ? 'wbds-btn-primary' : ''}`}
                      style={{ flex: 1 }}
                    >
                      {PANCA_META[lvl].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label className="wbds-label" htmlFor="pub-text" style={{ margin: 0 }}>
                  Tu historia
                </label>
                <span className="wbds-mono wbds-muted" style={{ fontSize: '0.75rem' }}>
                  {content.length}/600
                </span>
              </div>
              <textarea
                id="pub-text"
                className="wbds-textarea"
                rows={5}
                required
                minLength={8}
                maxLength={600}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="¿Qué se está cocinando? Suéltalo sin quemar nombres ni DNIs..."
              />
            </div>

            {doxxMatches.length > 0 && (
              <div
                className="wbds-card"
                style={{
                  padding: 12,
                  borderColor: 'rgba(226, 68, 76, 0.6)',
                  background: 'rgba(125, 17, 25, 0.24)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.84rem' }}>
                  <AlertTriangle size={16} color="#f9d988" />
                  <span>Detectado: {doxxMatches.map((m) => m.label).join(', ')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setContent((prev) => maskSensitiveText(prev))}
                  className="wbds-btn wbds-btn-caliz wbds-btn-sm"
                >
                  <ShieldCheck size={14} />
                  <span>Enmascarar datos en texto</span>
                </button>
              </div>
            )}

            {errorMsg && <div className="wbds-pill wbds-pill-warn">{errorMsg}</div>}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setShowAmpay((v) => !v)}
                className={`wbds-btn wbds-btn-sm ${showAmpay ? 'wbds-btn-caliz' : ''}`}
              >
                <Camera size={15} />
                <span>{showAmpay ? 'Ocultar pixelador' : 'Adjuntar captura (Modo Ampay)'}</span>
              </button>

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={onClose} className="wbds-btn wbds-btn-sm">
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} className="wbds-btn wbds-btn-primary">
                  {submitting ? 'Publicando...' : 'Publicar chisme'}
                </button>
              </div>
            </div>
          </div>

          {showAmpay && (
            <div className="wbds-card" style={{ padding: 14, background: 'var(--ink)' }}>
              <AmpayCanvas onImageChange={setAmpayDataUrl} />
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
