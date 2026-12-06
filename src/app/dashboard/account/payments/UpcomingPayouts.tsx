'use client';

/**
 * @component UpcomingPayouts
 * @description «Próximos cobros»: los pagos que Origen todavía tiene que transferirte, ordenados por fecha. Móvil: tarjetas
 * como las de Pedidos (`PayoutCard`); escritorio: `Table`. Una fila por pedido con el importe, cuándo se paga y, si hay
 * una incidencia abierta, por qué está retenido. Lo ya cobrado vive en la pestaña Historial: aquí solo lo pendiente.
 */

import { useRouter } from 'next/navigation';
import { format, formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { CalendarClock, Snowflake } from 'lucide-react';
import { Badge, Card, EmptyState, Table, type Column } from '@arcediano/ux-library';
import type { SellerPayoutItem } from '@/lib/api/orders';
import { PayoutCard } from './PayoutCard';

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
  const firstFree = payouts.findIndex((p) => !p.payoutFreeze?.frozen);
  const open = (p: SellerPayoutItem) => router.push(`/dashboard/orders/${p.orderId}`);

  const badgeFor = (p: SellerPayoutItem, index: number) =>
    p.payoutFreeze?.frozen ? (
      <Badge variant="warning" size="xs" icon={<Snowflake className="h-3 w-3" />}>Congelado</Badge>
    ) : index === firstFree ? (
      <Badge variant="success" size="xs">Próximo</Badge>
    ) : (
      <Badge variant="neutral" size="xs">Programado</Badge>
    );

  const dateLine = (p: SellerPayoutItem) =>
    p.payoutFreeze?.frozen
      ? `Retenido · ${p.payoutFreeze.reasonLabel ?? 'incidencia abierta'}`
      : `Se paga el ${format(new Date(p.transferScheduledAt), 'd MMM yyyy', { locale: es })}`;

  const columns: Column<SellerPayoutItem>[] = [
    {
      key: 'order',
      header: 'Pedido',
      accessor: (p) => <span className="text-sm font-medium text-origen-bosque">{p.orderNumber}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      accessor: (p) => badgeFor(p, payouts.indexOf(p)),
    },
    {
      key: 'date',
      header: 'Fecha de pago',
      accessor: (p) => (
        <div>
          <p className="text-sm text-text-subtle">{dateLine(p)}</p>
          {!p.payoutFreeze?.frozen && (
            <p className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(p.transferScheduledAt), { addSuffix: true, locale: es })}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Importe',
      className: 'text-right',
      accessor: (p) => <span className="text-sm font-bold tabular-nums text-origen-bosque">{euros(p.netAmount)}</span>,
    },
  ];

  return (
    <div className="space-y-3" data-testid="upcoming-payouts">
      {/* Móvil: tarjetas, como Pedidos */}
      <div className="block space-y-3 lg:hidden">
        {payouts.map((p, index) => (
          <PayoutCard
            key={p.orderId}
            icon={
              p.payoutFreeze?.frozen ? (
                <Snowflake className="h-5 w-5 text-feedback-warning-text" aria-hidden="true" />
              ) : (
                <CalendarClock className="h-5 w-5 text-origen-pino" aria-hidden="true" />
              )
            }
            title={p.orderNumber}
            ariaLabel={`Pedido ${p.orderNumber}`}
            badge={badgeFor(p, index)}
            subtitle={dateLine(p)}
            meta={
              !p.payoutFreeze?.frozen
                ? formatDistanceToNow(new Date(p.transferScheduledAt), { addSuffix: true, locale: es })
                : undefined
            }
            amount={euros(p.netAmount)}
            onPress={() => open(p)}
          />
        ))}
      </div>

      {/* Escritorio: tabla */}
      <div className="hidden lg:block">
        <Table data={payouts} columns={columns} keyExtractor={(p) => p.orderId} onRowClick={open} />
      </div>

      {hidden > 0 && (
        <p className="text-center text-xs text-muted-foreground">
          y {hidden} {hidden === 1 ? 'cobro más' : 'cobros más'} programado{hidden === 1 ? '' : 's'} ·{' '}
          <button type="button" onClick={onSeeHistory} className="font-semibold text-hoja-tinta underline underline-offset-2">
            ver todo el historial
          </button>
        </p>
      )}
    </div>
  );
}
