/**
 * @component TrendChart
 * @description Área/línea curva con degradado sutil, tooltip propio, series que se pueden ocultar y animación de entrada
 * que respeta «reducir movimiento». Se pinta solo en cliente (evita hidratación con tamaños distintos).
 * Incluye una tabla accesible oculta visualmente con los mismos datos.
 */

'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_ANIMATION_MS, CHART_COLORS } from './chart-theme';
import { ChartContainer } from './ChartContainer';
import { ChartLegend } from './ChartLegend';
import { ChartTooltip } from './ChartTooltip';

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
  format?: (value: number) => string;
}

export interface TrendChartProps<T extends Record<string, string | number>> {
  data: T[];
  xKey: keyof T & string;
  series: ChartSeries[];
  formatX?: (value: string) => string;
  ariaLabel: string;
  height?: number;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
}

export function TrendChart<T extends Record<string, string | number>>({ data, xKey, series, formatX, ariaLabel, height = 240, loading, error, emptyMessage }: TrendChartProps<T>) {
  const uid = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => setMounted(true), []);

  const visible = useMemo(() => series.filter((s) => !hidden.has(s.key)), [series, hidden]);
  const toggle = (key: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else if (visible.length > 1) next.add(key); // siempre queda una serie a la vista
      return next;
    });

  const fmtX = (v: string) => (formatX ? formatX(v) : v);
  const ticks = data.length > 1 ? [String(data[0][xKey]), String(data[data.length - 1][xKey])] : undefined;

  return (
    <div className="space-y-3">
      {series.length > 1 && <ChartLegend items={series} hidden={hidden} onToggle={toggle} />}
      <ChartContainer loading={loading} error={error} empty={data.length === 0} emptyMessage={emptyMessage} height={height}>
        <div className="h-full w-full" role="img" aria-label={ariaLabel}>
          {mounted && (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  {series.map((s) => (
                    <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={s.color} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} strokeDasharray="3 3" />
                <XAxis dataKey={xKey as string} ticks={ticks} tickFormatter={fmtX} tick={{ fill: CHART_COLORS.axis, fontSize: 12 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} tick={{ fill: CHART_COLORS.axis, fontSize: 12 }} axisLine={false} tickLine={false} width={40} />
                <Tooltip content={<ChartTooltip series={series} formatLabel={fmtX} />} cursor={{ stroke: CHART_COLORS.hoja, strokeOpacity: 0.3 }} />
                {visible.map((s) => (
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    stroke={s.color}
                    strokeWidth={2.5}
                    fill={`url(#${uid}-${s.key})`}
                    dot={false}
                    activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
                    isAnimationActive={!reduced}
                    animationDuration={CHART_ANIMATION_MS}
                    animationEasing="ease-out"
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </ChartContainer>
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            {series.map((s) => (
              <th key={s.key} scope="col">{s.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={String(row[xKey])}>
              <th scope="row">{fmtX(String(row[xKey]))}</th>
              {series.map((s) => (
                <td key={s.key}>{s.format ? s.format(Number(row[s.key])) : String(row[s.key])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
