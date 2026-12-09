/**
 * @file order.ts
 * @description Tipos para el sistema de pedidos
 */

export type OrderStatus =
  | 'pending'      // Pendiente de pago/confirmación
  | 'processing'   // Procesando/preparando
  | 'shipped'      // Enviado
  | 'delivered'    // Entregado
  | 'cancelled'    // Cancelado
  | 'returned'     // Devolución solicitada por el productor, pendiente de revisión del admin
  | 'refunded'     // Reembolsado
  | 'payment_error'; // El cobro se confirmó en Stripe pero el pedido no pudo confirmarse — visible también al productor (decisión del humano, 2026-09-25)

export type PaymentStatus = 
  | 'pending'      // Pendiente de pago
  | 'paid'         // Pagado
  | 'failed'       // Falló el pago
  | 'refunded';    // Reembolsado

export type ShippingStatus = 
  | 'pending'      // Pendiente de envío
  | 'processing'   // Preparando envío
  | 'shipped'      // En tránsito
  | 'delivered'    // Entregado
  | 'returned';    // Devuelto

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  productImage?: string;
  quantity: number;
  unitPrice: number;
  unit?: string;
  saleMode?: 'UNIT' | 'WEIGHT';
  pricePerKgCents?: number;
  totalPrice: number;
  discount?: number;
  /** Comisión de Origen sobre esta venta. `null`/`undefined` = sin snapshot capturado (pedido legado o productor sin Stripe Connect); `0` es un valor real (productor con Connect activo pero sin tarifa configurada aún). No conflacionar ambos casos en la UI. */
  commissionRate?: number | null;
  commissionAmount?: number | null;
  /** IVA (21%) sobre commissionAmount, retenido junto a la comisión en el Transfer al productor (petición del humano, 2026-10-22, caso ORG-2026-00071). Mismas reglas null/0 que commissionAmount. */
  commissionVatAmount?: number | null;
  /** Parte de este producto en la penalización por pedido pequeño de su cesta (€); 0/ausente si no aplicó. */
  smallBasketPenalty?: number | null;
  metadata?: Record<string, any>;
  /**
   * Variante del producto comprada (si el producto tiene variantes).
   * Snapshot tomado en el momento del pedido — ver `variantOptionsSummary`
   * para el texto legible (p. ej. "500 g, Rojo"). Ausente en productos sin
   * variantes (petición del humano, 2026-10-13).
   */
  variantId?: string;
  /** SKU de la variante comprada, generado por el backend. */
  variantSku?: string;
  /** Resumen legible de la combinación de opciones elegida, p. ej. "500 g, Rojo". */
  variantOptionsSummary?: string;
}

export interface OrderAddress {
  fullName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
  phone?: string;
  email?: string;
}

export interface OrderPayment {
  method: 'card' | 'other';
  status: PaymentStatus;
  transactionId?: string;
  amount: number;
  paidAt?: Date;
  metadata?: Record<string, any>;
}

export interface OrderShipping {
  method: string;
  carrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  status: ShippingStatus;
  estimatedDays?: number;
  estimatedDate?: Date;
  shippedAt?: Date;
  deliveredAt?: Date;
  cost: number;
  address: OrderAddress;
}

export interface OrderTimeline {
  id: string;
  status: OrderStatus;
  description: string;
  createdAt: Date;
  createdBy?: string;
  metadata?: Record<string, any>;
}

export interface OrderInvoice {
  id: string;
  invoiceNumber: string;
  status: 'draft' | 'issued' | 'cancelled';
  issuedAt?: Date;
  hasPdf: boolean;
}

/** Seguimiento del producto devuelto (solo en devoluciones pedidas por el comprador, estado «returned»). */
export type ReturnReceiptStep = 'AWAITING_SHIPMENT' | 'AWAITING_RECEIPT' | 'RECEIVED' | 'ISSUE';
export interface ReturnReceipt {
  step: ReturnReceiptStep;
  requestedAt: string;
  shippedAt: string | null;
  shippedNote: string | null;
  receivedAt: string | null;
  issue: string | null;
  /** Hasta cuándo debería enviar el producto el comprador. */
  shipDeadlineAt: string;
  /** Hasta cuándo debería confirmar el productor la recepción (una vez enviado). */
  confirmDeadlineAt: string | null;
}

export interface Order {
  /** Seguimiento de la devolución en curso (null/ausente si no hay o no la pidió el comprador). */
  returnReceipt?: ReturnReceipt | null;
  /** Solicitud de cancelación de un pedido pagado, pendiente de que Origen la apruebe (reembolso total) o la rechace. */
  cancelRequest?: { requestedAt: Date; reason: string | null; by?: 'BUYER' | 'SELLER' } | null;
  /** Prueba de envío (transportista y seguimiento); null/ausente si aún no se ha enviado. */
  shipment?: { shippedAt: Date | null; carrier: string; trackingNumber: string | null } | null;
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  couponCode?: string;

  items: OrderItem[];
  subtotal: number;
  discount?: number;
  shippingCost: number;
  tax?: number;
  total: number;
  /**
   * Importe neto que el productor va a ingresar por este pedido: subtotal de
   * SUS productos - comisión de Origen (nunca del envío) + su propio envío
   * si lo gestiona él (pedidos 'direct'). Mismo cálculo que el Transfer real
   * de Stripe Connect — decisión del humano, 2026-09-10. Distinto de `total`
   * (lo que paga el comprador).
   */
  sellerNetAmount?: number;
  /**
   * Penalización por pedido pequeño (€) que Origen retiene al productor porque los productos de la cesta no alcanzaron
   * el importe mínimo. Ya está descontada de `sellerNetAmount`; el comprador no paga nada extra. 0/ausente si no aplicó.
   */
  smallBasketPenalty?: number;
  /** Cobro congelado (disputa, contracargo o devolución pendiente), con motivo y desde cuándo. */
  payoutFreeze?: PayoutFreeze;
  /** Cuándo cobra el productor este pedido, ya redactado por el backend («Se pagará el 14 dic · 85,48 €»). */
  payoutOutlook?: PayoutOutlook;

  status: OrderStatus;
  payment: OrderPayment;
  shipping: OrderShipping;

  timeline: OrderTimeline[];
  notes?: string;
  invoice?: OrderInvoice;
  /** true si el pedido incluye productos de más de un productor (calculado en servidor sobre los items sin filtrar). */
  isMultiSeller?: boolean;

  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;

  metadata?: Record<string, any>;
}

export interface OrderStats {
  total: number;
  pending: number;
  processing: number;
  shipped: number;
  delivered: number;
  cancelled: number;
  refunded: number;
  totalRevenue: number;
  averageOrderValue: number;
  todayOrders: number;
  todayRevenue: number;
}

export interface OrdersResponse {
  orders: Order[];
  stats: OrderStats;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface OrderFilters {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  shippingStatus?: ShippingStatus;
  search?: string; // Buscar por número de pedido, cliente, email
  dateFrom?: Date;
  dateTo?: Date;
  minAmount?: number;
  maxAmount?: number;
  customerId?: string;
}
/** Estado de "cobro congelado" que devuelve el backend para un pedido del productor. */
export interface PayoutFreeze {
  frozen: boolean;
  reason: 'DISPUTE' | 'CHARGEBACK' | 'RETURN' | 'MANUAL' | null;
  reasonLabel: string | null;
  since: string | null;
  ref: string | null;
}

/** Estado del cobro de un pedido para el productor (calculado en el backend). */
export interface PayoutOutlook {
  state:
    | 'not_applicable'
    | 'waiting_delivery'
    | 'scheduled'
    | 'due'
    | 'frozen'
    | 'paid'
    | 'reversed'
    | 'refunded';
  date: string | null;
  label: string;
}
