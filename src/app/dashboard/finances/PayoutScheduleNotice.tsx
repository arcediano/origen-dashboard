'use client';

/**
 * @component PayoutScheduleNotice
 * @description Aviso de una línea con el calendario de pagos: Origen transfiere a la cuenta del productor cada venta N días
 * NATURALES (fines de semana incluidos) después de que el pedido figure como entregado (N sale de la política vigente que edita
 * el admin, nunca un número escrito a mano). Va visible sobre los próximos cobros; el detalle (plazos de disputa, cobro retenido
 * y el calendario de Stripe hasta el banco) está en «Cómo y cuándo cobras cada venta», plegado justo debajo.
 */

import { Info } from 'lucide-react';

export function PayoutScheduleNotice({ days }: { days: number }) {
  const unit = days === 1 ? 'día natural' : 'días naturales';
  return (
    <p className="flex items-start gap-2 text-sm text-text-subtle" data-testid="payout-schedule-notice">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
      <span>
        <strong className="text-origen-bosque">
          Cobras {days} {unit} después de la entrega del pedido.
        </strong>{' '}
        Los días se cuentan seguidos, fines de semana incluidos. Más detalle abajo, en «Cómo y cuándo cobras cada venta».
      </span>
    </p>
  );
}
