'use client';

/**
 * @component PayoutScheduleNotice
 * @description Aviso fijo y visible del calendario de pagos: Origen transfiere a la cuenta del productor cada venta
 * N días NATURALES (fines de semana incluidos; el cobro programado se ejecuta cada hora, todos los días) después de que el pedido figure como entregado (N sale de la política vigente que edita el admin, nunca un
 * número escrito a mano). Va en la vista principal de Cobros, no plegado, para que el productor no tenga dudas de cuándo cobra.
 */

import { Alert, AlertDescription } from '@arcediano/ux-library';

export function PayoutScheduleNotice({ days }: { days: number }) {
  const unit = days === 1 ? 'día natural' : 'días naturales';
  return (
    <Alert variant="info" data-testid="payout-schedule-notice">
      <AlertDescription>
        <p className="text-sm sm:text-base">
          <strong>
            Cobras {days} {unit} después de la entrega del pedido.
          </strong>{' '}
          Origen transfiere el importe a tu cuenta de Stripe cuando han pasado {days} {unit} desde que el pedido figura
          como entregado, sea cual sea el producto. Los días se cuentan seguidos: los fines de semana y los festivos
          cuentan. Después, Stripe lo ingresa en tu banco según su propio calendario de pagos, que sí puede añadir uno o
          varios días hábiles.
        </p>
      </AlertDescription>
    </Alert>
  );
}
