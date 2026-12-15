/**
 * @file finance-metrics.ts
 * @description Agregados de solo lectura sobre el historial de cobros que ya devuelve la API (sin cálculos fiscales nuevos):
 * reparte el importe neto por estado y lo agrupa por mes de transferencia.
 */

import { format } from 'date-fns';
import type { SellerPayoutHistoryItem } from '@/lib/api/orders';

export interface MoneySplit {
  /** Ya transferido a tu cuenta. */
  collected: number;
  /** Programado y sin incidencias. */
  scheduled: number;
  /** Programado pero detenido por una incidencia abierta. */
  held: number;
}

export function splitHistory(items: SellerPayoutHistoryItem[]): MoneySplit {
  const split: MoneySplit = { collected: 0, scheduled: 0, held: 0 };
  for (const item of items) {
    if (item.status === 'executed') split.collected += item.netAmount;
    else if (item.status === 'scheduled') {
      if (item.payoutFreeze?.frozen) split.held += item.netAmount;
      else split.scheduled += item.netAmount;
    }
  }
  return split;
}

export type MonthPoint = {
  /** `yyyy-MM`. */
  month: string;
  cobrado: number;
};

const monthKey = (d: Date) => format(d, 'yyyy-MM');

export const formatEuros = (n: number) =>
  `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/** Importe cobrado por mes natural en los últimos `months` meses (incluido el actual), con ceros en los meses sin cobros. */
export function monthlyCollected(items: SellerPayoutHistoryItem[], months: number, now: Date = new Date()): MonthPoint[] {
  const points: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    points.push({ month: monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)), cobrado: 0 });
  }
  const byMonth = new Map(points.map((p) => [p.month, p]));
  for (const item of items) {
    if (item.status !== 'executed' || !item.transferExecutedAt) continue;
    const point = byMonth.get(monthKey(new Date(item.transferExecutedAt)));
    if (point) point.cobrado += item.netAmount;
  }
  return points.map((p) => ({ ...p, cobrado: Math.round(p.cobrado * 100) / 100 }));
}
