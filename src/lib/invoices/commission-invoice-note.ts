/**
 * Texto que explica al productor por qué aún no tiene factura de comisión.
 *
 * La factura mensual la emite Origen el día 2 del mes siguiente y recoge las comisiones de los pagos que
 * ya se le han transferido en el mes. Un pago sale N días después de la entrega, así que un productor con
 * ventas recientes puede no tener todavía ninguna comisión facturable.
 */

export interface PendingPayoutRef {
  /** Fecha prevista del pago (ISO). */
  transferScheduledAt: string;
  /** Cobro retenido (disputa, devolución, contracargo): no sale hasta resolverse. */
  frozen?: boolean;
}

const dayMonth = (d: Date) =>
  d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'Europe/Madrid' });

/** Día 2 del mes siguiente al de `from` (en UTC, como el cron del backend). */
export function invoiceDateFor(from: Date): Date {
  return new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 2));
}

export function commissionInvoiceNote(
  pending: PendingPayoutRef[],
  now: Date = new Date(),
): string {
  const usable = pending
    .filter((p) => !p.frozen)
    .map((p) => new Date(p.transferScheduledAt))
    .filter((d) => !Number.isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  if (usable.length === 0) {
    return 'Origen emite la factura de comisión el día 2 del mes siguiente, con las comisiones de los pagos que ya te ha transferido. Todavía no tienes ningún pago transferido, por eso no hay factura.';
  }
  const first = usable[0];
  // Si el pago ya está vencido, se transferirá hoy o mañana: cuenta como el mes en curso.
  const when = first.getTime() < now.getTime() ? now : first;
  return `Origen emite la factura de comisión el día 2 del mes siguiente, con las comisiones de los pagos ya transferidos. Tu primer pago pendiente se libera el ${dayMonth(first)}, así que su comisión se incluirá en la factura del ${dayMonth(invoiceDateFor(when))}.`;
}
