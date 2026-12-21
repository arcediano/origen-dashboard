/**
 * Hallazgo de la revisión funcional (2026-12-21): el gráfico de ventas pedía limit=500 pero el backend limita a 50 por
 * página, así que solo usaba los 50 pedidos más recientes. Ahora pagina hasta cubrir el periodo anterior.
 */
import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { TEST_API_BASE } from '../../mocks/api-base';
import { mockSellerOrders } from '../../mocks/handlers/orders.handlers';
import { chartCutoff, fetchOrdersForPeriod } from '@/components/features/dashboard/components/charts/sales-chart';

describe('SalesChart — paginación de pedidos', () => {
  it('chartCutoff: 7d = 13 días atrás; 6m = inicio del mes de hace 11 meses', () => {
    const now = new Date(2026, 11, 21, 15, 30); // 21-dic-2026
    expect(chartCutoff('7d', now)).toEqual(new Date(2026, 11, 8));
    expect(chartCutoff('6m', now)).toEqual(new Date(2026, 0, 1));
    expect(chartCutoff('1y', now)).toEqual(new Date(2025, 0, 1));
  });

  it('pide páginas de 50 hasta agotar el listado (120 pedidos → 3 páginas)', async () => {
    const pages: Array<{ page: string | null; limit: string | null }> = [];
    const mk = (n: number, from: number) =>
      Array.from({ length: n }, (_, i) => ({
        ...mockSellerOrders[0],
        id: `o-${from + i}`,
        createdAt: new Date(2026, 11, 20 - Math.floor((from + i) / 10)).toISOString(),
      }));
    server.use(
      http.get(`${TEST_API_BASE}/orders/seller`, ({ request }) => {
        const u = new URL(request.url);
        const page = Number(u.searchParams.get('page'));
        pages.push({ page: u.searchParams.get('page'), limit: u.searchParams.get('limit') });
        const size = page < 3 ? 50 : 20;
        return HttpResponse.json({ items: mk(size, (page - 1) * 50), total: 120, page, limit: 50 });
      }),
    );
    const all = await fetchOrdersForPeriod('1y');
    expect(all).toHaveLength(120);
    expect(pages.map((p) => p.limit)).toEqual(['50', '50', '50']);
  });

  it('se detiene en cuanto una página llega al periodo anterior (no baja todo el histórico)', async () => {
    let calls = 0;
    server.use(
      http.get(`${TEST_API_BASE}/orders/seller`, ({ request }) => {
        calls++;
        const page = Number(new URL(request.url).searchParams.get('page'));
        const items = Array.from({ length: 50 }, (_, i) => ({
          ...mockSellerOrders[0],
          id: `o-${page}-${i}`,
          createdAt: new Date(2020, 0, 1).toISOString(), // muy antiguo: ya fuera del periodo
        }));
        return HttpResponse.json({ items, total: 5000, page, limit: 50 });
      }),
    );
    await fetchOrdersForPeriod('7d');
    expect(calls).toBe(1);
  });
});
