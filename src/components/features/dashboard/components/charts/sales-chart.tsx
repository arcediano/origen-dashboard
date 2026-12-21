'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchSellerOrders } from '@/lib/api/orders';
import type { Order } from '@/types/order';

type ChartPeriod = '7d' | '6m' | '1y';

interface SalesChartProps {
  period?: ChartPeriod;
}

interface SalesPoint {
  day: string;
  currentPeriod: number;
  previousPeriod: number;
}



const PERIOD_SIZE: Record<ChartPeriod, number> = { '7d': 7, '6m': 6, '1y': 12 };

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

function formatLabel(date: Date, period: ChartPeriod): string {
  if (period === '7d') {
    return date.toLocaleDateString('es-ES', { weekday: 'short' });
  }
  return date.toLocaleDateString('es-ES', { month: 'short' });
}

function buildSeriesFromOrders(period: ChartPeriod, orders: Array<{ createdAt: Date; total: number; status: string }>): SalesPoint[] {
  const buckets = PERIOD_SIZE[period];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const currentMap = new Map<string, number>();
  const previousMap = new Map<string, number>();

  if (period === '7d') {
    const currentStart = new Date(today);
    currentStart.setDate(today.getDate() - (buckets - 1));

    const previousEnd = new Date(currentStart);
    previousEnd.setDate(currentStart.getDate() - 1);

    const previousStart = new Date(previousEnd);
    previousStart.setDate(previousEnd.getDate() - (buckets - 1));

    for (const order of orders) {
      if (order.status !== 'delivered') continue;

      const orderDate = new Date(order.createdAt);
      orderDate.setHours(0, 0, 0, 0);

      if (orderDate >= currentStart && orderDate <= today) {
        const key = toDateKey(orderDate);
        currentMap.set(key, (currentMap.get(key) ?? 0) + order.total);
      }

      if (orderDate >= previousStart && orderDate <= previousEnd) {
        const key = toDateKey(orderDate);
        previousMap.set(key, (previousMap.get(key) ?? 0) + order.total);
      }
    }

    const series: SalesPoint[] = [];
    for (let i = 0; i < buckets; i++) {
      const currentDate = new Date(currentStart);
      currentDate.setDate(currentStart.getDate() + i);

      const previousDate = new Date(previousStart);
      previousDate.setDate(previousStart.getDate() + i);

      series.push({
        day: formatLabel(currentDate, period),
        currentPeriod: Math.round(currentMap.get(toDateKey(currentDate)) ?? 0),
        previousPeriod: Math.round(previousMap.get(toDateKey(previousDate)) ?? 0),
      });
    }

    return series;
  }

  const currentMonthStart = startOfMonth(today);
  const currentStart = addMonths(currentMonthStart, -(buckets - 1));
  const previousStart = addMonths(currentStart, -buckets);
  const previousEnd = addMonths(currentStart, -1);

  for (const order of orders) {
    if (order.status !== 'delivered') continue;

    const orderDate = startOfMonth(new Date(order.createdAt));

    if (orderDate >= currentStart && orderDate <= currentMonthStart) {
      const key = toMonthKey(orderDate);
      currentMap.set(key, (currentMap.get(key) ?? 0) + order.total);
    }

    if (orderDate >= previousStart && orderDate <= previousEnd) {
      const key = toMonthKey(orderDate);
      previousMap.set(key, (previousMap.get(key) ?? 0) + order.total);
    }
  }

  const series: SalesPoint[] = [];
  for (let i = 0; i < buckets; i++) {
    const currentDate = new Date(currentStart);
    currentDate.setMonth(currentStart.getMonth() + i);

    const previousDate = addMonths(currentDate, -buckets);

    const currentKey = toMonthKey(currentDate);
    const previousKey = toMonthKey(previousDate);

    series.push({
      day: formatLabel(currentDate, period),
      currentPeriod: Math.round(currentMap.get(currentKey) ?? 0),
      previousPeriod: Math.round(previousMap.get(previousKey) ?? 0),
    });
  }

  return series;
}

/** El backend limita cada página de pedidos a 50 (pedir 500 devolvía solo los 50 más recientes y recortaba el gráfico). */
const ORDERS_PAGE_SIZE = 50;
const MAX_ORDER_PAGES = 40;

/** Fecha desde la que hacen falta pedidos: inicio del periodo anterior (el gráfico compara ambos). */
export function chartCutoff(period: ChartPeriod, now: Date = new Date()): Date {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  if (period === '7d') {
    const cutoff = new Date(today);
    cutoff.setDate(today.getDate() - (PERIOD_SIZE['7d'] * 2 - 1));
    return cutoff;
  }
  return addMonths(startOfMonth(today), -(PERIOD_SIZE[period] * 2 - 1));
}

/**
 * Pide los pedidos página a página (más recientes primero) hasta cubrir el periodo anterior o agotar el listado.
 * Devuelve null si falla la primera página.
 */
export async function fetchOrdersForPeriod(period: ChartPeriod) {
  const cutoff = chartCutoff(period);
  const all: Order[] = [];
  for (let page = 1; page <= MAX_ORDER_PAGES; page++) {
    const response = await fetchSellerOrders({ page, limit: ORDERS_PAGE_SIZE });
    if (response.error || !response.data) return page === 1 ? null : all;
    all.push(...response.data.orders);
    const { orders, total } = response.data;
    const oldest = orders.length ? new Date(orders[orders.length - 1].createdAt) : null;
    if (orders.length < ORDERS_PAGE_SIZE || all.length >= total || (oldest && oldest < cutoff)) break;
  }
  return all;
}

export function SalesChart({ period = '6m' }: SalesChartProps) {
  const [series, setSeries] = useState<SalesPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadChartData = async () => {
      setIsLoading(true);
      try {
        const loaded = await fetchOrdersForPeriod(period);
        if (!active || !loaded) {
          if (active) setSeries([]);
          return;
        }

        const computed = buildSeriesFromOrders(
          period,
          loaded.map((order) => ({
            createdAt: new Date(order.createdAt),
            total: order.total,
            status: order.status,
          })),
        );

        if (active) setSeries(computed);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadChartData();
    return () => {
      active = false;
    };
  }, [period]);

  const title = useMemo(() => {
    if (period === '7d') return 'Ventas: últimos 7 días vs 7 anteriores';
    if (period === '6m') return 'Ventas: últimos 6 meses vs 6 anteriores';
    return 'Ventas: último año vs año anterior';
  }, [period]);

  return (
    <section className="rounded-[24px] border border-border-subtle bg-surface-alt p-4 shadow-sm sm:p-5 overflow-hidden" data-testid="sales-chart">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-origen-bosque">{title}</h3>
        {isLoading && <span className="text-xs text-text-subtle">Actualizando...</span>}
      </div>
      <div className="h-52 w-full">
        {isLoading ? (
          <div className="h-full w-full flex flex-col justify-end gap-2 px-1 pb-1 animate-pulse">
            <div className="flex items-end gap-1.5 h-full">
              {Array.from({ length: 7 }).map((_, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-md bg-border-subtle"
                  style={{ height: `${30 + ((i * 13) % 55)}%` }}
                />
              ))}
            </div>
          </div>
        ) : series.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-text-subtle">
            <span className="text-sm">Sin ventas en este período</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border-subtle))" />
              <XAxis dataKey="day" tick={{ fill: 'hsl(var(--text-subtle))', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'hsl(var(--text-subtle))', fontSize: 12 }} axisLine={false} tickLine={false} width={36} />
              <Tooltip formatter={(value, name) => [`${value}€`, name]} />
              <Legend wrapperStyle={{ fontSize: 12 }} formatter={(value) => <span className="text-text-subtle">{value}</span>} />
              <Bar dataKey="currentPeriod" name="Periodo actual" fill="hsl(var(--hoja))" radius={[6, 6, 0, 0]} />
              <Line
                type="monotone"
                dataKey="previousPeriod"
                name="Periodo anterior"
                stroke="hsl(var(--data-anterior))"
                strokeWidth={2}
                dot={{ r: 2 }}
                activeDot={{ r: 4 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
