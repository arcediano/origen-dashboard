'use client';

/**
 * @component PayoutScheduleNotice
 * @description Aviso fijo y visible del calendario de pagos: Origen transfiere a la cuenta del productor cada venta
 * N días después de que el pedido figure como entregado (N sale de la política vigente que edita el admin, nunca un
 * número escrito a mano). Va en la vista principal de Cobros, no plegado, para que el productor no tenga dudas de cuándo cobra.
 */

import { Alert, AlertDescription } from '@arcediano/ux-library';

export function PayoutScheduleNotice({ days }: { days: number }) {
  return (
    <Alert variant="info" data-testid="payout-schedule-notice">
      <AlertDescription>
        <p className="text-sm sm:text-base">
          <span>
            <strong>
              Cobras {days} {days === 1 ? 'día' : 'días'} después de la entrega del pedido.
            </strong>{' '}
            Origen transfiere el importe a tu cuenta de Stripe cuando han pasado {days} {days === 1 ? 'día' : 'días'} desde
            que el pedido figura como entregado, sea cual sea el producto. Desde Stripe, el dinero llega a tu banco según tu
            propio calendario de pagos (puede añadir uno o varios días hábiles).
          </span>
        </p>
      </AlertDescription>
    </Alert>
  );
}
