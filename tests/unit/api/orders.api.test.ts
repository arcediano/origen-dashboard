/**
 * Tests unitarios/integración para la API de pedidos (src/lib/api/orders.ts).
 * Sprint 16: reemplaza los tests basados en mocks en-memoria por tests con MSW.
 *
 * MSW intercepta las llamadas reales a gatewayClient y devuelve respuestas
 * controladas — idéntico al comportamiento en producción.
 */

import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import {
  fetchSellerOrders,
  fetchSellerOrderById,
  fetchOrders,
  fetchOrderById,
  fetchSellerOrderInvoice,
  updateOrderStatus,
  fetchOrderStats,
  fetchSellerPayouts,
} from '@/lib/api/orders';
import {
  mockSellerOrders,
  mockSellerPayouts,
  ordersEmptyHandler,
  ordersErrorHandler,
  ordersStatsErrorHandler,
  ordersPayoutsEmptyHandler,
  ordersPayoutsErrorHandler,
  makeBackendOrder,
} from '../../mocks/handlers/orders.handlers';
import { TEST_API_BASE } from '../../mocks/api-base';

const BASE = TEST_API_BASE;

// ── fetchSellerOrders ─────────────────────────────────────────────────────────

describe('fetchSellerOrders', () => {
  it('devuelve status 200 y la lista de pedidos', async () => {
    const result = await fetchSellerOrders();
    expect(result.status).toBe(200);
    expect(result.data?.orders).toBeDefined();
    expect(result.data?.orders.length).toBeGreaterThan(0);
  });

  it('mapea id y orderNumber correctamente', async () => {
    const result = await fetchSellerOrders();
    const first = result.data!.orders[0];
    expect(first.id).toBe('ord-sel-001');
    expect(first.orderNumber).toBe('ORG-2024-00001');
  });

  it('mapea customerName desde shippingAddress.fullName', async () => {
    const result = await fetchSellerOrders();
    expect(result.data!.orders[0].customerName).toBe('Ana García');
  });

  it('mapea customerEmail desde contactEmail (fuente real del backend para el vendedor)', async () => {
    const result = await fetchSellerOrders();
    expect(result.data!.orders[0].customerEmail).toBe('ana@ejemplo.es');
  });

  it('recurre a shippingAddress.email si contactEmail no viene (retrocompatibilidad)', async () => {
    server.use(
      http.get(`${BASE}/orders/seller`, () =>
        HttpResponse.json({
          items: [
            {
              ...mockSellerOrders[0],
              contactEmail: undefined,
              shippingAddress: { ...mockSellerOrders[0].shippingAddress, email: 'legado@ejemplo.es' },
            },
          ],
          total: 1,
          page: 1,
          limit: 10,
        }),
      ),
    );
    const result = await fetchSellerOrders();
    expect(result.data!.orders[0].customerEmail).toBe('legado@ejemplo.es');
  });

  it('mapea item.totalPrice desde item.subtotal del backend', async () => {
    const result = await fetchSellerOrders();
    const item = result.data!.orders[0].items[0];
    expect(item.productName).toBe('Queso Manchego');
    expect(item.totalPrice).toBe(45.00);
    expect(item.quantity).toBe(2);
  });

  it('incluye metadatos de paginación', async () => {
    const result = await fetchSellerOrders({ page: 1, limit: 2 });
    expect(result.data?.total).toBe(mockSellerOrders.length);
    expect(result.data?.page).toBe(1);
    expect(result.data?.limit).toBe(2);
  });

  it('pagina correctamente: page=2, limit=2 → 1 pedido', async () => {
    const result = await fetchSellerOrders({ page: 2, limit: 2 });
    expect(result.data!.orders).toHaveLength(1);
  });

  it('devuelve error cuando la API responde 500', async () => {
    server.use(ordersErrorHandler);
    const result = await fetchSellerOrders();
    expect(result.error).toBeDefined();
    expect(result.status).toBeGreaterThanOrEqual(500);
  });

  it('envía status, search, dateFrom, dateTo, minAmount y maxAmount como query params (regression: filtros de pedidos ignorados)', async () => {
    let capturedParams: URLSearchParams | undefined;
    server.use(
      http.get(`${BASE}/orders/seller`, ({ request }) => {
        capturedParams = new URL(request.url).searchParams;
        return HttpResponse.json({ items: [], total: 0, page: 1, limit: 20 });
      }),
    );

    await fetchSellerOrders({
      status: 'pending',
      search: 'ORG-2026',
      dateFrom: '2026-01-01T00:00:00.000Z',
      dateTo: '2026-01-31T00:00:00.000Z',
      minAmount: 10,
      maxAmount: 100,
    });

    expect(capturedParams?.get('status')).toBe('pending');
    expect(capturedParams?.get('search')).toBe('ORG-2026');
    expect(capturedParams?.get('dateFrom')).toBe('2026-01-01T00:00:00.000Z');
    expect(capturedParams?.get('dateTo')).toBe('2026-01-31T00:00:00.000Z');
    expect(capturedParams?.get('minAmount')).toBe('10');
    expect(capturedParams?.get('maxAmount')).toBe('100');
  });

  it('devuelve lista vacía cuando la API no devuelve pedidos', async () => {
    server.use(ordersEmptyHandler);
    const result = await fetchSellerOrders();
    expect(result.status).toBe(200);
    expect(result.data?.orders).toHaveLength(0);
    expect(result.data?.total).toBe(0);
  });

  it('el payment.method se mapea desde paymentMethod del backend', async () => {
    const result = await fetchSellerOrders();
    expect(result.data!.orders[0].payment.method).toBe('card');
  });

  it('el shipping.address.city se mapea desde shippingAddress.city', async () => {
    const result = await fetchSellerOrders();
    expect(result.data!.orders[0].shipping.address.city).toBe('Madrid');
  });

  it('mapea el timeline real devuelto por el backend, ordenado createdAt descendente', async () => {
    const result = await fetchSellerOrders();
    const timeline = result.data!.orders[0].timeline;
    expect(timeline.length).toBe(2);
    // El evento más reciente (createdAt mayor) debe quedar en el índice 0.
    expect(timeline[0].createdAt.getTime()).toBeGreaterThan(timeline[1].createdAt.getTime());
    expect(timeline[1].status).toBe('pending');
    expect(timeline[1].description).toBe('Pedido creado');
  });
});

// ── fetchSellerOrderById ──────────────────────────────────────────────────────

describe('fetchSellerOrderById', () => {
  it('devuelve el pedido correcto por ID', async () => {
    const result = await fetchSellerOrderById('ord-sel-001');
    expect(result.status).toBe(200);
    expect(result.data?.id).toBe('ord-sel-001');
    expect(result.data?.orderNumber).toBe('ORG-2024-00001');
  });

  it('devuelve el pedido ord-sel-002 correctamente', async () => {
    const result = await fetchSellerOrderById('ord-sel-002');
    expect(result.status).toBe(200);
    expect(result.data?.status).toBe('delivered');
  });

  it('mapea la penalización por pedido pequeño (del pedido y de cada línea)', async () => {
    server.use(
      http.get(`${BASE}/orders/seller/:id`, () => {
        const base = makeBackendOrder({ id: 'ord-pen', orderNumber: 'ORG-2026-00099', status: 'confirmed', total: 6.95 });
        return HttpResponse.json({
          ...base,
          smallBasketPenalty: 0.5,
          items: base.items.map((i: Record<string, unknown>) => ({ ...i, smallBasketPenalty: 0.5 })),
        });
      }),
    );
    const result = await fetchSellerOrderById('ord-pen');
    expect(result.data?.smallBasketPenalty).toBe(0.5);
    expect(result.data?.items[0].smallBasketPenalty).toBe(0.5);
  });

  it('mapea la solicitud de cancelación pendiente (y null si no hay)', async () => {
    server.use(
      http.get(`${BASE}/orders/seller/:id`, () => {
        const base = makeBackendOrder({ id: 'ord-cr', orderNumber: 'ORG-2026-00098', status: 'processing', total: 20 });
        return HttpResponse.json({
          ...base,
          cancelRequest: { requestedAt: '2026-12-06T10:00:00.000Z', reason: 'Sin stock' },
        });
      }),
    );
    const withRequest = await fetchSellerOrderById('ord-cr');
    expect(withRequest.data?.cancelRequest?.reason).toBe('Sin stock');
    expect(withRequest.data?.cancelRequest?.requestedAt).toBeInstanceOf(Date);

    server.resetHandlers();
    const without = await fetchSellerOrderById('ord-sel-001');
    expect(without.data?.cancelRequest).toBeNull();
  });

  it('devuelve status 404 para ID inexistente', async () => {
    const result = await fetchSellerOrderById('no-existe');
    expect(result.status).toBe(404);
    expect(result.error).toBe('Pedido no encontrado');
  });

  it('el pedido incluye sus items', async () => {
    const result = await fetchSellerOrderById('ord-sel-001');
    expect(result.data?.items).toBeDefined();
    expect(result.data!.items.length).toBeGreaterThan(0);
  });

  it('el pedido incluye información de pago mapeada', async () => {
    const result = await fetchSellerOrderById('ord-sel-001');
    expect(result.data?.payment).toBeDefined();
    expect(result.data?.payment.method).toBe('card');
  });

  it('el pedido incluye dirección de envío completa', async () => {
    const result = await fetchSellerOrderById('ord-sel-001');
    expect(result.data?.shipping.address).toBeDefined();
    expect(result.data?.shipping.address.city).toBe('Madrid');
    expect(result.data?.shipping.address.country).toBe('España');
  });

  it('los items tienen los campos requeridos', async () => {
    const result = await fetchSellerOrderById('ord-sel-001');
    const item = result.data!.items[0];
    expect(item).toMatchObject({
      id: expect.any(String),
      productId: expect.any(String),
      productName: expect.any(String),
      quantity: expect.any(Number),
      unitPrice: expect.any(Number),
      totalPrice: expect.any(Number),
    });
  });

  it('mapea commissionRate/commissionAmount del item tal cual (comisión real capturada)', async () => {
    const result = await fetchSellerOrderById('ord-sel-001');
    const item = result.data!.items[0];
    expect(item.commissionRate).toBe(15);
    expect(item.commissionAmount).toBe(6.75);
  });

  // commissionVatAmount (petición del humano, 2026-10-22, caso ORG-2026-00071):
  // el IVA de la comisión se mapea aparte de commissionAmount, con las mismas
  // reglas null/undefined/0, para que el detalle de pedido del productor pueda
  // mostrar "comisión + IVA" como líneas distintas.
  it('mapea commissionVatAmount del item tal cual', async () => {
    const result = await fetchSellerOrderById('ord-sel-001');
    const item = result.data!.items[0];
    expect(item.commissionVatAmount).toBe(1.42);
  });

  it('no confunde comisión 0% real (snapshot capturado) con ausencia de snapshot (null)', async () => {
    server.use(
      http.get(`${BASE}/orders/seller/:id`, () =>
        HttpResponse.json({
          ...mockSellerOrders[0],
          items: [
            { ...mockSellerOrders[0].items[0], commissionRate: 0, commissionAmount: 0 },
          ],
        }),
      ),
    );
    const result = await fetchSellerOrderById('ord-sel-001');
    const item = result.data!.items[0];
    // 0 es un valor real (productor con Stripe Connect activo, tarifa aún
    // no configurada) — debe preservarse tal cual, no colapsarse a null/undefined.
    expect(item.commissionRate).toBe(0);
    expect(item.commissionAmount).toBe(0);
  });

  it('mapea commissionRate/commissionAmount ausentes como undefined (pedido legado sin snapshot)', async () => {
    server.use(
      http.get(`${BASE}/orders/seller/:id`, () =>
        HttpResponse.json({
          ...mockSellerOrders[0],
          items: [
            { ...mockSellerOrders[0].items[0], commissionRate: undefined, commissionAmount: undefined },
          ],
        }),
      ),
    );
    const result = await fetchSellerOrderById('ord-sel-001');
    const item = result.data!.items[0];
    expect(item.commissionRate).toBeUndefined();
    expect(item.commissionAmount).toBeUndefined();
  });

  it('devuelve error 403 como acceso denegado', async () => {
    server.use(
      http.get(`${BASE}/orders/seller/:id`, () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
    );
    const result = await fetchSellerOrderById('ord-sel-001');
    expect(result.status).toBe(403);
    expect(result.error).toContain('Acceso denegado');
  });

  // sellerNetAmount: decisión del humano (2026-09-10) -- el productor recibe
  // subtotal de sus productos - comisión + su propio envío si es 'direct'.

  it('mapea sellerNetAmount tal cual desde el backend', async () => {
    const result = await fetchSellerOrderById('ord-sel-001');
    // ord-sel-001 total=49.95 -> fixture: sellerNetAmount = total - 4.95 - 6.75 = 38.25
    expect(result.data?.sellerNetAmount).toBe(38.25);
  });

  it('sellerNetAmount queda undefined si el backend no lo incluye (retrocompatibilidad)', async () => {
    server.use(
      http.get(`${BASE}/orders/seller/:id`, () =>
        HttpResponse.json({
          ...mockSellerOrders[0],
          sellerNetAmount: undefined,
        }),
      ),
    );
    const result = await fetchSellerOrderById('ord-sel-001');
    expect(result.data?.sellerNetAmount).toBeUndefined();
  });
});

// ── fetchOrders (wrapper) ─────────────────────────────────────────────────────

describe('fetchOrders', () => {
  it('delega a fetchSellerOrders y devuelve OrdersResponse', async () => {
    const result = await fetchOrders();
    expect(result.status).toBe(200);
    expect(result.data?.orders).toBeDefined();
    expect(result.data?.stats).toBeDefined();
    expect(result.data?.totalPages).toBeGreaterThanOrEqual(1);
  });

  it('incluye metadatos de paginación', async () => {
    const result = await fetchOrders({ page: 1, limit: 2 });
    expect(result.data?.total).toBe(mockSellerOrders.length);
    expect(result.data?.page).toBe(1);
    expect(result.data?.limit).toBe(2);
  });

  it('calcula totalPages correctamente (3 pedidos / 2 por página = 2 páginas)', async () => {
    const result = await fetchOrders({ limit: 2 });
    expect(result.data?.totalPages).toBe(2);
  });

  it('incluye estadísticas computadas con todos los campos', async () => {
    const result = await fetchOrders();
    const stats = result.data!.stats;
    expect(typeof stats.total).toBe('number');
    expect(typeof stats.pending).toBe('number');
    expect(typeof stats.delivered).toBe('number');
    expect(typeof stats.totalRevenue).toBe('number');
    expect(typeof stats.averageOrderValue).toBe('number');
  });

  it('reenvía dateFrom, dateTo, minAmount y maxAmount desde filters (regression: filtros de pedidos ignorados)', async () => {
    let capturedParams: URLSearchParams | undefined;
    server.use(
      http.get(`${BASE}/orders/seller`, ({ request }) => {
        capturedParams = new URL(request.url).searchParams;
        return HttpResponse.json({ items: [], total: 0, page: 1, limit: 20 });
      }),
    );

    await fetchOrders({
      filters: {
        dateFrom: new Date('2026-01-01T00:00:00.000Z'),
        dateTo: new Date('2026-01-31T00:00:00.000Z'),
        minAmount: 10,
        maxAmount: 100,
      },
    });

    expect(capturedParams?.get('dateFrom')).toBe('2026-01-01T00:00:00.000Z');
    expect(capturedParams?.get('dateTo')).toBe('2026-01-31T00:00:00.000Z');
    expect(capturedParams?.get('minAmount')).toBe('10');
    expect(capturedParams?.get('maxAmount')).toBe('100');
  });

  it('propaga el error de fetchSellerOrders', async () => {
    server.use(ordersErrorHandler);
    const result = await fetchOrders();
    expect(result.error).toBeDefined();
    expect(result.status).toBeGreaterThanOrEqual(500);
  });
});

// ── fetchOrderById (wrapper) ──────────────────────────────────────────────────

describe('fetchOrderById', () => {
  it('delega a fetchSellerOrderById correctamente', async () => {
    const result = await fetchOrderById('ord-sel-002');
    expect(result.status).toBe(200);
    expect(result.data?.id).toBe('ord-sel-002');
  });

  it('propaga el error 404 de fetchSellerOrderById', async () => {
    const result = await fetchOrderById('no-existe');
    expect(result.status).toBe(404);
    expect(result.error).toBeDefined();
  });

  // Flujo híbrido de devoluciones (2026-08-29): antes de este cambio,
  // mapOrderStatus colapsaba 'returned' a 'pending' — un pedido con
  // devolución solicitada se veía idéntico a uno recién creado sin pagar.
  it('mapea el estado "returned" tal cual, sin colapsarlo a "pending"', async () => {
    server.use(
      http.get(`${BASE}/orders/seller/:id`, () =>
        HttpResponse.json(
          makeBackendOrder({
            id: 'ord-returned-01',
            orderNumber: 'ORG-2026-00099',
            status: 'returned',
            total: 45,
          }),
        ),
      ),
    );

    const result = await fetchOrderById('ord-returned-01');

    expect(result.status).toBe(200);
    expect(result.data?.status).toBe('returned');
  });
});

// ── fetchSellerOrderInvoice ──────────────────────────────────────────────────

describe('fetchSellerOrderInvoice', () => {
  it('devuelve invoice y downloadUrl cuando existe PDF', async () => {
    const result = await fetchSellerOrderInvoice('ord-sel-002');
    expect(result.status).toBe(200);
    expect(result.data?.invoice).toBeDefined();
    expect(result.data?.downloadUrl).toBeDefined();
  });

  it('devuelve 404 cuando no existe factura', async () => {
    const result = await fetchSellerOrderInvoice('no-existe');
    expect(result.status).toBe(404);
    expect(result.error).toBe('Factura no disponible para este pedido');
  });

  it('mapea 403 como acceso denegado', async () => {
    server.use(
      http.get(`${BASE}/orders/seller/:id/invoice`, () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
    );

    const result = await fetchSellerOrderInvoice('ord-sel-001');
    expect(result.status).toBe(403);
    expect(result.error).toBe('Acceso denegado a la factura');
  });

  it('devuelve downloadUrl null cuando la factura no tiene PDF', async () => {
    const result = await fetchSellerOrderInvoice('ord-sel-001');
    expect(result.status).toBe(200);
    expect(result.data?.invoice.hasPdf).toBe(false);
    expect(result.data?.downloadUrl).toBeNull();
  });
});

// ── updateOrderStatus ─────────────────────────────────────────────────────────

describe('updateOrderStatus', () => {
  it('actualiza el estado del pedido correctamente', async () => {
    const result = await updateOrderStatus('ord-sel-001', 'processing');
    expect(result.status).toBe(200);
    expect(result.data?.status).toBe('processing');
  });

  it('envía transportista y seguimiento al marcar como enviado', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      http.patch(`${BASE}/orders/seller/:id/status`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(makeBackendOrder({ id: 'ord-sel-001', orderNumber: 'ORG-1', status: 'shipped', total: 10 }));
      }),
    );
    await updateOrderStatus('ord-sel-001', 'shipped', undefined, undefined, { carrier: 'SEUR', trackingNumber: 'PQ123456' });
    expect(body).toMatchObject({ status: 'shipped', carrier: 'SEUR', trackingNumber: 'PQ123456' });
  });

  it('devuelve status 404 para pedido inexistente', async () => {
    const result = await updateOrderStatus('no-existe', 'delivered');
    expect(result.status).toBe(404);
    expect(result.error).toBeDefined();
  });

  it('devuelve error cuando la API responde 500', async () => {
    server.use(
      http.patch(`${BASE}/orders/seller/:id/status`, () =>
        HttpResponse.json({ message: 'Internal server error' }, { status: 500 }),
      ),
    );
    const result = await updateOrderStatus('ord-sel-001', 'shipped');
    expect(result.error).toBeDefined();
    expect(result.status).toBeGreaterThanOrEqual(500);
  });

  it('mapea 400 cuando la transición de estado es inválida', async () => {
    server.use(
      http.patch(`${BASE}/orders/seller/:id/status`, () =>
        HttpResponse.json({ message: 'Transición inválida' }, { status: 400 }),
      ),
    );

    const result = await updateOrderStatus('ord-sel-001', 'delivered');
    expect(result.status).toBe(400);
    expect(result.error).toBeDefined();
  });

  it('mapea 403 cuando el seller no puede modificar el pedido', async () => {
    server.use(
      http.patch(`${BASE}/orders/seller/:id/status`, () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
    );

    const result = await updateOrderStatus('ord-sel-001', 'processing');
    expect(result.status).toBe(403);
    expect(result.error).toBeDefined();
  });

  // Flujo híbrido de devoluciones (2026-08-29): el productor solicita la
  // devolución con un motivo obligatorio (ver Sheet en dashboard/orders/[id]).
  // El backend exige además `items` (ítems/cantidades) cuando status ===
  // 'returned' (SellerChangeStatusDto en origen-master-microservices) —
  // sin él responde 400. Bug real reportado: el botón no enviaba la
  // solicitud porque el frontend nunca mandaba `items`.
  it('envía el motivo (comment) y los ítems/cantidades al solicitar una devolución', async () => {
    let receivedBody: {
      status?: string;
      comment?: string;
      items?: { orderItemId: string; quantity: number }[];
    } | null = null;
    server.use(
      http.patch(`${BASE}/orders/seller/:id/status`, async ({ request }) => {
        receivedBody = (await request.json()) as typeof receivedBody;
        return HttpResponse.json({
          ...mockSellerOrders[0],
          status: receivedBody!.status,
        });
      }),
    );

    const result = await updateOrderStatus(
      'ord-sel-001',
      'returned',
      'El cliente dice que llegó dañado',
      [{ orderItemId: 'item-01', quantity: 2 }],
    );

    expect(result.status).toBe(200);
    expect(result.data?.status).toBe('returned');
    expect(receivedBody).toEqual({
      status: 'returned',
      comment: 'El cliente dice que llegó dañado',
      items: [{ orderItemId: 'item-01', quantity: 2 }],
    });
  });

  it('no envía la clave "items" si no se indican ítems (evita mandar un array vacío que el backend rechaza)', async () => {
    let receivedBody: Record<string, unknown> | null = null;
    server.use(
      http.patch(`${BASE}/orders/seller/:id/status`, async ({ request }) => {
        receivedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...mockSellerOrders[0], status: 'shipped' });
      }),
    );

    await updateOrderStatus('ord-sel-001', 'shipped');

    expect(receivedBody).not.toHaveProperty('items');
  });
});

// ── fetchOrderStats ───────────────────────────────────────────────────────────

describe('fetchOrderStats', () => {
  it('devuelve status 200 con estadísticas', async () => {
    const result = await fetchOrderStats();
    expect(result.status).toBe(200);
    expect(result.data).toBeDefined();
  });

  it('contiene todos los campos de estadísticas', async () => {
    const result = await fetchOrderStats();
    expect(result.data).toMatchObject({
      total: expect.any(Number),
      pending: expect.any(Number),
      processing: expect.any(Number),
      shipped: expect.any(Number),
      delivered: expect.any(Number),
      cancelled: expect.any(Number),
      refunded: expect.any(Number),
      totalRevenue: expect.any(Number),
      averageOrderValue: expect.any(Number),
      todayOrders: expect.any(Number),
      todayRevenue: expect.any(Number),
    });
  });

  it('totalRevenue solo cuenta pedidos en estado "delivered"', async () => {
    const result = await fetchOrderStats();
    // ord-sel-002 es 'delivered' con total 32.50
    expect(result.data!.totalRevenue).toBeCloseTo(32.50, 1);
  });

  it('averageOrderValue es correcto para pedidos entregados', async () => {
    const result = await fetchOrderStats();
    const { totalRevenue, delivered, averageOrderValue } = result.data!;
    if (delivered > 0) {
      expect(averageOrderValue).toBeCloseTo(totalRevenue / delivered, 2);
    } else {
      expect(averageOrderValue).toBe(0);
    }
  });

  it('devuelve error cuando la API responde 500', async () => {
    server.use(ordersStatsErrorHandler);
    const result = await fetchOrderStats();
    expect(result.error).toBeDefined();
  });
});

// ── fetchSellerPayouts ────────────────────────────────────────────────────────

describe('fetchSellerPayouts', () => {
  it('devuelve status 200 con el listado paginado', async () => {
    const result = await fetchSellerPayouts();
    expect(result.status).toBe(200);
    expect(result.data).toMatchObject({
      total: mockSellerPayouts.length,
      page: 1,
      limit: 20,
    });
    expect(result.data!.items).toHaveLength(mockSellerPayouts.length);
  });

  it('convierte netAmountCents (backend) a netAmount en euros', async () => {
    const result = await fetchSellerPayouts();
    expect(result.data!.items[0]).toMatchObject({
      orderId: mockSellerPayouts[0].orderId,
      orderNumber: mockSellerPayouts[0].orderNumber,
      netAmount: mockSellerPayouts[0].netAmountCents / 100,
    });
  });

  it('devuelve items vacío cuando no hay Transfers pendientes', async () => {
    server.use(ordersPayoutsEmptyHandler);
    const result = await fetchSellerPayouts();
    expect(result.data!.items).toHaveLength(0);
    expect(result.data!.total).toBe(0);
  });

  it('devuelve error cuando la API responde 500', async () => {
    server.use(ordersPayoutsErrorHandler);
    const result = await fetchSellerPayouts();
    expect(result.error).toBeDefined();
  });
});
