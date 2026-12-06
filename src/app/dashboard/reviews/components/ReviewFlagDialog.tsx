/**
 * @component ReviewFlagDialog
 * @description Diálogo de dos pasos para reportar una reseña (móvil y escritorio).
 *
 *   Paso 1 · "Qué sucede": el productor elige el motivo y describe qué ocurre.
 *            El detalle es obligatorio cuando el motivo es "Otro".
 *   Paso 2 · "Confirmar": resumen de la reseña, el motivo y el detalle, con
 *            aviso de que el reporte no se puede deshacer. Solo aquí se envía.
 *
 * El envío real lo hace el padre (`onConfirm`); devuelve `true` si salió bien,
 * y entonces el diálogo se cierra. Si falla, se queda abierto en el paso 2 para
 * poder reintentar sin perder lo escrito.
 */

'use client';

import React from 'react';
import { Flag, AlertTriangle } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  RadioGroup,
  RadioGroupItem,
  StarRating,
  Textarea,
} from '@arcediano/ux-library';
import { DialogHeaderWithClose } from '@/components/shared/DialogHeaderWithClose';
import { cn } from '@/lib/utils';
import type { Review } from '@/types/review';

// ─── TIPOS Y CONSTANTES ────────────────────────────────────────────────────────

export type ReviewFlagReason = 'inappropriate' | 'spam' | 'fake' | 'offensive' | 'other';

export const FLAG_REASONS: ReadonlyArray<{
  value: ReviewFlagReason;
  label: string;
  description: string;
}> = [
  { value: 'inappropriate', label: 'Contenido inapropiado', description: 'No tiene relación con el producto o no es apto.' },
  { value: 'offensive',     label: 'Lenguaje ofensivo',     description: 'Insultos, amenazas o faltas de respeto.' },
  { value: 'fake',          label: 'Reseña falsa',          description: 'No parece de un cliente real o no compró el producto.' },
  { value: 'spam',          label: 'Spam',                  description: 'Publicidad, enlaces o contenido repetido.' },
  { value: 'other',         label: 'Otro motivo',           description: 'Cuéntanos qué ocurre con esta reseña.' },
];

const DETAILS_MAX = 500;
const DETAILS_MIN_OTHER = 10;

export interface ReviewFlagDialogProps {
  /** Reseña que se va a reportar; `null` mantiene el diálogo cerrado. */
  review: Review | null;
  onClose: () => void;
  /** Envía el reporte. Devuelve `true` si se registró correctamente. */
  onConfirm: (reviewId: string, reason: ReviewFlagReason, description?: string) => Promise<boolean>;
}

// ─── COMPONENTE ────────────────────────────────────────────────────────────────

export function ReviewFlagDialog({ review, onClose, onConfirm }: ReviewFlagDialogProps) {
  const [step, setStep]               = React.useState<'reason' | 'confirm'>('reason');
  const [reason, setReason]           = React.useState<ReviewFlagReason | ''>('');
  const [details, setDetails]         = React.useState('');
  const [isSubmitting, setSubmitting] = React.useState(false);

  // Reinicia el formulario cada vez que se abre con otra reseña.
  const reviewId = review?.id;
  React.useEffect(() => {
    setStep('reason');
    setReason('');
    setDetails('');
    setSubmitting(false);
  }, [reviewId]);

  const trimmed        = details.trim();
  const needsDetails   = reason === 'other';
  const detailsInvalid = needsDetails && trimmed.length < DETAILS_MIN_OTHER;
  const canContinue    = reason !== '' && !detailsInvalid;
  const reasonMeta     = FLAG_REASONS.find((r) => r.value === reason);

  const handleOpenChange = (open: boolean) => {
    if (!open && !isSubmitting) onClose();
  };

  const handleConfirm = async () => {
    if (!review || reason === '' || isSubmitting) return;
    setSubmitting(true);
    const ok = await onConfirm(review.id, reason, trimmed || undefined);
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Dialog open={review !== null} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={false} className="max-w-lg">
        {review && step === 'reason' && (
          <>
            <DialogHeaderWithClose onClose={onClose}>
              <DialogTitle>Reportar reseña</DialogTitle>
              <DialogDescription>
                ¿Qué sucede con la reseña de {review.authorName}? El equipo de Origen la revisará.
              </DialogDescription>
            </DialogHeaderWithClose>

            <div className="px-6 py-4 space-y-4">
              <RadioGroup
                value={reason}
                onValueChange={(v) => setReason(v as ReviewFlagReason)}
                aria-label="Motivo del reporte"
                className="space-y-2"
              >
                {FLAG_REASONS.map((r) => (
                  <RadioGroupItem
                    key={r.value}
                    id={`flag-reason-${r.value}`}
                    value={r.value}
                    label={r.label}
                    description={r.description}
                  />
                ))}
              </RadioGroup>

              <div>
                <label htmlFor="flag-details" className="block text-sm font-medium text-origen-bosque mb-1.5">
                  Cuéntanos qué sucede{' '}
                  <span className="font-normal text-text-subtle">
                    {needsDetails ? '(obligatorio)' : '(opcional)'}
                  </span>
                </label>
                <Textarea
                  id="flag-details"
                  value={details}
                  onChange={(e) => setDetails(e.target.value.slice(0, DETAILS_MAX))}
                  placeholder="Explica por qué esta reseña incumple las normas…"
                  rows={3}
                  maxLength={DETAILS_MAX}
                  aria-invalid={needsDetails && details.length > 0 && detailsInvalid}
                />
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-text-subtle">
                    {needsDetails && detailsInvalid
                      ? `Escribe al menos ${DETAILS_MIN_OTHER} caracteres.`
                      : ' '}
                  </span>
                  <span
                    className={cn(
                      'text-[11px]',
                      details.length >= DETAILS_MAX * 0.9 ? 'text-amber-500' : 'text-text-subtle',
                    )}
                  >
                    {details.length}/{DETAILS_MAX}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 px-6 pb-6 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={onClose}>Cancelar</Button>
              <Button onClick={() => setStep('confirm')} disabled={!canContinue}>
                Continuar
              </Button>
            </div>
          </>
        )}

        {review && step === 'confirm' && (
          <>
            <DialogHeaderWithClose onClose={onClose} disabled={isSubmitting}>
              <DialogTitle>¿Confirmas el reporte?</DialogTitle>
              <DialogDescription>Revisa los datos antes de enviarlo.</DialogDescription>
            </DialogHeaderWithClose>

            <div className="px-6 py-4 space-y-4">
              {/* Reseña afectada */}
              <div className="rounded-xl border border-border-subtle bg-surface-alt p-3.5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-sm font-semibold text-origen-bosque truncate">{review.authorName}</span>
                  <StarRating value={review.rating} readOnly size="xs" />
                </div>
                {review.title && (
                  <p className="text-xs font-medium text-origen-bosque leading-snug">{review.title}</p>
                )}
                <p className="mt-0.5 text-xs text-text-subtle leading-relaxed line-clamp-3">{review.content}</p>
              </div>

              {/* Lo que vas a reportar */}
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-text-subtle">Motivo</dt>
                  <dd className="font-medium text-origen-bosque">{reasonMeta?.label}</dd>
                </div>
                {trimmed && (
                  <div>
                    <dt className="text-[11px] uppercase tracking-wide text-text-subtle">Lo que sucede</dt>
                    <dd className="text-text-subtle whitespace-pre-line break-words">{trimmed}</dd>
                  </div>
                )}
              </dl>

              <div className="flex gap-2.5 rounded-xl bg-amber-50 p-3 text-xs text-amber-900" role="note">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <p>
                  La reseña quedará marcada como <strong>Reportada</strong> hasta que el equipo de Origen la revise.
                  No podrás deshacer el reporte.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 px-6 pb-6 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => setStep('reason')} disabled={isSubmitting}>
                Volver
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirm}
                disabled={isSubmitting}
                loading={isSubmitting}
                leftIcon={<Flag className="w-4 h-4" />}
              >
                Confirmar reporte
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
