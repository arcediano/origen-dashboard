/**
 * @component ChartTooltip
 * @description Tooltip de Recharts con el estilo de Origen: título del punto y una fila por serie visible.
 */

import type { ChartSeries } from './TrendChart';

interface Payload {
  dataKey?: string | number;
  value?: number | string;
}

export function ChartTooltip({
  active,
  payload,
  label,
  series,
  formatLabel,
}: {
  active?: boolean;
  payload?: Payload[];
  label?: string | number;
  series: ChartSeries[];
  formatLabel?: (label: string) => string;
}) {
  if (!active || !payload?.length) return null;
  const text = label === undefined ? '' : formatLabel ? formatLabel(String(label)) : String(label);
  return (
    <div className="rounded-xl border border-border-subtle bg-surface-alt px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 font-semibold text-origen-bosque">{text}</p>
      <ul className="space-y-0.5">
        {payload.map((p) => {
          const s = series.find((x) => x.key === p.dataKey);
          if (!s) return null;
          const value = typeof p.value === 'number' ? (s.format ? s.format(p.value) : String(p.value)) : '—';
          return (
            <li key={s.key} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-text-subtle">
                <span className="h-2 w-2 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                {s.label}
              </span>
              <span className="font-semibold tabular-nums text-origen-bosque">{value}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
