import React, { useState } from 'react';
import { X } from 'lucide-react';
import { reportThread } from '../../api/endpoints';
import { ApiError } from '../../api/client';
import type { ReportReason } from '../../api/types';

const REPORT_REASONS: Array<{ value: ReportReason; label: string; hint: string }> = [
  {
    value: 'DOXXING',
    label: 'Doxxing / Datos personales',
    hint: 'DNI, celular, dirección, placa o rostro sin pixelar',
  },
  {
    value: 'HARASSMENT',
    label: 'Acoso / Difamación',
    hint: 'Ataque directo o persecución contra una persona',
  },
  {
    value: 'SPAM',
    label: 'Spam / Flood',
    hint: 'Enlaces basura o mensajes repetitivos',
  },
];

interface ReportModalProps {
  threadId: string | null;
  onClose: () => void;
  onReported?: (message: string, quarantined: boolean) => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  threadId,
  onClose,
  onReported,
}) => {
  const [reason, setReason] = useState<ReportReason>('DOXXING');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!threadId) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await reportThread(threadId, {
        reason,
        note: note.trim() || undefined,
      });
      const msg = res.quarantined
        ? `Publicación enviada a Cuarentena y Tribunal (${res.reportCount}/3 reportes).`
        : `Reporte registrado (${res.reportCount}/3 para cuarentena).`;
      setNote('');
      onReported?.(msg, res.quarantined);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo enviar el reporte.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wbds-modal-backdrop" role="dialog" aria-modal="true" aria-label="Reportar hilo">
      <form
        className="wbds-modal"
        onSubmit={(e) => void handleSubmit(e)}
        style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="wbds-h3" style={{ margin: 0 }}>
            Reportar publicación
          </h2>
          <button type="button" onClick={onClose} className="wbds-btn wbds-btn-sm" aria-label="Cerrar">
            <X size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {REPORT_REASONS.map((item) => (
            <label
              key={item.value}
              style={{
                display: 'flex',
                gap: 10,
                padding: 11,
                borderRadius: 10,
                background: 'var(--ink)',
                border: `1px solid ${reason === item.value ? 'var(--panca-ember)' : 'var(--line)'}`,
                cursor: 'pointer',
              }}
            >
              <input
                type="radio"
                name="wbds-report-reason"
                checked={reason === item.value}
                onChange={() => setReason(item.value)}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{item.label}</div>
                <div className="wbds-muted" style={{ fontSize: '0.78rem' }}>
                  {item.hint}
                </div>
              </div>
            </label>
          ))}
        </div>

        <div>
          <label className="wbds-label" htmlFor="wbds-report-note">
            Detalle adicional (opcional)
          </label>
          <textarea
            id="wbds-report-note"
            className="wbds-textarea"
            rows={2}
            maxLength={240}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Indica brevemente qué dato expone..."
          />
        </div>

        {error && <div className="wbds-pill wbds-pill-warn">{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} className="wbds-btn wbds-btn-sm">
            Cancelar
          </button>
          <button type="submit" disabled={submitting} className="wbds-btn wbds-btn-danger wbds-btn-sm">
            {submitting ? 'Enviando...' : 'Enviar reporte'}
          </button>
        </div>
      </form>
    </div>
  );
};
