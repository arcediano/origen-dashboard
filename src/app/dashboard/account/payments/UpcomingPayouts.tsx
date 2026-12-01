'use client';

/**
 * @component UpcomingPayouts
 * @description «Próximos cobros»: los pagos que Origen todavía tiene que transferirte, ordenados por fecha. Una fila por
 * pedido con el importe, cuándo se paga y, si hay una incidencia abierta, por qué está retenido. Lo ya cobrado vive en
 * la pestaña Historial: aquí solo lo pendiente.
 */

import { useRouter } from 'next/navigation';
import { format, formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { CalendarClock, ChevronRight, Snowflake } from 'lucide-react';
import { Badge, Card, EmptyState } from '@arcediano/ux-library';
import type { SellerPayoutItem } from '@/lib/api/orders';

const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

interface UpcomingPayoutsProps {
  payouts: SellerPayoutItem[];
  total: number;
  onSeeHistory: () => void;
}

export function UpcomingPayouts({ payouts, total, onSeeHistory }: UpcomingPayoutsProps) {
  const router = useRouter();

  if (payouts.length === 0) {
    return (
      <Card variant="section" padding="md" data-testid="upcoming-payouts">
        <EmptyState
          size="sm"
          icon={<CalendarClock className="h-6 w-6" />}
          title="No tienes cobros pendientes"
          description="Cuando un pedido figure como entregado, su cobro quedará programado y aparecerá aquí con su fecha de pago."
        />
      </Card>
    );
  }

  const hidden = total - payouts.length;

  return (
    <Card variant="section" padding="none" data-testid="upcoming-payouts">
      <ul className="divide-y divide-border-subtle">
        {payouts.map((p, index) => {
          const frozen = !!p.payoutFreeze?.frozen;
          return (
            <li key={p.orderId}>
              <button
                type="button"
                onClick={() => router.push(`/dashboard/orders/${p.orderId}`)}
                className="flex w-full min-h-14 items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-origen-pastel/40 sm:px-5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-origen-bosque">Pedido {p.orderNumber}</p>
                  {frozen ? (
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-feedback-warning-text">
                      <Snowflake className="h-3 w-3 shrink-0" aria-hidden="true" />
                      Retenido · {p.payoutFreeze?.reasonLabel ?? 'incidencia abierta'}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Se paga el {format(new Date(p.transferScheduledAt), 'd MMM yyyy', { locale: es })}
                      {' · '}
                      {formatDistanceToNow(new Date(p.transferScheduledAt), { addSuffix: true, locale: es })}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-base font-bold tabular-nums text-origen-bosque">{euros(p.netAmount)}</span>
                  {index === 0 && !frozen ? (
                    <Badge variant="success" size="xs">Próximo</Badge>
                  ) : frozen ? (
                    <Badge variant="warning" size="xs">Congelado</Badge>
                  ) : null}
                </div>
                <ChevronRight className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <p className="border-t border-border-subtle px-4 py-3 text-center text-xs text-muted-foreground sm:px-5">
          y {hidden} {hidden === 1 ? 'cobro más' : 'cobros más'} programado{hidden === 1 ? '' : 's'} ·{' '}
          <button type="button" onClick={onSeeHistory} className="font-semibold text-hoja-tinta underline underline-offset-2">
            ver todo el historial
          </button>
        </p>
      )}
    </Card>
  );
}
