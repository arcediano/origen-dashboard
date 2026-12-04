/**
 * @component FinanceKpis
 * @description Primer nivel del resumen: tres cifras que responden «cuánto he vendido», «cuánto he cobrado» y «cuánto me
 * falta por cobrar», y una franja con lo que conviene vigilar (retenido y deuda). Cards blancas con icono pastel (guía 1.3).
 */

import type { ReactNode } from 'react';
import { Banknote, CalendarClock, Snowflake, TrendingUp, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatEuros } from './finance-metrics';

interface KpiProps {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string;
  emphasis?: boolean;
  testId: string;
}

function Kpi({ icon, label, value, hint, emphasis, testId }: KpiProps) {
  return (
    <div
      data-testid={testId}
      className={cn(
        'flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-surface-alt p-4 shadow-subtle sm:p-5',
        emphasis && 'border-l-4 border-l-origen-hoja',
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-origen-pastel">{icon}</span>
        <p className="text-sm font-semibold text-text-subtle">{label}</p>
      </div>
      <p className="mt-3 truncate text-3xl font-extrabold tabular-nums text-origen-bosque sm:text-[2rem]">{value}</p>
      {hint && <p className="mt-1 text-xs leading-snug text-text-subtle sm:text-sm">{hint}</p>}
    </div>
  );
}

export interface FinanceKpisProps {
  /** Ventas de pedidos entregados (importe pagado por los compradores), o null si no se pudo cargar. */
  deliveredSales: number | null;
  deliveredOrders: number | null;
  /** Neto ya transferido, o null si el historial no está listo. */
  collected: number | null;
  collectedThisMonth: number | null;
  collectedLastMonth: number | null;
  truncated: boolean;
  pending: number;
  pendingTruncated: boolean;
  pendingHint: string;
  held: number;
  debt: number;
  hasDebt: boolean;
}

const money = (n: number | null, plus = false) => (n === null ? '—' : `${formatEuros(n)}${plus ? '+' : ''}`);

export function FinanceKpis(p: FinanceKpisProps) {
  const monthHint =
    p.collectedThisMonth !== null && p.collectedLastMonth !== null
      ? `Este mes ${formatEuros(p.collectedThisMonth)} · mes anterior ${formatEuros(p.collectedLastMonth)}`
      : 'Dinero ya transferido a tu cuenta';
  return (
    <div className="space-y-3 sm:space-y-4" data-testid="finance-summary">
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <Kpi
          testId="kpi-sales"
          icon={<TrendingUp className="h-[18px] w-[18px] text-hoja-tinta" aria-hidden="true" />}
          label="Ventas totales"
          value={money(p.deliveredSales)}
          hint={
            p.deliveredOrders !== null
              ? `${p.deliveredOrders} pedido${p.deliveredOrders === 1 ? '' : 's'} entregado${p.deliveredOrders === 1 ? '' : 's'}, antes de comisiones`
              : 'Pedidos entregados, antes de comisiones'
          }
        />
        <Kpi
          testId="kpi-collected"
          icon={<Banknote className="h-[18px] w-[18px] text-hoja-tinta" aria-hidden="true" />}
          label="Ya cobrado"
          value={money(p.collected, p.truncated)}
          hint={monthHint}
        />
        <Kpi
          testId="kpi-pending"
          emphasis
          icon={<Wallet className="h-[18px] w-[18px] text-hoja-tinta" aria-hidden="true" />}
          label="Pendiente de cobrar"
          value={money(p.pending, p.pendingTruncated)}
          hint={p.pendingHint}
        />
      </div>

      <dl className="grid gap-3 rounded-2xl border border-border bg-surface-alt p-3 shadow-subtle sm:grid-cols-2 sm:p-4">
        <div className="rounded-xl bg-origen-pastel/40 px-4 py-3">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-text-subtle">
            <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
            Retenido por incidencias
          </dt>
          <dd className="mt-0.5 text-lg font-bold tabular-nums text-origen-bosque">{formatEuros(p.held)}</dd>
        </div>
        <div className={cn('rounded-xl px-4 py-3', p.hasDebt ? 'bg-feedback-danger-subtle' : 'bg-origen-pastel/40')}>
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-text-subtle">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            Deuda con Origen
          </dt>
          <dd className={cn('mt-0.5 text-lg font-bold tabular-nums', p.hasDebt ? 'text-feedback-danger-text' : 'text-origen-bosque')}>
            {formatEuros(p.debt)}
            <span className="ml-2 text-xs font-medium text-text-subtle">{p.hasDebt ? 'Se cobra de tu cuenta de Stripe' : 'Estás al día'}</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
