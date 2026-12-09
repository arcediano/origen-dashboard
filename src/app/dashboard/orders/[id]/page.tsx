/**
 * @page OrderDetailPage
 * @description Página de detalle de pedido — experiencia app nativa
 */

'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { format, formatDistanceToNow, differenceInCalendarDays } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, Package, Truck, CheckCircle, Clock, XCircle, MapPin, CreditCard, Phone, Mail, ExternalLink, Info, FileText, ChevronDown, RotateCcw, Wallet, AlertTriangle, Snowflake, Download, CalendarClock } from 'lucide-react';

// Componentes UI
import {
  Avatar,
  Button, Badge,
  ActionBar,
  ProductImage,
  Alert,
  Textarea,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  CheckboxWithLabel,
  QuantitySelector,
  MobilePullRefresh,
  PageLoader,
  PageError,
  appShellPaddingClass,
  NAV_HEIGHT_MOBILE_DASHBOARD,
  toast,
} from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { ResponsiveSheet } from '@/components/shared/responsive-sheet';
import { ReturnAddressNotice, RETURN_ADDRESS_HREF } from '@/components/features/dashboard/components/return-address-notice';
import { HideBottomTabBar } from '@/components/shared/mobile/HideBottomTabBar';
import { fetchReturnWindowDays } from '@/lib/api/disputes';
import { OrderDisputeLink } from '@/components/orders/OrderDisputeLink';
import { ReturnReceiptCard } from '../components/ReturnReceiptCard';

// Hooks y API
import { fetchOrderById, fetchSellerOrderInvoice, updateOrderStatus } from '@/lib/api/orders';
import { CARRIER_OPTIONS, checkShipment } from '@/lib/orders/shipment';
import type { Order } from '@/types/order';

/**
 * Espejo de STATUSES_REQUIRING_PAYMENT en el backend
 * (origen-master-microservices/src/modules/orders/orders/orders.service.ts:45-49).
 * Debe mantenerse sincronizado a mano si el backend cambia esta lista — no
 * hay un paquete compartido de constantes entre repos. Usado para no
 * mostrar el botón de avance de estado cuando el backend lo va a rechazar
 * siempre por falta de pago confirmado (bugs-detalle-pedido-productor,
 * 2026-08-22).
 */
const STATUSES_REQUIRING_PAYMENT: Order['status'][] = ['processing', 'shipped', 'delivered'];

/** Plazo por defecto para solicitar una devolución (el real se lee de origen-admin → Plazos). */
const DEFAULT_RETURN_WINDOW_DAYS = 14;

const statusConfig: Record<Order['status'], {
  variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'leaf';
  label: string;
  icon: React.ElementType;
  color: string;
  bandBg: string;
  heroBorder: string;
}> = {
  pending: {
    variant: 'warning',
    label: 'Pendiente',
    icon: Clock,
    color: 'text-origen-bosque',
    bandBg: 'bg-origen-mandarina/10',
    heroBorder: 'border-origen-mandarina/30',
  },
  processing: {
    variant: 'info',
    label: 'Procesando',
    icon: Package,
    color: 'text-origen-pino',
    bandBg: 'bg-origen-pastel',
    heroBorder: 'border-origen-pradera/30',
  },
  shipped: {
    variant: 'info',
    label: 'Enviado',
    icon: Truck,
    color: 'text-origen-hoja',
    bandBg: 'bg-origen-pastel',
    heroBorder: 'border-origen-hoja/30',
  },
  delivered: {
    variant: 'success',
    label: 'Entregado',
    icon: CheckCircle,
    color: 'text-origen-bosque',
    bandBg: 'bg-origen-pastel',
    heroBorder: 'border-origen-bosque/20',
  },
  cancelled: {
    variant: 'danger',
    label: 'Cancelado',
    icon: XCircle,
    color: 'text-feedback-danger-text',
    bandBg: 'bg-feedback-danger-subtle',
    heroBorder: 'border-feedback-danger/30',
  },
  returned: {
    variant: 'warning',
    label: 'Devolución solicitada',
    icon: RotateCcw,
    color: 'text-origen-mandarina',
    bandBg: 'bg-origen-mandarina/10',
    heroBorder: 'border-origen-mandarina/30',
  },
  refunded: {
    variant: 'danger',
    label: 'Reembolsado',
    icon: XCircle,
    color: 'text-feedback-danger-text',
    bandBg: 'bg-feedback-danger-subtle',
    heroBorder: 'border-feedback-danger/30',
  },
  payment_error: {
    variant: 'danger',
    label: 'Error de pago',
    icon: AlertTriangle,
    color: 'text-feedback-danger-text',
    bandBg: 'bg-feedback-danger-subtle',
    heroBorder: 'border-feedback-danger/30',
  }
};

/**
 * Radio "app nativa" (28px) usado en todas las cards de esta pantalla —
 * mayor que el `rounded-2xl` (16px) estándar de `Card`/`AccordionCard` de
 * la librería, decisión deliberada de esta pantalla (ver docblock del
 * archivo). Centralizado aquí para no repetir el valor arbitrario
 * `rounded-[28px]` suelto en el archivo (B1, auditoria-diseno-2026-08-22.md).
 */
const NATIVE_CARD_RADIUS = 'rounded-[28px]';

// Animaciones de entrada
const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { type: 'spring' as const, stiffness: 300, damping: 28, delay: i * 0.08 },
  }),
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.07, delayChildren: 0.05 },
  },
};

/** Formato de moneda es-ES (coma decimal, espacio antes del símbolo), consistente con dashboard/products/[id]/page.tsx. */
function formatCurrency(value?: number | null): string {
  return value == null ? '—' : `${value.toFixed(2).replace('.', ',')} €`;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold text-text-subtle uppercase tracking-wider mb-3">
      {children}
    </p>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex justify-between items-start gap-4 py-2.5 border-b border-border-subtle last:border-0">
      <span className="text-sm text-text-subtle shrink-0">{label}</span>
      <span className="text-sm font-semibold text-foreground text-right">{value}</span>
    </div>
  );
}

function SectionAccordion({
  title, icon: Icon, defaultOpen = false, children, index = 0,
}: {
  title: string;
  icon: React.ElementType;
  defaultOpen?: boolean;
  children: React.ReactNode;
  index?: number;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <motion.div
      custom={index}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      className={cn(NATIVE_CARD_RADIUS, 'border border-border bg-surface-alt shadow-subtle overflow-hidden')}
    >
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-surface-alt/50 transition-colors"
        aria-expanded={open}
      >
        <div className="w-9 h-9 rounded-xl bg-origen-pastel flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-hoja-tinta" />
        </div>
        <span className="flex-1 text-sm font-semibold text-foreground">{title}</span>
        <ChevronDown className={cn('w-4 h-4 text-text-subtle transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div className="px-5 pb-5 pt-1 border-t border-border-subtle">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** La tasa llega como fracción decimal (0.12 = 12 %). */
function formatCommissionRate(rate: number): string {
  return `${Number((rate * 100).toFixed(2))}%`;
}

export default function OrderDetailPage() {
  const router = useRouter();
  const params = useParams();
  const orderId = params.id as string;

  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [returnWindowDays, setReturnWindowDays] = useState(DEFAULT_RETURN_WINDOW_DAYS);

  useEffect(() => {
    void fetchReturnWindowDays(DEFAULT_RETURN_WINDOW_DAYS).then(setReturnWindowDays);
  }, []);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [showStatusSheet, setShowStatusSheet] = useState(false);
  // Error del servidor al cambiar el estado: se muestra DENTRO de la hoja (un aviso flotante quedaba tapado por ella).
  const [statusError, setStatusError] = useState<string | null>(null);
  const [showCancelSheet, setShowCancelSheet]   = useState(false);
  const [showReturnSheet, setShowReturnSheet]   = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [carrierChoice, setCarrierChoice] = useState('');
  const [otherCarrier, setOtherCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipErrors, setShipErrors] = useState<{ carrier?: string; trackingNumber?: string }>({});
  // orderItemId -> cantidad a devolver (0/ausente = no seleccionado). El
  // backend exige al menos un ítem con cantidad > 0 cuando status === 'returned'.
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({});

  const isFirstLoad = useRef(true);

  useEffect(() => {
    loadOrder();
  }, [orderId]);

  const loadOrder = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetchOrderById(orderId);
      if (response.error) {
        setError(response.error);
      } else if (response.data) {
        setOrder(response.data);
      }
    } catch (err) {
      setError('Error al cargar el pedido');
    } finally {
      setIsLoading(false);
      isFirstLoad.current = false;
    }
  };

  /**
   * La respuesta del PATCH de estado no incluye el historial ni el desglose
   * económico: tras cambiar el estado se recarga el pedido completo en segundo
   * plano (sin spinner) para que "Historial del pedido" muestre el nuevo evento.
   */
  const refreshOrder = async () => {
    try {
      const response = await fetchOrderById(orderId);
      if (response.data) setOrder(response.data);
    } catch (err) {
      console.error('Error refrescando el pedido:', err);
    }
  };

  /** Pedido cobrado: pide a Origen cancelarlo (con motivo). El pedido no cambia hasta que lo aprueben. */
  const handleRequestCancel = async () => {
    if (!order || cancelReason.trim().length < 5) return;
    setUpdating(true);
    try {
      const response = await updateOrderStatus(order.id, 'cancelled', cancelReason.trim());
      if (response.data) {
        setOrder(response.data);
        setShowCancelSheet(false);
        setCancelReason('');
        toast({
          title: 'Solicitud enviada',
          description: 'Origen revisará la cancelación. Si la aprueba, se reembolsa al comprador y el pedido queda cancelado.',
          variant: 'success',
        });
        await refreshOrder();
      } else if (response.error) {
        toast({ title: 'No se pudo enviar la solicitud', description: response.error, variant: 'error' });
      }
    } catch {
      toast({ title: 'No se pudo enviar la solicitud', description: 'Inténtalo de nuevo en unos segundos.', variant: 'error' });
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateStatus = async (newStatus: Order['status']) => {
    if (!order) return;

    // «Enviado» exige la prueba de envío: transportista y nº de seguimiento (o reparto propio).
    let shipment: { carrier: string; trackingNumber?: string } | undefined;
    if (newStatus === 'shipped') {
      const checked = checkShipment({ carrierChoice, otherCarrier, trackingNumber });
      if (!checked.ok) {
        setShipErrors(checked.errors);
        return;
      }
      setShipErrors({});
      shipment = { carrier: checked.carrier, trackingNumber: checked.trackingNumber };
    }

    setUpdating(true);
    setStatusError(null);
    try {
      const response = await updateOrderStatus(order.id, newStatus, undefined, undefined, shipment);
      if (response.data) {
        setOrder(response.data);
        setShowStatusSheet(false);
        setShowCancelSheet(false);
        await refreshOrder();
      } else if (response.error) {
        // El backend rechaza el avance de estado (p.ej. pago aún no confirmado,
        // ver gate de pago en changeStatusBySeller). Antes este error se
        // tragaba silenciosamente; ahora se muestra al vendedor.
        setStatusError(response.error);
        toast({ title: 'No se pudo actualizar el pedido', description: response.error, variant: 'error' });
      }
    } catch (err) {
      console.error('Error actualizando estado:', err);
      setStatusError('Error al actualizar el pedido. Inténtalo de nuevo en unos segundos.');
      toast({ title: 'No se pudo actualizar el pedido', description: 'Error al actualizar el pedido', variant: 'error' });
    } finally {
      setUpdating(false);
    }
  };

  const returnItemsPayload = Object.entries(returnQuantities)
    .filter(([, quantity]) => quantity > 0)
    .map(([orderItemId, quantity]) => ({ orderItemId, quantity }));

  const handleRequestReturn = async () => {
    if (!order || !returnReason.trim() || returnItemsPayload.length === 0) return;

    setUpdating(true);
    try {
      const response = await updateOrderStatus(order.id, 'returned', returnReason.trim(), returnItemsPayload);
      if (response.data) {
        setOrder(response.data);
        setShowReturnSheet(false);
        setReturnReason('');
        setReturnQuantities({});
        await refreshOrder();
        toast({
          title: 'Devolución solicitada',
          description: 'El equipo de Origen la revisará en breve.',
          variant: 'success',
        });
      } else if (response.error) {
        toast({ title: 'No se pudo solicitar la devolución', description: response.error, variant: 'error' });
      }
    } catch (err) {
      console.error('Error solicitando devolución:', err);
      toast({ title: 'No se pudo solicitar la devolución', description: 'Error al solicitar la devolución', variant: 'error' });
    } finally {
      setUpdating(false);
    }
  };

  const handleDownloadInvoice = async () => {
    if (!order) return;

    setDownloadingInvoice(true);
    setInvoiceError(null);

    try {
      const response = await fetchSellerOrderInvoice(order.id);
      if (response.error || !response.data) {
        setInvoiceError(response.error ?? 'No se pudo obtener la factura');
        return;
      }

      if (!response.data.downloadUrl) {
        setInvoiceError('La factura aún no tiene PDF disponible');
        return;
      }

      window.open(response.data.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch {
      setInvoiceError('Error al descargar la factura');
    } finally {
      setDownloadingInvoice(false);
    }
  };

  if (isFirstLoad.current && isLoading) {
    return <PageLoader message="Cargando pedido..." className="animate-fade-in" />;
  }

  if (error || !order) {
    return (
      <PageError
        title="Error al cargar"
        message={error || 'Pedido no encontrado'}
        onRetry={loadOrder}
      />
    );
  }

  const status    = statusConfig[order.status];
  // Pedido ya cobrado: no se cancela directamente, se SOLICITA a Origen (que reembolsa al comprador si lo aprueba).
  // Un pedido enviado ya no se cancela (devolución o incidencia).
  const isPaidOrder = Boolean(order.payment.paidAt);
  const cancelRequested = Boolean(order.cancelRequest);
  const canCancel  = ['pending', 'processing'].includes(order.status) && !cancelRequested;
  const cancelLabel = isPaidOrder ? 'Solicitar cancelación' : 'Cancelar pedido';
  // Plazo (configurable) de días naturales desde la entrega para solicitar una
  // devolución (petición del humano, 2026-09-25/27) — el backend ya lo hace
  // cumplir como gate duro (changeStatusBySeller rechaza pasado el plazo);
  // esto solo refleja el mismo límite en la UI para no dejar que el
  // productor intente una solicitud que el backend va a rechazar sin más
  // contexto, y para mostrar la cuenta atrás mientras el plazo sigue abierto.
  const daysSinceDelivery = order.shipping.deliveredAt
    ? differenceInCalendarDays(new Date(), order.shipping.deliveredAt)
    : null;
  const returnWindowDaysLeft = daysSinceDelivery == null
    ? null
    : returnWindowDays - daysSinceDelivery;
  const returnWindowExpired = returnWindowDaysLeft != null && returnWindowDaysLeft <= 0;
  // Flujo híbrido de devoluciones (2026-08-29): el productor solo puede
  // SOLICITAR la devolución desde "delivered" — aprobarla/rechazarla (y
  // ejecutar el reembolso real) es exclusivo del admin.
  const canRequestReturn = order.status === 'delivered' && !returnWindowExpired;

  // Acción principal según estado
  // M3: con una solicitud de cancelación abierta el pedido queda bloqueado hasta que Origen la resuelva (el backend
  // también lo rechaza): no se ofrece avanzar el estado.
  const nextAction: { label: string; next: Order['status']; icon: React.ElementType } | null =
    cancelRequested ? null :
    order.status === 'pending'    ? { label: 'Marcar como procesando', next: 'processing', icon: Package } :
    order.status === 'processing' ? { label: 'Marcar como enviado',    next: 'shipped',    icon: Truck   } :
    order.status === 'shipped'    ? { label: 'Marcar como entregado',  next: 'delivered',  icon: CheckCircle } :
    null;

  // "delivered" ya NO es terminal: sigue mostrando la card de "Gestión del
  // pedido" (con la acción de solicitar devolución) en vez del mensaje fijo
  // de pedido completado.
  // 'payment_error' se trata como terminal aquí: no hay ninguna acción que
  // el productor pueda tomar (la incidencia de cobro la gestiona el equipo
  // de Origen) — mismo criterio que cancelled/refunded/returned, muestra el
  // mensaje fijo en vez de la card de "Gestión del pedido".
  const isTerminal = ['cancelled', 'refunded', 'returned', 'payment_error'].includes(order.status);
  const isMultiSeller = order.isMultiSeller === true;
  const isPaymentUnconfirmed =
    !!nextAction &&
    STATUSES_REQUIRING_PAYMENT.includes(nextAction.next) &&
    !order.payment.paidAt;

  /**
   * M2 (auditoria-diseno-2026-08-22.md): en móvil, el `ActionBar` fijo
   * inferior ya cubre exactamente esta misma acción bajo la misma
   * condición (ver render de `ActionBar` más abajo) — mostrar también los
   * botones dentro de la card "Gestión del pedido" duplica el CTA en
   * pantalla. Solo se oculta la card en móvil cuando su contenido sería
   * 100% redundante con el ActionBar; en el resto de casos (multi-vendedor,
   * pago sin confirmar) la card aporta información que el ActionBar no
   * muestra y se mantiene visible en todos los tamaños.
   */
  const managementActionsDuplicateActionBar = !isMultiSeller && !!nextAction && !isPaymentUnconfirmed;

  // Desglose de la comisión retenida al productor (suma de los snapshots por ítem).
  const itemsWithCommission = order.items.filter((item) => item.commissionAmount != null);
  const hasCommissionBreakdown = itemsWithCommission.length > 0;
  const commissionTotal = itemsWithCommission.reduce((sum, item) => sum + (item.commissionAmount ?? 0), 0);
  const commissionVatTotal = itemsWithCommission.reduce((sum, item) => sum + (item.commissionVatAmount ?? 0), 0);
  const commissionRates = Array.from(new Set(
    itemsWithCommission.map((item) => item.commissionRate).filter((rate): rate is number => rate != null),
  ));
  const commissionRateLabel = commissionRates.length === 1 ? formatCommissionRate(commissionRates[0]) : null;
  // Penalización por pedido pequeño: importe fijo que Origen retiene al productor porque los productos del pedido no
  // alcanzan el mínimo (el comprador no paga nada extra). Ya viene descontada de sellerNetAmount.
  const smallBasketPenalty = order.smallBasketPenalty ?? 0;
  const deductedAmount = order.sellerNetAmount != null ? order.total - order.sellerNetAmount : null;
  // Lo descontado solo por comisión + IVA (sin la penalización), para que cada fila del desglose cuadre.
  const commissionDeductedAmount = deductedAmount != null ? deductedAmount - smallBasketPenalty : null;

  const handleRefresh = async () => { await loadOrder(); };

  return (
    <MobilePullRefresh onRefresh={handleRefresh}>
      <>
        {/* Cabecera */}
        <PageHeader
          title={`Pedido ${order.orderNumber}`}
          description={format(order.createdAt, "dd 'de' MMMM 'de' yyyy", { locale: es })}
          badgeIcon={ShoppingBag}
          badgeText={status.label}
          tooltip="Detalle del pedido"
          tooltipDetailed="Información completa del pedido, productos y seguimiento."
          showBackButton
          onBack={() => router.back()}
          actions={
            order.invoice?.hasPdf ? (
              <div className="hidden lg:flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<FileText className="w-4 h-4" />}
                  onClick={handleDownloadInvoice}
                  loading={downloadingInvoice}
                  disabled={downloadingInvoice}
                >
                  Descargar factura
                </Button>
              </div>
            ) : undefined
          }
        />

        <motion.div
          initial="hidden"
          animate="visible"
          variants={containerVariants}
          className={cn(
            'container mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pb-10',
            nextAction ? appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 36) : 'pb-6'
          )}
        >
          <OrderDisputeLink orderId={orderId} />
          {order.status === 'processing' && <ReturnAddressNotice className="mb-4" />}

          <div className="flex flex-col lg:grid lg:grid-cols-12 lg:gap-6">

            {/* ══ SIDEBAR ══ Izquierda en desktop, primero en móvil */}
            <div className="lg:col-span-5 flex flex-col gap-4 mb-4 lg:mb-0">

              {/* ── Hero card del pedido — siempre visible (mobile + desktop) ── */}
              <motion.div custom={0} variants={cardVariants}>
                <div className={cn(NATIVE_CARD_RADIUS, 'border border-origen-pradera/25 bg-surface-alt p-4 sm:p-5 shadow-sm')}>
                  {/* Icono de estado + badge — el número de pedido y su fecha
                      exacta ya viven en PageHeader (title/description); no se
                      repiten aquí (M1, viola R26 si se duplican). Se muestra
                      en su lugar la fecha relativa, dato que PageHeader no
                      ofrece. */}
                  <div className="flex items-start gap-3 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-origen-pastel flex items-center justify-center shrink-0">
                      <status.icon className={cn('w-5 h-5', status.color)} />
                    </div>
                    <div className="flex-1 min-w-0 pt-0.5">
                      <div className="mb-1.5">
                        <Badge variant={status.variant} size="sm">{status.label}</Badge>
                      </div>
                      <p className="text-xs text-text-subtle">
                        {formatDistanceToNow(order.createdAt, { addSuffix: true, locale: es })}
                      </p>
                    </div>
                  </div>
                  {/* Total + método de pago */}
                  <div className="flex items-end justify-between pt-3 border-t border-border-subtle">
                    <div>
                      <p className="text-[10px] font-semibold text-text-subtle uppercase tracking-wider leading-none mb-1">Total</p>
                      <p className={cn('text-2xl font-extrabold tabular-nums leading-none', status.color)}>
                        {formatCurrency(order.total)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-3.5 h-3.5 text-text-subtle shrink-0" />
                      <span className="text-xs text-text-subtle capitalize">{order.payment.method}</span>
                      <Badge variant={order.payment.status === 'paid' ? 'success' : 'warning'} size="xs">
                        {order.payment.status === 'paid' ? 'Pagado' : 'Pendiente'}
                      </Badge>
                    </div>
                  </div>
                </div>
              </motion.div>

              {order.shipment && (
                <motion.div custom={1} variants={cardVariants}>
                  <div className={cn(NATIVE_CARD_RADIUS, 'flex items-start gap-3 border border-border bg-surface-alt shadow-subtle p-4')} data-testid="shipment-info">
                    <Truck className="w-4 h-4 text-origen-pino shrink-0 mt-0.5" aria-hidden />
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-origen-bosque">Envío</p>
                      <p className="text-xs text-text-subtle">
                        {order.shipment.carrier}
                        {order.shipment.trackingNumber ? ` · Seguimiento ${order.shipment.trackingNumber}` : ''}
                        {order.shipment.shippedAt ? ` · Enviado el ${format(order.shipment.shippedAt, 'dd MMM yyyy', { locale: es })}` : ''}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ── Solicitud de cancelación pendiente (visible también en móvil, donde la tarjeta de gestión se oculta) ── */}
              {cancelRequested && order.cancelRequest && (
                <motion.div custom={1} variants={cardVariants}>
                  <div
                    role="status"
                    data-testid="cancel-request-notice"
                    className={cn(NATIVE_CARD_RADIUS, 'flex items-start gap-3 border border-border bg-surface-alt shadow-subtle p-4')}
                  >
                    <Info className="w-4 h-4 text-origen-pino shrink-0 mt-0.5" aria-hidden />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-origen-bosque">
                        {order.cancelRequest.by === 'BUYER' ? 'El comprador ha solicitado cancelar este pedido' : 'Cancelación solicitada'}
                      </p>
                      <p className="text-xs text-text-subtle leading-relaxed">
                        {order.cancelRequest.reason ? <>Motivo: «{order.cancelRequest.reason}». </> : null}
                        {order.cancelRequest.by === 'BUYER'
                          ? 'No lo envíes ni cambies su estado: Origen lo está gestionando. Si lo aprueba, se reembolsa al comprador y el pedido queda cancelado; si no, te avisaremos para que lo prepares y lo envíes.'
                          : 'Origen la está revisando: si la aprueba, se reembolsa al comprador y el pedido queda cancelado; si no, deberás prepararlo y enviarlo.'}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ── Gestión del pedido ──
                  M2: oculta en móvil cuando su contenido sería 100%
                  redundante con el ActionBar fijo inferior (ver comentario
                  de managementActionsDuplicateActionBar). En los demás
                  casos (multi-vendedor, pago sin confirmar) se mantiene
                  visible en todos los tamaños: no hay ActionBar equivalente
                  con esa información. */}
              {!isTerminal ? (
                <motion.div
                  custom={1}
                  variants={cardVariants}
                  className={cn(managementActionsDuplicateActionBar && 'hidden lg:block')}
                >
                  <div className={cn(NATIVE_CARD_RADIUS, 'border border-border bg-surface-alt shadow-subtle p-4 sm:p-5 space-y-2')}>
                    <SectionLabel>Gestión del pedido</SectionLabel>
                    {isMultiSeller ? (
                      <div className="flex items-start gap-2 rounded-xl bg-origen-nube border border-dashed border-origen-bosque/20 px-3 py-2.5">
                        <Info className="w-4 h-4 text-origen-pino shrink-0 mt-0.5" aria-hidden />
                        <p className="text-xs text-text-subtle leading-relaxed">
                          Este pedido incluye productos de varios productores. La gestión del estado, incluida la cancelación, se coordina de forma centralizada y no está disponible desde el panel de un productor individual.
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {nextAction && (
                          isPaymentUnconfirmed ? (
                            <div className="flex basis-full items-start gap-2 rounded-xl bg-origen-nube border border-dashed border-origen-bosque/20 px-3 py-2.5">
                              <Info className="w-4 h-4 text-origen-pino shrink-0 mt-0.5" aria-hidden />
                              <p className="text-xs text-text-subtle leading-relaxed">
                                El pago de este pedido aún no se ha confirmado. Podrás avanzar su estado en cuanto se confirme el cobro.
                              </p>
                            </div>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              leftIcon={<nextAction.icon className="w-4 h-4" />}
                              onClick={() => (nextAction.next === 'shipped' ? setShowStatusSheet(true) : handleUpdateStatus(nextAction.next))}
                              loading={updating}
                              loadingText="Actualizando..."
                            >
                              {nextAction.label}
                            </Button>
                          )
                        )}
                        {canCancel && (
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<XCircle className="w-4 h-4" />}
                            onClick={() => setShowCancelSheet(true)}
                            disabled={updating}
                            className="border-feedback-danger-text/30 text-feedback-danger-text hover:bg-feedback-danger-subtle"
                          >
                            {cancelLabel}
                          </Button>
                        )}
                        {canRequestReturn && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              leftIcon={<RotateCcw className="w-4 h-4" />}
                              onClick={() => setShowReturnSheet(true)}
                              disabled={updating}
                              className={TINTED_BUTTON}
                            >
                              Solicitar devolución
                            </Button>
                            {returnWindowDaysLeft != null && (
                              <p className="basis-full text-[11px] text-text-subtle">
                                {returnWindowDaysLeft === 1
                                  ? 'Queda 1 día para solicitar una devolución'
                                  : `Quedan ${returnWindowDaysLeft} días para solicitar una devolución`}
                              </p>
                            )}
                          </>
                        )}
                        {order.status === 'delivered' && returnWindowExpired && (
                          <div className="flex basis-full items-start gap-2 rounded-xl bg-origen-nube border border-dashed border-origen-bosque/20 px-3 py-2.5">
                            <Info className="w-4 h-4 text-origen-pino shrink-0 mt-0.5" aria-hidden />
                            <p className="text-xs text-text-subtle leading-relaxed">
                              El plazo de {returnWindowDays} días naturales desde la entrega para solicitar una devolución ya ha vencido.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : order.status === 'returned' && order.returnReceipt ? (
                <motion.div custom={1} variants={cardVariants}>
                  <ReturnReceiptCard orderId={order.id} receipt={order.returnReceipt} onChanged={refreshOrder} />
                </motion.div>
              ) : (
                <motion.div custom={1} variants={cardVariants}>
                  <div className={cn(NATIVE_CARD_RADIUS, 'border border-border bg-surface-alt shadow-subtle p-4')}>
                    <p className="text-xs text-text-subtle flex items-center gap-2">
                      {order.status === 'payment_error' ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-feedback-danger-text" aria-hidden />
                      ) : (
                        <Info className="w-3.5 h-3.5 shrink-0" />
                      )}
                      {order.status === 'returned' ? 'Devolución solicitada — el equipo de Origen la está revisando.' :
                       order.status === 'cancelled' ? 'Este pedido fue cancelado.' :
                       order.status === 'payment_error' ? 'Hubo un problema al confirmar el pago de este pedido. El equipo de Origen está revisando la incidencia — te avisaremos si necesitamos algo de tu parte.' :
                       'Este pedido fue reembolsado.'}
                    </p>
                  </div>
                </motion.div>
              )}

              {/* ── Cliente ── (acordeón)
                  M4: cerrado por defecto (antes defaultOpen) — reduce el
                  scroll antes de llegar a "Artículos del pedido" en móvil y
                  unifica el comportamiento con "Pago y factura"/"Historial",
                  que ya empezaban cerrados. */}
              <SectionAccordion title="Cliente" icon={Mail} index={2}>
                <div className="flex items-center gap-3 mb-3">
                  <Avatar
                    size="sm"
                    fallback={
                      <span className="font-bold text-origen-bosque">
                        {order.customerName.split(' ').map((n: string) => n[0]).slice(0, 2).join('')}
                      </span>
                    }
                  />
                  <p className="text-sm font-semibold text-foreground leading-tight">{order.customerName}</p>
                </div>
                <div className="space-y-1.5">
                  {order.customerEmail && (
                    <a href={`mailto:${order.customerEmail}`} className="flex items-center gap-2 text-xs text-text-subtle hover:text-origen-pradera transition-colors">
                      <Mail className="w-3.5 h-3.5 shrink-0 text-hoja-tinta" />
                      {order.customerEmail}
                    </a>
                  )}
                  {order.customerPhone && (
                    <a href={`tel:${order.customerPhone}`} className="flex items-center gap-2 text-xs text-text-subtle hover:text-origen-pradera transition-colors">
                      <Phone className="w-3.5 h-3.5 shrink-0 text-hoja-tinta" />
                      {order.customerPhone}
                    </a>
                  )}
                  {!order.customerEmail && !order.customerPhone && (
                    <p className="text-xs text-text-disabled">Sin datos de contacto adicionales.</p>
                  )}
                </div>
              </SectionAccordion>

              {/* ── Pago y factura ── (acordeón) */}
              <SectionAccordion title="Pago y factura" icon={CreditCard} index={3}>
                <div>
                  <InfoRow label="Método" value={<span className="capitalize">{order.payment.method}</span>} />
                  <InfoRow label="Estado" value={
                    <Badge variant={order.payment.status === 'paid' ? 'success' : 'warning'} size="xs">
                      {order.payment.status === 'paid' ? 'Pagado' : 'Pendiente'}
                    </Badge>
                  } />
                  {order.payment.paidAt && (
                    <InfoRow label="Fecha de pago" value={format(order.payment.paidAt, 'dd MMM yyyy', { locale: es })} />
                  )}
                </div>

                {/* Tres estados de factura */}
                {order.invoice ? (
                  <div className="mt-4 rounded-2xl border border-border-subtle bg-origen-nube p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-origen-pastel flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-hoja-tinta" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-text-subtle">Factura</p>
                        <p className="text-sm font-semibold text-foreground break-all">{order.invoice.invoiceNumber}</p>
                      </div>
                      <Badge variant={order.invoice.status === 'issued' ? 'success' : 'warning'} size="xs">
                        {order.invoice.status === 'issued' ? 'Emitida' : 'Borrador'}
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      size="md"
                      className={cn(TINTED_BUTTON, 'mt-3 w-full')}
                      leftIcon={<Download className="w-4 h-4" />}
                      onClick={handleDownloadInvoice}
                      loading={downloadingInvoice}
                      disabled={!order.invoice.hasPdf || downloadingInvoice}
                    >
                      {order.invoice.hasPdf ? 'Descargar factura (PDF)' : 'Factura sin PDF'}
                    </Button>
                    {invoiceError && (
                      <p className="mt-2 text-xs text-feedback-danger-text">{invoiceError}</p>
                    )}
                  </div>
                ) : (() => {
                  // isMultiSeller viene calculado desde el servidor sobre el pedido
                  // completo (order.items aquí ya está filtrado a solo los productos
                  // de este vendedor, así que nunca se podría derivar correctamente
                  // en el cliente contando nada dentro de ese array).
                  const isMultiSeller = order.isMultiSeller === true;

                  return isMultiSeller ? (
                    <div className="mt-3 pt-3 border-t border-border-subtle">
                      <div className="flex items-start gap-2 rounded-xl bg-origen-nube border border-dashed border-origen-bosque/20 px-3 py-2.5">
                        <Info className="w-4 h-4 text-origen-pino shrink-0 mt-0.5" aria-hidden />
                        <p className="text-xs text-text-subtle leading-relaxed">
                          La factura de este productor para este pedido está en proceso de generación. Vuelve a comprobarlo en unos minutos.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 pt-3 border-t border-border-subtle">
                      <p className="text-xs text-text-subtle">Factura aún no disponible.</p>
                    </div>
                  );
                })()}
              </SectionAccordion>

              {/* ── Envío ── (acordeón) — M4: cerrado por defecto, ver nota en "Cliente" */}
              <SectionAccordion title="Dirección de envío" icon={MapPin} index={4}>
                {/* Bloque apilado y alineado a la izquierda: destinatario, dirección en
                    líneas legibles y contacto como enlaces. Antes eran dos columnas con la
                    dirección alineada a la derecha, difícil de leer y de copiar. */}
                <div className="space-y-4 pt-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-text-subtle">Destinatario</p>
                    <p className="mt-0.5 text-base font-semibold text-foreground">{order.shipping.address.fullName}</p>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-text-subtle">Dirección</p>
                    <address className="mt-1.5 rounded-2xl border border-border-subtle bg-origen-nube p-4 text-sm not-italic leading-relaxed text-foreground">
                      <p className="font-medium">{order.shipping.address.addressLine1}</p>
                      {order.shipping.address.addressLine2 && <p>{order.shipping.address.addressLine2}</p>}
                      <p>
                        {order.shipping.address.postalCode} {order.shipping.address.city}
                        {order.shipping.address.state && `, ${order.shipping.address.state}`}
                      </p>
                      {order.shipping.address.country && (
                        <p className="text-text-subtle">{order.shipping.address.country}</p>
                      )}
                    </address>
                  </div>

                  {(order.shipping.address.phone || order.shipping.address.email) && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-text-subtle">Contacto</p>
                      <div className="mt-1.5 space-y-1.5">
                        {order.shipping.address.phone && (
                          <a
                            href={`tel:${order.shipping.address.phone}`}
                            className="flex items-center gap-2.5 rounded-xl px-1 py-1.5 text-sm font-medium text-hoja-tinta hover:underline"
                          >
                            <Phone className="w-4 h-4 shrink-0" aria-hidden />
                            {order.shipping.address.phone}
                          </a>
                        )}
                        {order.shipping.address.email && (
                          <a
                            href={`mailto:${order.shipping.address.email}`}
                            className="flex items-center gap-2.5 rounded-xl px-1 py-1.5 text-sm font-medium text-hoja-tinta hover:underline break-all"
                          >
                            <Mail className="w-4 h-4 shrink-0" aria-hidden />
                            {order.shipping.address.email}
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {order.shipping.trackingNumber && (
                  <div className="pt-3 border-t border-border-subtle space-y-1.5">
                    <InfoRow
                      label="Nº seguimiento"
                      value={<span className="font-mono">{order.shipping.trackingNumber}</span>}
                    />
                    {order.shipping.trackingUrl && (
                      <a
                        href={order.shipping.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-hoja-tinta hover:underline"
                      >
                        Seguir envío <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </SectionAccordion>
            </div>

            {/* ══ CONTENIDO PRINCIPAL ══ Derecha en desktop, segundo en móvil */}
            <div className="lg:col-span-7 flex flex-col gap-4">

              {/* ── Artículos del pedido ── */}
              <motion.div custom={1} variants={cardVariants} className={cn(NATIVE_CARD_RADIUS, 'border border-border bg-surface-alt shadow-subtle overflow-hidden')}>
                <div className="px-5 py-3.5 border-b border-border-subtle flex items-center gap-2">
                  <Package className="w-4 h-4 text-hoja-tinta" />
                  <span className="text-sm font-semibold text-foreground">Artículos del pedido</span>
                  <span className="ml-auto text-xs text-text-subtle">{order.items.length} artículo{order.items.length !== 1 ? 's' : ''}</span>
                </div>

                <div className="divide-y divide-border-subtle">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 px-5 py-4">
                      <div className="w-14 h-14 rounded-2xl bg-origen-crema/60 shrink-0 border border-border-subtle overflow-hidden">
                        <ProductImage
                          src={item.productImage}
                          alt={item.productName}
                          fallback={<Package className="w-6 h-6 text-text-disabled" />}
                        />
                      </div>
                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground leading-tight truncate">{item.productName}</p>
                        {/* Variante comprada (p. ej. "500 g, Rojo") — sin esto, dos
                            variantes del mismo producto en el pedido serían
                            indistinguibles (mismo nombre e imagen). */}
                        {item.variantOptionsSummary && (
                          <p className="text-xs text-hoja-tinta font-medium mt-0.5">{item.variantOptionsSummary}</p>
                        )}
                        <p className="text-xs text-text-subtle mt-0.5">
                          {item.saleMode === 'WEIGHT'
                            ? `${item.quantity} g × ${formatCurrency((item.pricePerKgCents ?? Math.round(item.unitPrice * 100)) / 100)}/kg`
                            : `${item.quantity} × ${formatCurrency(item.unitPrice)}`}
                          {item.discount && <span className="text-hoja-tinta ml-1.5">−{item.discount}%</span>}
                        </p>
                        {/* commissionRate == null (no !== undefined) porque el backend distingue
                            "sin snapshot capturado" (null, pedido legado o sin Stripe Connect) de
                            "comisión 0% real" (0, snapshot capturado con tarifa aún no configurada) —
                            solo el primer caso omite la línea; ambigüedad reportada en
                            bugs-detalle-pedido-comprador, 2026-08-28. */}
                        {item.commissionRate != null && (
                          <p className="text-sm text-text-subtle mt-1">
                            Comisión de Origen: {formatCommissionRate(item.commissionRate)}
                            {item.commissionAmount != null && ` (${formatCurrency(item.commissionAmount)})`}
                            {/* IVA de la comisión mostrado como línea separada, no
                                sumado en una única cifra -- petición del humano
                                (2026-10-22, caso ORG-2026-00071): debe figurar
                                claramente que lo retenido es "comisión + IVA". */}
                            {item.commissionVatAmount != null && (
                              <> + IVA ({formatCurrency(item.commissionVatAmount)})</>
                            )}
                          </p>
                        )}
                        {(item.smallBasketPenalty ?? 0) > 0 && (
                          <p className="text-sm text-feedback-warning-text mt-1" data-testid="item-small-basket-penalty">
                            Penalización por pedido pequeño: −{formatCurrency(item.smallBasketPenalty ?? 0)}
                          </p>
                        )}
                      </div>
                      {/* Precio */}
                      <p className="text-sm font-bold text-foreground shrink-0 tabular-nums">{formatCurrency(item.totalPrice)}</p>
                    </div>
                  ))}
                </div>

                {/* Resumen de precios */}
                <div className="px-5 py-4 bg-origen-nube border-t border-border-subtle space-y-1.5">
                  <div className="flex justify-between text-xs text-text-subtle">
                    <span>Subtotal</span>
                    <span className="font-medium text-foreground">{formatCurrency(order.subtotal)}</span>
                  </div>
                  {order.couponCode && (
                    <div className="flex justify-between text-xs text-text-subtle">
                      <span>Cupón</span>
                      <span className="font-medium text-hoja-tinta">{order.couponCode}</span>
                    </div>
                  )}
                  {order.discount && (
                    <div className="flex justify-between text-xs text-text-subtle">
                      <span>Descuento</span>
                      <span className="font-medium text-hoja-tinta">−{formatCurrency(order.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs text-text-subtle">
                    <span>Gastos de envío</span>
                    <span className="font-medium text-foreground">{formatCurrency(order.shipping.cost)}</span>
                  </div>
                  {order.tax && (
                    <div className="flex justify-between text-xs text-text-subtle">
                      <span>IVA</span>
                      <span className="font-medium text-foreground">{formatCurrency(order.tax)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-border-subtle">
                    <span className="text-foreground">Total</span>
                    <span className="text-foreground tabular-nums">{formatCurrency(order.total)}</span>
                  </div>
                </div>

                {/* Importe neto a recibir — deliberadamente separado del
                    "Total" de arriba (lo que paga el comprador) con su
                    propio bloque, color y borde, para que nunca se
                    confundan. Decisión del humano (2026-09-10): en pedidos
                    con envío propio del productor, el envío se suma
                    íntegro a este importe; la comisión de Origen se
                    descuenta solo de los productos, nunca del envío. */}
                {order.payoutFreeze?.frozen && (
                  <div
                    role="status"
                    className="mx-5 mb-3 flex items-start gap-3 rounded-2xl border border-amber-200 bg-feedback-warning-subtle px-4 py-3"
                  >
                    <Snowflake className="mt-0.5 h-4 w-4 shrink-0 text-feedback-warning-text" aria-hidden="true" />
                    <div className="min-w-0 text-xs leading-relaxed text-feedback-warning-text">
                      <p className="text-sm font-semibold">Cobro congelado temporalmente</p>
                      <p className="mt-0.5">
                        Motivo: {order.payoutFreeze.reasonLabel ?? 'incidencia abierta'}
                        {order.payoutFreeze.since
                          ? ` · desde el ${format(new Date(order.payoutFreeze.since), "d 'de' MMMM 'de' yyyy", { locale: es })}`
                          : ''}
                        .
                      </p>
                      <p className="mt-1">
                        No tienes que hacer nada: el importe se liberará o se ajustará
                        automáticamente cuando se resuelva y te avisaremos por notificación.
                      </p>
                    </div>
                  </div>
                )}

                {order.sellerNetAmount != null && (
                  <div className="mx-5 mb-4 rounded-2xl border border-origen-pradera bg-linear-to-b from-white to-origen-crema px-4 py-4">
                    {/* Desglose de lo descontado al productor (comisión + IVA de la comisión),
                        en tamaño legible: petición del humano (2026-11-26). order.total aquí
                        ya es el total propio del productor, no el global del pedido. */}
                    {deductedAmount != null && deductedAmount > 0 && (
                      <dl className="mb-3 space-y-1.5 border-b border-border-subtle pb-3 text-sm">
                        <div className="flex items-center justify-between gap-3 text-text-subtle">
                          <dt>Total del pedido</dt>
                          <dd className="font-medium tabular-nums text-foreground">{formatCurrency(order.total)}</dd>
                        </div>
                        {hasCommissionBreakdown ? (
                          <>
                            <div className="flex items-center justify-between gap-3 text-text-subtle">
                              <dt>Comisión de Origen{commissionRateLabel ? ` (${commissionRateLabel})` : ''}</dt>
                              <dd className="font-semibold tabular-nums text-feedback-danger-text">−{formatCurrency(commissionTotal)}</dd>
                            </div>
                            {commissionVatTotal > 0 && (
                              <div className="flex items-center justify-between gap-3 text-text-subtle">
                                <dt>IVA de la comisión</dt>
                                <dd className="font-semibold tabular-nums text-feedback-danger-text">−{formatCurrency(commissionVatTotal)}</dd>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="flex items-center justify-between gap-3 text-text-subtle">
                            <dt>Comisión de Origen + IVA</dt>
                            <dd className="font-semibold tabular-nums text-feedback-danger-text">−{formatCurrency(commissionDeductedAmount ?? deductedAmount)}</dd>
                          </div>
                        )}
                        {smallBasketPenalty > 0 && (
                          <div className="flex items-center justify-between gap-3 text-text-subtle" data-testid="small-basket-penalty-row">
                            <dt>Penalización por pedido pequeño</dt>
                            <dd className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-feedback-danger-text">−{formatCurrency(smallBasketPenalty)}</dd>
                          </div>
                        )}
                      </dl>
                    )}
                    {/* Petición del humano (2026-11-26): explicar la penalización. Los productos del pedido no
                        alcanzan el importe mínimo; el comprador no paga nada extra. */}
                    {smallBasketPenalty > 0 && (
                      <div
                        role="status"
                        data-testid="small-basket-penalty-notice"
                        className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-feedback-warning-subtle px-3 py-2.5 text-sm leading-relaxed text-feedback-warning-text"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <p>
                          Los productos de este pedido no alcanzan el importe mínimo, así que se descuenta una penalización de{' '}
                          <span className="font-semibold">{formatCurrency(smallBasketPenalty)}</span> de lo que vas a recibir. Tu
                          cliente no paga nada extra.
                        </p>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Wallet className="w-4 h-4 text-hoja-tinta" aria-hidden="true" />
                        Vas a recibir
                      </span>
                      <span className="text-xl font-extrabold text-origen-bosque tabular-nums">
                        {formatCurrency(order.sellerNetAmount)}
                      </span>
                    </div>
                    {/* Cuándo cobras: una frase, para no tener que cruzar Pedidos con Finanzas. */}
                    {order.payoutOutlook && order.payoutOutlook.state !== 'not_applicable' && (
                      <p className="mt-2 flex items-start gap-2 border-t border-border-subtle pt-2 text-xs text-text-subtle">
                        <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-hoja-tinta" aria-hidden="true" />
                        <span>
                          {order.payoutOutlook.label}.{' '}
                          <Link href="/dashboard/finanzas" className="font-medium text-hoja-tinta underline-offset-2 hover:underline">
                            Ver mis cobros
                          </Link>
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </motion.div>

              {/* ── Historial del pedido ── */}
              <SectionAccordion title="Historial del pedido" icon={Clock} index={2}>
                {order.timeline.length > 0 ? (
                  (() => {
                    // order.timeline llega ordenado descendente (más reciente primero,
                    // ver lib/api/orders.ts:246-248); se reordena aquí a ascendente
                    // (más antiguo arriba) para preservar el sentido de lectura de la
                    // versión anterior de esta sección, sin mutar order.timeline.
                    const timelineAsc = [...order.timeline].sort(
                      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
                    );
                    return (
                      <div className="space-y-4">
                        {timelineAsc.map((event, idx) => {
                          const isLast = idx === timelineAsc.length - 1;
                          return (
                            <div key={event.id} className="flex items-start gap-3">
                              <div className="relative flex flex-col items-center shrink-0">
                                <div
                                  className={cn(
                                    'w-3 h-3 rounded-full mt-0.5 shrink-0',
                                    isLast ? 'bg-origen-bosque ring-4 ring-origen-bosque/15' : 'bg-origen-pradera/40'
                                  )}
                                />
                                {!isLast && <div className="w-0.5 h-8 bg-border-subtle mt-1" />}
                              </div>
                              <div className="flex-1 pb-2">
                                <p className="text-sm font-medium text-origen-bosque leading-tight">
                                  {event.description}
                                </p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <p className="text-xs text-text-subtle">
                                    {format(event.createdAt, 'dd MMM · HH:mm', { locale: es })}
                                  </p>
                                  <span className="text-text-disabled text-xs">·</span>
                                  <p className="text-xs text-text-subtle">
                                    {formatDistanceToNow(event.createdAt, { addSuffix: true, locale: es })}
                                  </p>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()
                ) : (
                  <p className="text-xs text-text-subtle italic">
                    Aún no hay eventos registrados para este pedido.
                  </p>
                )}
              </SectionAccordion>

            </div>
          </div>
        </motion.div>

        {/* ── ActionBar móvil ── */}
        {nextAction && !isMultiSeller && !isPaymentUnconfirmed && (
          <>
            {/* Oculta el BottomTabBar mientras hay acciones de estado disponibles */}
            <HideBottomTabBar />
            <ActionBar
              primaryAction={{
                id: 'advance-status',
                label: nextAction.label,
                leftIcon: <nextAction.icon className="w-4 h-4" />,
                onClick: () => setShowStatusSheet(true),
                disabled: updating,
              }}
              secondaryActions={canCancel ? [{
                id: 'cancel-order',
                label: cancelLabel,
                leftIcon: <XCircle className="w-4 h-4" />,
                onClick: () => setShowCancelSheet(true),
                disabled: updating,
                variant: 'destructive' as const,
              }] : []}
            />
          </>
        )}

        {/* ── Sheet de confirmación de estado (móvil) ── */}
        <ResponsiveSheet open={showStatusSheet} onOpenChange={(o) => { setShowStatusSheet(o); if (!o) setStatusError(null); }} title="Actualizar estado">
            <div className="space-y-4">
              <div className={cn('rounded-2xl p-4 flex items-center gap-3 border', status.bandBg, status.heroBorder)}>
                <status.icon className={cn('w-5 h-5 shrink-0', status.color)} />
                <div>
                  <p className="text-xs text-text-subtle">Estado actual</p>
                  <p className={cn('text-sm font-bold', status.color)}>{status.label}</p>
                </div>
              </div>
              {nextAction?.next === 'shipped' && (
                <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4" data-testid="shipment-form">
                  <p className="text-xs text-text-subtle leading-relaxed">
                    Indica con quién lo envías: el comprador recibirá el aviso con el seguimiento y queda como prueba de envío.
                  </p>
                  <div className="space-y-2">
                    <Label htmlFor="shipCarrier">Transportista</Label>
                    <Select value={carrierChoice} onValueChange={(v) => { setCarrierChoice(v); setShipErrors({}); }} disabled={updating}>
                      <SelectTrigger id="shipCarrier" className="w-full">
                        <SelectValue placeholder="Selecciona el transportista" />
                      </SelectTrigger>
                      <SelectContent>
                        {CARRIER_OPTIONS.map((carrier) => (
                          <SelectItem key={carrier} value={carrier}>{carrier}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {shipErrors.carrier && <p className="text-xs text-feedback-danger">{shipErrors.carrier}</p>}
                  </div>
                  {carrierChoice === 'Otro' && (
                    <div className="space-y-2">
                      <Label htmlFor="shipOtherCarrier">¿Cuál?</Label>
                      <Input id="shipOtherCarrier" value={otherCarrier} onChange={(e) => setOtherCarrier(e.target.value)} maxLength={60} disabled={updating} />
                    </div>
                  )}
                  {carrierChoice !== 'Reparto propio' && (
                    <div className="space-y-2">
                      <Label htmlFor="shipTracking">Nº de seguimiento</Label>
                      <Input id="shipTracking" value={trackingNumber} onChange={(e) => { setTrackingNumber(e.target.value); setShipErrors({}); }} maxLength={60} placeholder="Ej.: PQ1234567890" disabled={updating} />
                      {shipErrors.trackingNumber && <p className="text-xs text-feedback-danger">{shipErrors.trackingNumber}</p>}
                    </div>
                  )}
                </div>
              )}
              {statusError && (
                <Alert variant="error" data-testid="status-error">
                  <p>{statusError}</p>
                  {/dirección de devolución/i.test(statusError) && (
                    <Link href={RETURN_ADDRESS_HREF} className="mt-1 inline-block font-semibold underline underline-offset-2">
                      Añadir la dirección de devolución
                    </Link>
                  )}
                </Alert>
              )}
              {nextAction && (
                <Button
                  variant="primary"
                  size="lg"
                  leftIcon={<nextAction.icon className="w-4 h-4" />}
                  onClick={() => handleUpdateStatus(nextAction.next)}
                  loading={updating}
                  loadingText="Actualizando..."
                  className="w-full"
                >
                  {nextAction.label}
                </Button>
              )}
            </div>
          </ResponsiveSheet>

        {/* ── Sheet de cancelación: directa si el pedido no está cobrado; solicitud a Origen si ya lo está ── */}
        <ResponsiveSheet open={showCancelSheet} onOpenChange={setShowCancelSheet} title={isPaidOrder ? 'Solicitar cancelación' : 'Cancelar pedido'} titleClassName="text-feedback-danger">
            <div className="space-y-3">
              {isPaidOrder ? (
                <>
                  <p className="text-sm text-text-subtle leading-relaxed">
                    El pedido <span className="font-semibold text-foreground">{order.orderNumber}</span> ya está cobrado.
                    Cuéntanos por qué no puedes servirlo: Origen revisará tu solicitud y, si la aprueba, reembolsará al comprador
                    el importe íntegro y el pedido quedará cancelado. Hasta entonces el pedido sigue como está.
                  </p>
                  <Textarea
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    placeholder="Ej: me he quedado sin stock de este producto"
                    rows={3}
                    disabled={updating}
                    aria-label="Motivo de la cancelación"
                  />
                </>
              ) : (
                <p className="text-sm text-text-subtle leading-relaxed">
                  ¿Seguro que quieres cancelar el pedido{' '}
                  <span className="font-semibold text-foreground">{order.orderNumber}</span>?{' '}
                  Esta acción no se puede deshacer.
                </p>
              )}
              <Button
                variant="secondary"
                size="lg"
                onClick={() => setShowCancelSheet(false)}
                disabled={updating}
                className={cn(TINTED_BUTTON, 'w-full')}
              >
                Mantener pedido
              </Button>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<XCircle className="w-4 h-4" />}
                onClick={isPaidOrder ? handleRequestCancel : () => handleUpdateStatus('cancelled')}
                loading={updating}
                loadingText={isPaidOrder ? 'Enviando solicitud...' : 'Cancelando...'}
                disabled={updating || (isPaidOrder && cancelReason.trim().length < 5)}
                className="w-full text-feedback-danger hover:bg-feedback-danger-subtle"
              >
                {isPaidOrder ? 'Enviar solicitud de cancelación' : 'Sí, cancelar pedido'}
              </Button>
            </div>
          </ResponsiveSheet>

        {/* ── Sheet de solicitud de devolución ──
            Selección de ítems/cantidades (decisión del humano, 2026-08-29):
            el backend exige al menos un ítem con cantidad > 0 en `items`
            cuando status === 'returned' — ver SellerChangeStatusDto en
            origen-master-microservices. Sin esto la solicitud se rechaza
            con 400 (bug real reportado: el botón "no enviaba la solicitud"). */}
        <ResponsiveSheet
          open={showReturnSheet}
          title="Solicitar devolución"
          onOpenChange={(open) => {
            setShowReturnSheet(open);
            if (!open) {
              setReturnReason('');
              setReturnQuantities({});
            }
          }}
        >
            <div className="space-y-3">
              <p className="text-sm text-text-subtle leading-relaxed">
                Selecciona qué productos del pedido{' '}
                <span className="font-semibold text-foreground">{order.orderNumber}</span>{' '}
                quiere devolver el cliente y cuéntanos el motivo. El equipo de Origen
                revisará la solicitud y, si la aprueba, se reembolsará al cliente
                automáticamente.
              </p>
              <div className="space-y-2">
                {order.items.map((item) => {
                  const checked = (returnQuantities[item.id] ?? 0) > 0;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-2.5 bg-white border border-border-subtle rounded-[10px]"
                    >
                      <CheckboxWithLabel
                        label={item.productName}
                        description={item.saleMode === 'WEIGHT'
                          ? `${item.quantity} g en el pedido`
                          : `${item.quantity} ${item.quantity === 1 ? 'unidad' : 'unidades'} en el pedido`}
                        checked={checked}
                        disabled={updating}
                        onCheckedChange={(next) => {
                          setReturnQuantities((prev) => {
                            const updated = { ...prev };
                            if (next === true) {
                              updated[item.id] = item.quantity;
                            } else {
                              delete updated[item.id];
                            }
                            return updated;
                          });
                        }}
                      />
                      {checked && (
                        <div className="flex items-center gap-2">
                          <QuantitySelector
                            value={returnQuantities[item.id] ?? 1}
                            onChange={(value) =>
                              setReturnQuantities((prev) => ({ ...prev, [item.id]: value }))
                            }
                            min={1}
                            max={item.quantity}
                            disabled={updating}
                          />
                          {item.saleMode === 'WEIGHT' && <span className="text-xs text-text-subtle">g</span>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <Textarea
                value={returnReason}
                onChange={(event) => setReturnReason(event.target.value)}
                placeholder="Ej: el cliente dice que el producto llegó dañado"
                rows={3}
                disabled={updating}
              />
              <Button
                variant="primary"
                size="lg"
                leftIcon={<RotateCcw className="w-4 h-4" />}
                onClick={handleRequestReturn}
                loading={updating}
                loadingText="Enviando solicitud..."
                disabled={updating || !returnReason.trim() || returnItemsPayload.length === 0}
                className="w-full"
              >
                Enviar solicitud
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowReturnSheet(false)}
                disabled={updating}
                className={cn(TINTED_BUTTON, 'w-full')}
              >
                Cancelar
              </Button>
            </div>
          </ResponsiveSheet>
      </>
    </MobilePullRefresh>
  );
}
