/**
 * @component ProductRejectionNotice
 * @description Motivo con el que un administrador rechazó el producto, completo y a la vista en su ficha y en la
 * edición (antes solo salía en una notificación, recortado). Desaparece al reenviarlo a revisión.
 */
'use client';

import { Alert, AlertTitle, AlertDescription } from '@arcediano/ux-library';

export interface ProductRejectionNoticeProps {
  reason?: string | null;
  rejectedAt?: string | Date | null;
  className?: string;
}

export function ProductRejectionNotice({ reason, rejectedAt, className }: ProductRejectionNoticeProps) {
  const text = reason?.trim();
  if (!text) return null;
  const date = rejectedAt ? new Date(rejectedAt) : null;
  const when =
    date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })
      : null;
  return (
    <Alert variant="error" className={className} data-testid="product-rejection-notice">
      <AlertTitle>Origen ha rechazado este producto{when ? ` · ${when}` : ''}</AlertTitle>
      <AlertDescription>
        <p className="whitespace-pre-line">{text}</p>
        <p className="mt-2">Corrige lo indicado y vuelve a enviarlo a revisión.</p>
      </AlertDescription>
    </Alert>
  );
}
