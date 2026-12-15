/**
 * @hook useFinanceInsights
 * @description Datos de solo lectura para las cifras y gráficos del resumen: ventas entregadas (estadísticas de pedidos) e
 * historial de cobros (hasta MAX_PAGES páginas). Si falla, el resumen sigue funcionando con los próximos cobros.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchSellerOrderStats, fetchSellerPayoutHistory, type SellerPayoutHistoryItem } from '@/lib/api/orders';

const PAGE_LIMIT = 50;
const MAX_PAGES = 4;

export interface FinanceInsights {
  status: 'loading' | 'ready' | 'error';
  deliveredSales: number | null;
  deliveredOrders: number | null;
  history: SellerPayoutHistoryItem[];
  /** El historial tiene más cobros de los cargados: las sumas son «al menos». */
  truncated: boolean;
  reload: () => void;
}

export function useFinanceInsights(enabled: boolean): FinanceInsights {
  const [status, setStatus] = useState<FinanceInsights['status']>('loading');
  const [deliveredSales, setDeliveredSales] = useState<number | null>(null);
  const [deliveredOrders, setDeliveredOrders] = useState<number | null>(null);
  const [history, setHistory] = useState<SellerPayoutHistoryItem[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setStatus('loading');
    (async () => {
      const [stats, first] = await Promise.all([fetchSellerOrderStats(), fetchSellerPayoutHistory({ page: 1, limit: PAGE_LIMIT })]);
      if (cancelled) return;
      if (stats.data) {
        setDeliveredSales(stats.data.totalRevenue);
        setDeliveredOrders(stats.data.delivered);
      }
      if (!first.data) {
        setStatus('error');
        return;
      }
      let items = first.data.items;
      const total = first.data.total;
      for (let page = 2; page <= MAX_PAGES && items.length < total; page++) {
        const next = await fetchSellerPayoutHistory({ page, limit: PAGE_LIMIT });
        if (cancelled) return;
        if (!next.data || next.data.items.length === 0) break;
        items = items.concat(next.data.items);
      }
      setHistory(items);
      setTruncated(total > items.length);
      setStatus('ready');
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, reloadKey]);

  return { status, deliveredSales, deliveredOrders, history, truncated, reload };
}
