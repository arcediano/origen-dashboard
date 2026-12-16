/**
 * @component FinanceCharts
 * @description Segundo y tercer nivel del resumen. `EarningsTrend`: cobros por mes (área suave, sin decoración), con 6 o 12
 * meses. `MoneyBreakdown`: barra apilada que reparte el dinero por estado (cobrado, programado, retenido) con las cifras
 * al lado, para entender dónde está cada euro sin interpretar un gráfico.
 */

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { format, parse } from 'date-fns';
import { es } from 'date-fns/locale';
import { ToggleGroup, ToggleGroupItem, Tooltip } from '@arcediano/ux-library';
import { CHART_COLORS, TrendChart } from '@/components/charts';
import { cn } from '@/lib/utils';
import { formatEuros, monthlyCollected, type MoneySplit } from './finance-metrics';
import type { SellerPayoutHistoryItem } from '@/lib/api/orders';

const monthLabel = (iso: string) => {
  try {
    return format(parse(iso, 'yyyy-MM', new Date()), 'MMM yy', { locale: es });
  } catch {
    return iso;
  }
};

const CARD = 'rounded-2xl border border-border bg-surface-alt p-4 shadow-subtle sm:p-5';

export function EarningsTrend({
  history,
  status,
  onRetry,
}: {
  history: SellerPayoutHistoryItem[];
  status: 'loading' | 'ready' | 'error';
  onRetry: () => void;
}) {
  const [months, setMonths] = useState<6 | 12>(6);
  const data = useMemo(() => monthlyCollected(history, months), [history, months]);
  const hasData = data.some((p) => p.cobrado > 0);

  return (
    <section className={CARD} data-testid="earnings-trend" aria-labelledby="earnings-trend-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="earnings-trend-title" className="flex items-center gap-1.5 text-base font-bold text-origen-bosque sm:text-lg">
            Evolución de tus cobros
            <Tooltip
              content="Cobros recibidos mes a mes"
              detailed="Suma, por mes, el dinero que ya te hemos transferido (tu parte tras la comisión). Los cobros pendientes no aparecen hasta que se transfieren."
              size="sm"
            />
          </h2>
          <p className="text-xs text-text-subtle sm:text-sm">Dinero transferido a tu cuenta cada mes</p>
        </div>
        <ToggleGroup
          type="single"
          value={String(months)}
          onValueChange={(v) => {
            const next = Array.isArray(v) ? v[0] : v;
            if (next === '6' || next === '12') setMonths(Number(next) as 6 | 12);
          }}
          aria-label="Periodo del gráfico"
        >
          <ToggleGroupItem className="min-h-11 sm:min-h-0" value="6">6 meses</ToggleGroupItem>
          <ToggleGroupItem className="min-h-11 sm:min-h-0" value="12">12 meses</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="mt-3">
        <TrendChart
          data={hasData ? data : []}
          xKey="month"
          formatX={monthLabel}
          series={[{ key: 'cobrado', label: 'Cobrado', color: CHART_COLORS.hoja, format: formatEuros }]}
          ariaLabel={`Cobros por mes de los últimos ${months} meses`}
          height={200}
          loading={status === 'loading'}
          error={status === 'error' ? 'No se pudo cargar la evolución de tus cobros.' : null}
          emptyMessage="Cuando recibas tus primeros cobros, aquí verás cómo evolucionan."
        />
        {status === 'error' && (
          <button type="button" onClick={onRetry} className="mt-2 text-sm font-semibold text-origen-bosque underline underline-offset-2">
            Reintentar
          </button>
        )}
      </div>
    </section>
  );
}

const SEGMENTS: { key: keyof MoneySplit; label: string; hint: string; bar: string }[] = [
  { key: 'collected', label: 'Cobrado', hint: 'Ya está en tu cuenta', bar: 'bg-origen-hoja' },
  { key: 'scheduled', label: 'Programado', hint: 'Se transferirá en su fecha', bar: 'bg-origen-pradera' },
  { key: 'held', label: 'Retenido', hint: 'Detenido por una incidencia', bar: 'bg-feedback-warning-border' },
];

export function MoneyBreakdown({ split, status }: { split: MoneySplit; status: 'loading' | 'ready' | 'error' }) {
  const total = split.collected + split.scheduled + split.held;
  return (
    <section className={cn(CARD, 'flex flex-col')} data-testid="money-breakdown" aria-labelledby="money-breakdown-title">
      <h2 id="money-breakdown-title" className="flex items-center gap-1.5 text-base font-bold text-origen-bosque sm:text-lg">
        Dónde está tu dinero
        <Tooltip
          content="Tu parte de las ventas, por estado"
          detailed="Cobrado: ya en tu cuenta. Programado: se transferirá en su fecha. Retenido: detenido por una incidencia abierta hasta que se resuelva."
          size="sm"
        />
      </h2>
      <p className="text-xs text-text-subtle sm:text-sm">Lo que te corresponde de tus ventas, por estado</p>

      {status !== 'ready' || total <= 0 ? (
        <p className="mt-4 rounded-xl bg-origen-pastel/40 px-4 py-6 text-center text-sm text-text-subtle">
          {status === 'loading' ? 'Cargando…' : status === 'error' ? 'No se pudo cargar el reparto.' : 'Aún no hay cobros que repartir.'}
        </p>
      ) : (
        <>
          <div
            role="img"
            aria-label={SEGMENTS.map((s) => `${s.label}: ${formatEuros(split[s.key])}`).join('. ')}
            className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-origen-pastel"
          >
            {SEGMENTS.map((s) =>
              split[s.key] > 0 ? (
                <span
                  key={s.key}
                  className={cn(s.bar, 'h-full transition-[width] duration-500 motion-reduce:transition-none')}
                  style={{ width: `${(split[s.key] / total) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <ul className="mt-4 space-y-2.5">
            {SEGMENTS.map((s) => (
              <li key={s.key} className="flex items-center gap-3">
                <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', s.bar)} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-origen-bosque">{s.label}</span>
                  <span className="block text-xs text-text-subtle">{s.hint}</span>
                </span>
                <span className="text-sm font-bold tabular-nums text-origen-bosque">{formatEuros(split[s.key])}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-4 border-t border-border-subtle pt-3 text-xs leading-relaxed text-text-subtle">
        Cobras el importe de la venta menos la comisión de Origen. El detalle está en{' '}
        <Link href="/dashboard/finanzas/facturacion" className="font-semibold text-origen-bosque underline underline-offset-2">
          Facturación
        </Link>
        .
      </p>
    </section>
  );
}
