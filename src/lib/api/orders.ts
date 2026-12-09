/**
 * @file orders.ts
 * @description Llamadas a la API real para el sistema de pedidos del productor.
 * Sprint 16: reemplaza el mock en-memoria por fetch real al gateway.
 *
 * Endpoints reales (gateway → orders-service):
 *   GET   /api/v1/orders/seller          — lista pedidos del productor (paginado)
 *   GET   /api/v1/orders/seller/stats    — estadísticas agregadas del productor
 *   GET   /api/v1/orders/seller/:id      — detalle de pedido
 *   PATCH /api/v1/orders/seller/:id/status — actualizar estado de pedido
 */

import { gatewayClient, GatewayError } from './client';
import type { Order, OrderStatus, OrderStats, OrdersResponse, OrderFilters, PayoutFreeze, PayoutOutlook } from '@/types/order';
import type { ApiResponse } from './products';

// ─── Tipos internos (forma real del backend) ─────────────────────────────────

interface BackendProductImage {
  id: string;
  url: string;
  alt: string;
}

interface BackendOrderItem {
  id: string;
  productId: string;
  productSlug?: string;
  productName: string;
  productImage?: BackendProductImage | null;
  sellerName: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  commissionRate?: number | null;
  commissionAmount?: number | null;
  commissionVatAmount?: number | null;
  /** Parte de este producto en la penalización por pedido pequeño de su cesta (€). */
  smallBasketPenalty?: number | null;
  variantId?: string;
  variantSku?: string;
  variantOptionsSummary?: string;
}

interface BackendShippingAddress {
  fullName?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  phone?: string;
  email?: string;
}

interface BackendOrder {
  id: string;
  orderNumber: string;
  status: string;
  /** Email de contacto capturado en el checkout, desacoplado del email de la cuenta (que puede cambiar). Fuente preferida para el email del comprador; shippingAddress.email puede venir ausente (p.ej. sanitizado en la respuesta de vendedor). */
  contactEmail?: string | null;
  shippingAddress: BackendShippingAddress | null;
  paymentMethod: string;
  couponCode?: string;
  subtotal: number;
  shippingCost: number;
  discountAmount: number;
  total: number;
  /** Importe neto que el productor va a ingresar por este pedido (ver Order['sellerNetAmount']). */
  sellerNetAmount?: number;
  /** Penalización por pedido pequeño retenida en este pedido (€); 0 si la cesta alcanzó el mínimo. */
  smallBasketPenalty?: number;
  payoutFreeze?: PayoutFreeze;
  payoutOutlook?: PayoutOutlook;
  returnReceipt?: Order['returnReceipt'];
  cancelRequest?: { requestedAt: string; reason: string | null; by?: 'BUYER' | 'SELLER' } | null;
  shipment?: { shippedAt: string | null; carrier: string; trackingNumber: string | null } | null;
  estimatedDelivery?: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  deliveredAt?: string;
  invoice?: {
    id: string;
    invoiceNumber: string;
    status: 'draft' | 'issued' | 'cancelled';
    issuedAt?: string;
    hasPdf: boolean;
  };
  /** true si el pedido incluye productos de más de un productor (calculado en servidor). */
  isMultiSeller?: boolean;
  items: BackendOrderItem[];
  /**
   * Historial real de transiciones de estado del pedido (order_status_history),
   * ordenado por createdAt descendente. Opcional por retrocompatibilidad con
   * respuestas antiguas del backend que aún no lo incluían.
   */
  timeline?: BackendTimelineEvent[];
}

interface BackendTimelineEvent {
  id: string;
  status: string;
  createdAt: string;
}

interface BackendInvoiceDownloadResponse {
  invoice: {
    id: string;
    invoiceNumber: string;
    status: 'draft' | 'issued' | 'cancelled';
    issuedAt?: string;
    hasPdf: boolean;
  };
  downloadUrl: string | null;
  expiresIn: number;
}

interface BackendSellerListResponse {
  items: BackendOrder[];
  total: number;
  page: number;
  limit: number;
}

// ─── Mappers ─────────────────────────────────────────────────────────────────

// Simplificado (plan "eliminar-metodos-pago-no-stripe", 2026-08-03): el
// negocio opera exclusivamente con pagos online vía Stripe (card); el
// backend ya no acepta ni genera paypal/transfer/bank_transfer/cash. Se
// mantiene el caso 'other' de forma defensiva por si quedara algún dato
// legado no cubierto por la normalización de datos de esa misma tarea.
function mapPaymentMethod(method: string): Order['payment']['method'] {
  switch (method?.toLowerCase()) {
    case 'card':
    case 'tarjeta':
      return 'card';
    default:
      return 'other';
  }
}

function mapShippingStatus(orderStatus: string): Order['shipping']['status'] {
  switch (orderStatus) {
    case 'pending':
    case 'processing':
      return 'pending';
    case 'shipped':
      return 'shipped';
    case 'delivered':
      return 'delivered';
    case 'cancelled':
    case 'refunded':
    case 'returned':
      return 'returned';
    default:
      return 'pending';
  }
}

function mapOrderStatus(raw: string): OrderStatus {
  if (raw === 'confirmed') return 'processing';
  // 'awaiting_payment' (backend, Opción A Fase 1): pedido creado antes de
  // que el cobro se confirme — mismo tratamiento que 'pending' desde la
  // perspectiva del productor (sin acción disponible, esperando pago).
  if (raw === 'awaiting_payment') return 'pending';
  // 'payment_error': el cobro se confirmó en Stripe pero el pedido no pudo
  // confirmarse (webhook perdido/guardia de precio) — debe verse también el
  // productor, no colapsar a 'pending' (decisión del humano, 2026-09-25).
  if (raw === 'payment_error') return 'payment_error';

  const valid: OrderStatus[] = [
    'pending',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'returned',
    'refunded',
  ];
  return valid.includes(raw as OrderStatus) ? (raw as OrderStatus) : 'pending';
}

/**
 * Etiquetas legibles en español para cada evento del timeline de un pedido.
 * La generación del texto se resuelve en el frontend (D5 del plan de
 * desarrollo "timeline-pedidos"): el backend solo expone el enum de estado
 * (status) como fuente única de verdad, y este diccionario traduce cada
 * estado del enum real (incluyendo 'confirmed' y 'returned', que no forman
 * parte de OrderStatus tras el colapso) a la descripción mostrada en la UI.
 */
const TIMELINE_STATUS_LABELS: Record<string, string> = {
  pending: 'Pedido creado',
  awaiting_payment: 'Pedido creado, esperando confirmación de pago',
  confirmed: 'Pago confirmado',
  processing: 'En preparación',
  shipped: 'Enviado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
  returned: 'Devuelto',
  refunded: 'Reembolsado',
  payment_error: 'Error al confirmar el pago',
};

function mapBackendOrder(o: BackendOrder): Order {
  const status = mapOrderStatus(o.status);
  const addr = o.shippingAddress ?? {};

  return {
    id: o.id,
    orderNumber: o.orderNumber,
    customerId: '',
    customerName: addr.fullName ?? 'Cliente',
    customerEmail: o.contactEmail ?? addr.email ?? '',
    customerPhone: addr.phone,

    items: o.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      productImage: item.productImage?.url ?? undefined,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.subtotal,
      commissionRate: item.commissionRate,
      commissionAmount: item.commissionAmount,
      commissionVatAmount: item.commissionVatAmount,
      smallBasketPenalty: item.smallBasketPenalty,
      variantId: item.variantId,
      variantSku: item.variantSku,
      variantOptionsSummary: item.variantOptionsSummary,
    })),

    subtotal: o.subtotal,
    shippingCost: o.shippingCost,
    discount: o.discountAmount > 0 ? o.discountAmount : undefined,
    total: o.total,
    sellerNetAmount: o.sellerNetAmount,
    smallBasketPenalty: o.smallBasketPenalty,
    payoutFreeze: o.payoutFreeze,
    payoutOutlook: o.payoutOutlook,
    returnReceipt: o.returnReceipt ?? null,
    cancelRequest: o.cancelRequest
      ? { requestedAt: new Date(o.cancelRequest.requestedAt), reason: o.cancelRequest.reason ?? null, by: o.cancelRequest.by ?? 'SELLER' }
      : null,
    shipment: o.shipment
      ? { shippedAt: o.shipment.shippedAt ? new Date(o.shipment.shippedAt) : null, carrier: o.shipment.carrier, trackingNumber: o.shipment.trackingNumber ?? null }
      : null,
    couponCode: o.couponCode,

    status,

    payment: {
      method: mapPaymentMethod(o.paymentMethod),
      status: status === 'pending' ? 'pending' : status === 'refunded' ? 'refunded' : 'paid',
      amount: o.total,
      paidAt: o.paidAt ? new Date(o.paidAt) : undefined,
    },

    shipping: {
      method: '',
      status: mapShippingStatus(o.status),
      cost: o.shippingCost,
      estimatedDate: o.estimatedDelivery ? new Date(o.estimatedDelivery) : undefined,
      deliveredAt: o.deliveredAt ? new Date(o.deliveredAt) : undefined,
      address: {
        fullName: addr.fullName ?? '',
        addressLine1: addr.addressLine1 ?? '',
        addressLine2: addr.addressLine2,
        city: addr.city ?? '',
        state: addr.state,
        postalCode: addr.postalCode ?? '',
        country: addr.country ?? 'España',
        phone: addr.phone,
        email: addr.email,
      },
    },

    timeline: (o.timeline ?? [])
      .map((event) => ({
        id: event.id,
        // Colapso de estados (igual que mapOrderStatus para el status principal
        // del pedido): 'confirmed' se muestra como 'processing' para que el
        // color/estilo del evento sea consistente con el badge de estado actual.
        status: mapOrderStatus(event.status),
        description: TIMELINE_STATUS_LABELS[event.status] ?? event.status,
        createdAt: new Date(event.createdAt),
      }))
      // Reordenado defensivo por createdAt descendente: no acoplar la UI al
      // orden en que el backend entregue la respuesta HTTP.
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),

    invoice: o.invoice
      ? {
          id: o.invoice.id,
          invoiceNumber: o.invoice.invoiceNumber,
          status: o.invoice.status,
          issuedAt: o.invoice.issuedAt ? new Date(o.invoice.issuedAt) : undefined,
          hasPdf: o.invoice.hasPdf,
        }
      : undefined,
    isMultiSeller: o.isMultiSeller,

    createdAt: new Date(o.createdAt),
    updatedAt: new Date(o.updatedAt),
  };
}

const EMPTY_STATS: OrderStats = {
  total: 0,
  pending: 0,
  processing: 0,
  shipped: 0,
  delivered: 0,
  cancelled: 0,
  refunded: 0,
  totalRevenue: 0,
  averageOrderValue: 0,
  todayOrders: 0,
  todayRevenue: 0,
};

// ─── Params públicos ──────────────────────────────────────────────────────────

export interface SellerOrdersParams {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
  minAmount?: number;
  maxAmount?: number;
}

export interface InvoiceFilterParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'issued' | 'cancelled' | 'all';
  dateFrom?: string;
  dateTo?: string;
}

// ─── API ─────────────────────────────────────────────────────────────────────

/**
 * Obtiene los pedidos del productor autenticado (paginado).
 * GET /api/v1/orders/seller
 */
export async function fetchSellerOrders(
  params?: SellerOrdersParams,
): Promise<ApiResponse<{ orders: Order[]; total: number; page: number; limit: number }>> {
  try {
    const res = await gatewayClient.get<BackendSellerListResponse>('/orders/seller', {
      params: {
        ...(params?.page !== undefined ? { page: params.page } : {}),
        ...(params?.limit !== undefined ? { limit: params.limit } : {}),
        ...(params?.status ? { status: params.status } : {}),
        ...(params?.search ? { search: params.search } : {}),
        ...(params?.dateFrom ? { dateFrom: params.dateFrom } : {}),
        ...(params?.dateTo ? { dateTo: params.dateTo } : {}),
        ...(params?.minAmount !== undefined ? { minAmount: params.minAmount } : {}),
        ...(params?.maxAmount !== undefined ? { maxAmount: params.maxAmount } : {}),
      },
    });

    const orders = (res.items ?? []).map(mapBackendOrder);

    return {
      data: {
        orders,
        total: res.total,
        page: res.page,
        limit: res.limit,
      },
      status: 200,
    };
  } catch (err) {
    console.error('[orders] fetchSellerOrders', err);
    const message =
      err instanceof GatewayError ? err.message : 'Error al cargar pedidos';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

/**
 * Obtiene las estadísticas agregadas de pedidos del productor autenticado
 * (todos los estados, no limitadas a la página actual).
 * GET /api/v1/orders/seller/stats
 */
export async function fetchSellerOrderStats(): Promise<ApiResponse<OrderStats>> {
  try {
    const res = await gatewayClient.get<OrderStats>('/orders/seller/stats');
    return { data: res, status: 200 };
  } catch (err) {
    console.error('[orders] fetchSellerOrderStats', err);
    const message =
      err instanceof GatewayError ? err.message : 'Error al obtener estadísticas';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

/**
 * Obtiene el detalle de un pedido del productor por ID.
 * GET /api/v1/orders/seller/:id
 */
export async function fetchSellerOrderById(
  id: string,
): Promise<ApiResponse<Order>> {
  try {
    const res = await gatewayClient.get<BackendOrder>(`/orders/seller/${id}`);
    return { data: mapBackendOrder(res), status: 200 };
  } catch (err) {
    console.error('[orders] fetchSellerOrderById', err);
    if (err instanceof GatewayError) {
      if (err.status === 404) {
        return { error: 'Pedido no encontrado', status: 404 };
      }
      if (err.status === 403) {
        return { error: 'Acceso denegado al pedido', status: 403 };
      }
      return { error: err.message, status: err.status };
    }
    return { error: 'Error al cargar el pedido', status: 500 };
  }
}

/**
 * Obtiene todos los pedidos con filtros y paginación.
 * Delega a fetchSellerOrders.
 */
export async function fetchOrders(params?: {
  page?: number;
  limit?: number;
  filters?: OrderFilters;
}): Promise<ApiResponse<OrdersResponse>> {
  try {
    const [result, statsResult] = await Promise.all([
      fetchSellerOrders({
        page: params?.page,
        limit: params?.limit,
        status: params?.filters?.status,
        search: params?.filters?.search,
        dateFrom: params?.filters?.dateFrom?.toISOString(),
        dateTo: params?.filters?.dateTo?.toISOString(),
        minAmount: params?.filters?.minAmount,
        maxAmount: params?.filters?.maxAmount,
      }),
      fetchSellerOrderStats(),
    ]);

    if (result.error || !result.data) {
      return {
        error: result.error ?? 'Error al cargar pedidos',
        status: result.status,
      };
    }

    const { orders, total, page, limit } = result.data;
    const totalPages = limit > 0 ? Math.ceil(total / limit) : 1;

    // Si falla el endpoint de estadísticas, no debe romper la carga de
    // pedidos: se degrada a estadísticas en 0 y se loguea el error.
    if (statsResult.error || !statsResult.data) {
      console.error('[orders] fetchOrders: fetchSellerOrderStats falló', statsResult.error);
    }

    // `total` SIEMPRE se sobreescribe con el total de la paginación (fuente
    // única de verdad), nunca con el que devuelva el endpoint de stats.
    const stats: OrderStats = {
      ...(statsResult.data ?? EMPTY_STATS),
      total,
    };

    return {
      data: {
        orders,
        stats,
        total,
        page,
        limit,
        totalPages,
      },
      status: 200,
    };
  } catch (err) {
    console.error('[orders] fetchOrders', err);
    return { error: 'Error al cargar pedidos', status: 500 };
  }
}

/**
 * Obtiene un pedido por ID.
 * Delega a fetchSellerOrderById.
 */
export async function fetchOrderById(id: string): Promise<ApiResponse<Order>> {
  return fetchSellerOrderById(id);
}

/**
 * Obtiene URL de descarga prefirmada de la factura de un pedido del productor.
 * GET /api/v1/orders/seller/:id/invoice
 */
export async function fetchSellerOrderInvoice(
  id: string,
): Promise<ApiResponse<BackendInvoiceDownloadResponse>> {
  try {
    const res = await gatewayClient.get<BackendInvoiceDownloadResponse>(`/orders/seller/${id}/invoice`);
    return { data: res, status: 200 };
  } catch (err) {
    console.error('[orders] fetchSellerOrderInvoice', err);
    if (err instanceof GatewayError) {
      if (err.status === 404) {
        return { error: 'Factura no disponible para este pedido', status: 404 };
      }
      if (err.status === 403) {
        return { error: 'Acceso denegado a la factura', status: 403 };
      }
      return { error: err.message, status: err.status };
    }
    return { error: 'Error al obtener la factura del pedido', status: 500 };
  }
}

export interface OrderReturnItemInput {
  orderItemId: string;
  quantity: number;
}

/**
 * Actualiza el estado de un pedido del productor.
 * PATCH /api/v1/orders/seller/:id/status
 *
 * `items` es obligatorio en el backend cuando `status === 'returned'`
 * (decisión del humano, 2026-08-29: el productor marca ítems/cantidades
 * concretas, no un importe libre — ver SellerChangeStatusDto en
 * origen-master-microservices). Sin él, el backend responde 400.
 */
export async function updateOrderStatus(
  id: string,
  status: Order['status'],
  comment?: string,
  items?: OrderReturnItemInput[],
  shipment?: { carrier: string; trackingNumber?: string },
): Promise<ApiResponse<Order>> {
  try {
    const res = await gatewayClient.patch<BackendOrder>(
      `/orders/seller/${id}/status`,
      {
        status,
        ...(comment ? { comment } : {}),
        ...(items ? { items } : {}),
        ...(shipment ? { carrier: shipment.carrier, ...(shipment.trackingNumber ? { trackingNumber: shipment.trackingNumber } : {}) } : {}),
      },
    );
    return { data: mapBackendOrder(res), status: 200 };
  } catch (err) {
    console.error('[orders] updateOrderStatus', err);
    if (err instanceof GatewayError) {
      if (err.status === 404) {
        return { error: 'Pedido no encontrado', status: 404 };
      }
      return { error: err.message, status: err.status };
    }
    return { error: 'Error al actualizar el pedido', status: 500 };
  }
}

/**
 * El productor confirma que ha recibido la devolución sin tocar (`OK`) o reporta un problema (`ISSUE`, con motivo).
 * Sin esta confirmación, Origen no puede aprobar el reembolso al comprador.
 */
export async function confirmReturnReceived(
  id: string,
  payload: { outcome: 'OK' } | { outcome: 'ISSUE'; issue: string },
): Promise<ApiResponse<{ id: string; returnStep: string }>> {
  try {
    const res = await gatewayClient.post<{ id: string; returnStep: string }>(
      `/orders/seller/${id}/return-received`,
      payload,
    );
    return { data: res, status: 200 };
  } catch (err) {
    console.error('[orders] confirmReturnReceived', err);
    if (err instanceof GatewayError) return { error: err.message, status: err.status };
    return { error: 'No se pudo guardar la confirmación', status: 500 };
  }
}

/**
 * Obtiene estadísticas agregadas de pedidos del productor.
 * Usado por el Dashboard principal (use-dashboard-stats.ts).
 * Delega en fetchSellerOrderStats (endpoint de agregación del backend),
 * en vez de recalcular sobre un slice paginado de pedidos.
 */
export async function fetchOrderStats(): Promise<ApiResponse<OrderStats>> {
  return fetchSellerOrderStats();
}

// ─── FACTURAS ─────────────────────────────────────────────────────────────────

interface BackendInvoiceListItem {
  orderId: string;
  orderNumber: string;
  invoiceNumber: string;
  status: 'draft' | 'issued' | 'cancelled';
  issuedAt: string;
  hasPdf: boolean;
  total: number;
  refundedAmountCents?: number | null;
  creditNotes?: InvoiceCreditNote[];
}

/** Factura rectificativa de un reembolso (importe negativo en céntimos). */
export interface InvoiceCreditNote {
  creditNoteNumber: string;
  amountCents: number;
  issuedAt?: string;
  hasPdf: boolean;
}

interface BackendInvoiceListResponse {
  items: BackendInvoiceListItem[];
  total: number;
  page: number;
  limit: number;
}

export interface InvoiceListItem {
  orderId: string;
  orderNumber: string;
  invoiceNumber: string;
  status: 'draft' | 'issued' | 'cancelled';
  issuedAt?: string;
  hasPdf: boolean;
  total: number;
  /** Importe reembolsado del pedido en céntimos (null/ausente si no hay reembolso). */
  refundedAmountCents?: number | null;
  /** Rectificativas emitidas por reembolsos de este pedido. */
  creditNotes?: InvoiceCreditNote[];
}

/**
 * Obtiene el listado paginado de facturas de venta del productor autenticado.
 * GET /api/v1/orders/seller/invoices
 *
 * Incluye tanto facturas de pedidos de un único vendedor como la factura
 * propia del productor en pedidos multi-vendedor (una fila por pedido,
 * con el importe/factura de este productor únicamente).
 */
export async function fetchSellerInvoices(
  params?: InvoiceFilterParams,
): Promise<ApiResponse<{ invoices: InvoiceListItem[]; total: number; page: number; limit: number }>> {
  try {
    const res = await gatewayClient.get<BackendInvoiceListResponse>('/orders/seller/invoices', {
      params: {
        ...(params?.page !== undefined ? { page: params.page } : {}),
        ...(params?.limit !== undefined ? { limit: params.limit } : {}),
        ...(params?.search !== undefined ? { search: params.search } : {}),
        ...(params?.status !== undefined ? { status: params.status } : {}),
        ...(params?.dateFrom !== undefined ? { dateFrom: params.dateFrom } : {}),
        ...(params?.dateTo !== undefined ? { dateTo: params.dateTo } : {}),
      },
    });

    const invoices = (res.items ?? []).map((item) => ({
      orderId: item.orderId,
      orderNumber: item.orderNumber,
      invoiceNumber: item.invoiceNumber,
      status: item.status,
      issuedAt: item.issuedAt,
      hasPdf: item.hasPdf,
      total: item.total,
      refundedAmountCents: item.refundedAmountCents ?? null,
      creditNotes: item.creditNotes ?? [],
    }));

    return {
      data: {
        invoices,
        total: res.total,
        page: res.page,
        limit: res.limit,
      },
      status: 200,
    };
  } catch (err) {
    console.error('[orders] fetchSellerInvoices', err);
    const message =
      err instanceof GatewayError ? err.message : 'Error al cargar facturas';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

// ─── Cobros: cuenta atrás por pedido ──────────────────────────────────────────

interface BackendPayoutItem {
  orderId: string;
  orderNumber: string;
  deliveredAt: string | null;
  transferScheduledAt: string;
  /** Hasta cuándo puede el comprador abrir una disputa (entrega + plazo de disputa). */
  disputeDeadlineAt?: string | null;
  returnDeadlineAt?: string | null;
  netAmountCents: number;
  payoutFreeze?: PayoutFreeze;
}

interface BackendPayoutsResponse {
  items: BackendPayoutItem[];
  total: number;
  page: number;
  limit: number;
  /** Plazos vigentes de la política (los edita el admin): días desde la entrega. */
  payoutRetentionDays?: number;
  disputeWindowDays?: number;
  returnWindowDays?: number;
}

export interface SellerPayoutItem {
  orderId: string;
  orderNumber: string;
  deliveredAt: string | null;
  transferScheduledAt: string;
  disputeDeadlineAt: string | null;
  netAmount: number;
  /** Cobro retenido por disputa/devolución/contracargo: no sale hasta que se resuelva. */
  payoutFreeze?: PayoutFreeze;
}

/** Plazos que ve el productor: el pago sale N días tras la entrega y el comprador solo puede abrir disputa los primeros M. */
export interface PayoutPolicyDays {
  /** Días hasta el pago (el mismo para todo producto; nunca antes de cerrar disputa y desistimiento). */
  payoutRetentionDays: number;
  /** Disputa en pedidos solo de perecederos. */
  disputeWindowDays: number;
  /** Desistimiento (y disputa igualada) en pedidos con algún producto que lo admite. */
  returnWindowDays: number;
}

export const DEFAULT_PAYOUT_POLICY_DAYS: PayoutPolicyDays = {
  payoutRetentionDays: 15,
  disputeWindowDays: 5,
  returnWindowDays: 14,
};

/**
 * Obtiene el listado paginado de Transfers pendientes (aún no ejecutados)
 * por pedido del productor autenticado, para mostrar la cuenta atrás
 * concreta de cada cobro — no solo el mensaje general de "14 días tras la
 * entrega". Una fila por pedido (agrupa los items del mismo pedido) con el
 * importe real que se transferirá (subtotal - comisión + envío propio si
 * aplica - deuda pendiente si aplica), igual que el Transfer real que
 * ejecuta el backend.
 * GET /api/v1/orders/seller/payouts
 */
export async function fetchSellerPayouts(params?: {
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: SellerPayoutItem[]; total: number; page: number; limit: number } & PayoutPolicyDays>> {
  try {
    const res = await gatewayClient.get<BackendPayoutsResponse>('/orders/seller/payouts', {
      params: {
        ...(params?.page !== undefined ? { page: params.page } : {}),
        ...(params?.limit !== undefined ? { limit: params.limit } : {}),
      },
    });

    const items = (res.items ?? []).map((item) => ({
      orderId: item.orderId,
      orderNumber: item.orderNumber,
      deliveredAt: item.deliveredAt,
      transferScheduledAt: item.transferScheduledAt,
      disputeDeadlineAt: item.disputeDeadlineAt ?? null,
      netAmount: item.netAmountCents / 100,
      payoutFreeze: item.payoutFreeze,
    }));

    return {
      data: {
        items,
        total: res.total,
        page: res.page,
        limit: res.limit,
        payoutRetentionDays: res.payoutRetentionDays ?? DEFAULT_PAYOUT_POLICY_DAYS.payoutRetentionDays,
        disputeWindowDays: res.disputeWindowDays ?? DEFAULT_PAYOUT_POLICY_DAYS.disputeWindowDays,
        returnWindowDays: res.returnWindowDays ?? DEFAULT_PAYOUT_POLICY_DAYS.returnWindowDays,
      },
      status: 200,
    };
  } catch (err) {
    console.error('[orders] fetchSellerPayouts', err);
    const message =
      err instanceof GatewayError ? err.message : 'Error al cargar los cobros pendientes';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

// ─── Histórico de cobros (programado + ejecutado + revertido + reembolsado) ───

export type SellerPayoutHistoryStatus = 'scheduled' | 'executed' | 'reversed' | 'refunded';

interface BackendPayoutHistoryItem {
  orderId: string;
  orderNumber: string;
  createdAt: string;
  deliveredAt?: string | null;
  disputeDeadlineAt?: string | null;
  netAmountCents: number;
  status: SellerPayoutHistoryStatus;
  transferScheduledAt: string | null;
  transferExecutedAt: string | null;
  transferReversedAt: string | null;
  refundedAt: string | null;
  refundedAmountCents: number | null;
  payoutFreeze?: PayoutFreeze;
}

interface BackendPayoutHistoryResponse {
  items: BackendPayoutHistoryItem[];
  total: number;
  page: number;
  limit: number;
  payoutRetentionDays?: number;
  disputeWindowDays?: number;
}

export interface SellerPayoutHistoryItem {
  orderId: string;
  orderNumber: string;
  createdAt: string;
  deliveredAt?: string | null;
  /** Último día en que el comprador puede abrir una disputa (null si aún no se entregó). */
  disputeDeadlineAt?: string | null;
  netAmount: number;
  status: SellerPayoutHistoryStatus;
  transferScheduledAt: string | null;
  transferExecutedAt: string | null;
  transferReversedAt: string | null;
  refundedAt: string | null;
  refundedAmount: number | null;
  /** Cobro congelado (disputa/contracargo/devolución): se muestra en lugar de "Programado". */
  payoutFreeze?: PayoutFreeze;
}

/**
 * Histórico completo de cobros del productor (programado, ya ejecutado,
 * revertido o con pedido reembolsado) — a diferencia de fetchSellerPayouts()
 * (solo pendientes), aquí se incluye TODA la actividad de Transfer para la
 * sección "Historial de cobros" del dashboard.
 * GET /api/v1/orders/seller/payouts/history
 */
export async function fetchSellerPayoutHistory(params?: {
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: SellerPayoutHistoryItem[]; total: number; page: number; limit: number }>> {
  try {
    const res = await gatewayClient.get<BackendPayoutHistoryResponse>('/orders/seller/payouts/history', {
      params: {
        ...(params?.page !== undefined ? { page: params.page } : {}),
        ...(params?.limit !== undefined ? { limit: params.limit } : {}),
      },
    });

    const items = (res.items ?? []).map((item) => ({
      orderId: item.orderId,
      orderNumber: item.orderNumber,
      createdAt: item.createdAt,
      deliveredAt: item.deliveredAt ?? null,
      disputeDeadlineAt: item.disputeDeadlineAt ?? null,
      netAmount: item.netAmountCents / 100,
      status: item.status,
      transferScheduledAt: item.transferScheduledAt,
      transferExecutedAt: item.transferExecutedAt,
      transferReversedAt: item.transferReversedAt,
      refundedAt: item.refundedAt,
      refundedAmount: item.refundedAmountCents !== null ? item.refundedAmountCents / 100 : null,
      payoutFreeze: item.payoutFreeze,
    }));

    return {
      data: {
        items,
        total: res.total,
        page: res.page,
        limit: res.limit,
      },
      status: 200,
    };
  } catch (err) {
    console.error('[orders] fetchSellerPayoutHistory', err);
    const message =
      err instanceof GatewayError ? err.message : 'Error al cargar el histórico de cobros';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

// ─── Facturas de comisión mensuales ───────────────────────────────────────────

interface BackendCommissionInvoiceItem {
  id: string;
  period: string;
  invoiceNumber: string;
  status: 'draft' | 'issued' | 'cancelled';
  subtotal: number;
  vatAmount: number;
  total: number;
  orderCount: number;
  issuedAt: string | null;
}

interface BackendCommissionInvoicesResponse {
  items: BackendCommissionInvoiceItem[];
  total: number;
  page: number;
  limit: number;
}

export interface CommissionInvoiceItem {
  id: string;
  period: string;
  invoiceNumber: string;
  status: 'draft' | 'issued' | 'cancelled';
  subtotal: number;
  vatAmount: number;
  total: number;
  orderCount: number;
  issuedAt: string | null;
}

/**
 * Obtiene el listado paginado de facturas de comisión mensuales (Origen
 * al productor, Sección 4 de modelo-comision-facturacion-mensual-stripe)
 * del productor autenticado.
 * GET /api/v1/orders/seller/commission-invoices
 */
export async function fetchSellerCommissionInvoices(params?: {
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: CommissionInvoiceItem[]; total: number; page: number; limit: number }>> {
  try {
    const res = await gatewayClient.get<BackendCommissionInvoicesResponse>(
      '/orders/seller/commission-invoices',
      {
        params: {
          ...(params?.page !== undefined ? { page: params.page } : {}),
          ...(params?.limit !== undefined ? { limit: params.limit } : {}),
        },
      },
    );

    const items = (res.items ?? []).map((item) => ({
      id: item.id,
      period: item.period,
      invoiceNumber: item.invoiceNumber,
      status: item.status,
      subtotal: item.subtotal,
      vatAmount: item.vatAmount,
      total: item.total,
      orderCount: item.orderCount,
      issuedAt: item.issuedAt,
    }));

    return {
      data: {
        items,
        total: res.total,
        page: res.page,
        limit: res.limit,
      },
      status: 200,
    };
  } catch (err) {
    console.error('[orders] fetchSellerCommissionInvoices', err);
    const message =
      err instanceof GatewayError ? err.message : 'Error al cargar las facturas de comisión';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

// ─── Facturas de comisión rectificativas (reembolsos aprobados) ───────────────

/** Importes en negativo: la rectificativa resta comisión ya facturada ("por diferencias"). */
export interface CommissionCreditNoteItem {
  id: string;
  creditNoteNumber: string;
  period: string;
  orderNumber: string;
  originalInvoiceNumber: string;
  originalPeriod: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  reason: string | null;
  issuedAt: string;
}

/**
 * Listado paginado de facturas de comisión rectificativas del productor.
 * GET /api/v1/orders/seller/commission-credit-notes
 */
export async function fetchSellerCommissionCreditNotes(params?: {
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: CommissionCreditNoteItem[]; total: number; page: number; limit: number }>> {
  try {
    const res = await gatewayClient.get<{
      items: CommissionCreditNoteItem[];
      total: number;
      page: number;
      limit: number;
    }>('/orders/seller/commission-credit-notes', {
      params: {
        ...(params?.page !== undefined ? { page: params.page } : {}),
        ...(params?.limit !== undefined ? { limit: params.limit } : {}),
      },
    });

    return {
      data: { items: res.items ?? [], total: res.total, page: res.page, limit: res.limit },
      status: 200,
    };
  } catch (err) {
    console.error('[orders] fetchSellerCommissionCreditNotes', err);
    const message =
      err instanceof GatewayError ? err.message : 'Error al cargar las facturas rectificativas';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

// ─── Facturas de publicidad (reservas de puntos de publicidad) ───────────────

/** Factura de publicidad que Origen emite por una reserva pagada, o su rectificativa (importes en negativo) si se devolvió el importe. */
export interface AdInvoiceItem {
  id: string;
  kind: 'invoice' | 'credit-note';
  number: string;
  issuedAt: string;
  /** «Publicidad · Cabecera del catálogo»; en una rectificativa, el motivo. */
  description: string;
  /** «1 dic 2026 – 7 dic 2026 (7 días)»; vacío en una rectificativa. */
  periodLabel: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  /** Nº de la factura que rectifica (solo rectificativas). */
  originalNumber: string | null;
}

/** GET /api/v1/orders/seller/ad-invoices */
export async function fetchSellerAdInvoices(params?: {
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ items: AdInvoiceItem[]; total: number; page: number; limit: number }>> {
  try {
    const res = await gatewayClient.get<{ items: AdInvoiceItem[]; total: number; page: number; limit: number }>(
      '/orders/seller/ad-invoices',
      {
        params: {
          ...(params?.page !== undefined ? { page: params.page } : {}),
          ...(params?.limit !== undefined ? { limit: params.limit } : {}),
        },
      },
    );
    return { data: { items: res.items ?? [], total: res.total, page: res.page, limit: res.limit }, status: 200 };
  } catch (err) {
    console.error('[orders] fetchSellerAdInvoices', err);
    const message = err instanceof GatewayError ? err.message : 'Error al cargar las facturas de publicidad';
    return { error: message, status: err instanceof GatewayError ? err.status : 500 };
  }
}

/** Ruta de descarga del PDF de una factura (`invoice`) o rectificativa (`credit-note`) de publicidad. */
export const adInvoiceDownloadPath = (kind: AdInvoiceItem['kind'], id: string) =>
  `/api/v1/orders/seller/ad-invoices/${kind}/${id}/download`;

// ─── Facturas de compras de créditos de IA ───────────────────────────────────

export interface AiCreditInvoiceItem {
  id: string;
  /** Compra de créditos que factura. */
  purchaseId: string;
  number: string;
  issuedAt: string;
  credits: number;
  subtotal: number;
  vatAmount: number;
  total: number;
}

/** GET /api/v1/orders/seller/ai-credit-invoices */
export async function fetchSellerAiCreditInvoices(): Promise<ApiResponse<{ items: AiCreditInvoiceItem[]; total: number }>> {
  try {
    const res = await gatewayClient.get<{ items: AiCreditInvoiceItem[]; total: number }>('/orders/seller/ai-credit-invoices');
    return { data: { items: res.items ?? [], total: res.total ?? 0 }, status: 200 };
  } catch (err) {
    console.error('[orders] fetchSellerAiCreditInvoices', err);
    const message = err instanceof GatewayError ? err.message : 'Error al cargar las facturas de créditos de IA';
    return { error: message, status: err instanceof GatewayError ? err.status : 500 };
  }
}

/** Ruta de descarga del PDF de una factura de créditos de IA. */
export const aiCreditInvoiceDownloadPath = (id: string) => `/api/v1/orders/seller/ai-credit-invoices/${id}/download`;

// ─── Deudas y contracargos del productor (libro por pedido) ──────────────────

export type SellerDebtKind = 'REVERSAL_FAILED' | 'CHARGEBACK_LOST' | 'MANUAL' | 'STRIPE_FEE';
export type SellerDebtStatus = 'PENDING_REVIEW' | 'OPEN' | 'SETTLED' | 'WAIVED';

export interface SellerDebtEntry {
  id: string;
  orderId: string | null;
  orderNumber: string | null;
  kind: SellerDebtKind;
  status: SellerDebtStatus;
  /** Importe original (€). */
  amount: number;
  /** Lo que queda por compensar (€). */
  remaining: number;
  reason: string;
  createdAt: string;
  resolvedAt: string | null;
  /** Concepto del cargo en Stripe: «Disputa {id} · Pedido {nº} · {motivo}». */
  concept: string | null;
  disputeId: string | null;
  /** Cuándo se cobró de la cuenta de Stripe del productor. */
  chargedAt: string | null;
  /** Si el último intento de cobro falló (la deuda queda vencida). */
  chargeFailedAt: string | null;
}

interface BackendSellerDebtsResponse {
  data?: {
    entries?: Array<{
      id: string;
      orderId: string | null;
      orderNumber: string | null;
      kind: SellerDebtKind;
      status: SellerDebtStatus;
      amountCents: number;
      remainingCents: number;
      reason: string;
      createdAt: string;
      resolvedAt: string | null;
      concept?: string | null;
      disputeId?: string | null;
      chargedAt?: string | null;
      chargeFailedAt?: string | null;
    }>;
  };
}

/** GET /api/v1/orders/seller/debts — deudas y contracargos del productor con el pedido de origen. */
export async function fetchSellerDebts(): Promise<ApiResponse<SellerDebtEntry[]>> {
  try {
    const res = await gatewayClient.get<BackendSellerDebtsResponse>('/orders/seller/debts');
    const entries = (res.data?.entries ?? []).map((e) => ({
      id: e.id,
      orderId: e.orderId,
      orderNumber: e.orderNumber,
      kind: e.kind,
      status: e.status,
      amount: e.amountCents / 100,
      remaining: e.remainingCents / 100,
      reason: e.reason,
      createdAt: e.createdAt,
      resolvedAt: e.resolvedAt,
      concept: e.concept ?? null,
      disputeId: e.disputeId ?? null,
      chargedAt: e.chargedAt ?? null,
      chargeFailedAt: e.chargeFailedAt ?? null,
    }));
    return { data: entries, status: 200 };
  } catch (err) {
    return {
      error: err instanceof GatewayError ? err.message : 'No se pudieron cargar tus deudas',
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}
