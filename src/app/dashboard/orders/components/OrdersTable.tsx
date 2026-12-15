/**
 * @component OrdersTable
 * @description Tabla de pedidos con ordenación y filas expandibles
 */

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Table, type Column } from '@arcediano/ux-library';
import { Badge, Button, toast } from '@arcediano/ux-library';
import {
  Eye,
  Download,
  Clock,
  Package,
  Truck,
  CheckCircle,
  XCircle,
  ChevronRight,
  RotateCcw,
  AlertTriangle,
  Snowflake
} from 'lucide-react';
import { fetchSellerOrderInvoice } from '@/lib/api/orders';
import type { Order } from '@/types/order';

interface OrdersTableProps {
  orders: Order[];
  onViewDetails?: (id: string) => void;
  className?: string;
  isLoading?: boolean;
}

const statusConfig: Record<Order['status'], { 
  variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'leaf'; 
  label: string; 
  icon: React.ElementType 
}> = {
  pending: { 
    variant: 'warning',  // Ámbar
    label: 'Pendiente', 
    icon: Clock 
  },
  processing: { 
    variant: 'info',     // Azul
    label: 'Procesando', 
    icon: Package 
  },
  shipped: { 
    variant: 'info',     // También info (o podríamos añadir 'purple' si fuera necesario)
    label: 'Enviado', 
    icon: Truck 
  },
  delivered: { 
    variant: 'success',  // Verde
    label: 'Entregado', 
    icon: CheckCircle 
  },
  cancelled: {
    variant: 'danger',   // Rojo
    label: 'Cancelado',
    icon: XCircle
  },
  returned: {
    variant: 'warning',  // Ámbar — pendiente de revisión del admin
    label: 'Devolución solicitada',
    icon: RotateCcw
  },
  refunded: {
    variant: 'danger',   // Rojo
    label: 'Reembolsado',
    icon: XCircle
  },
  payment_error: {
    variant: 'danger',   // Rojo
    label: 'Error de pago',
    icon: AlertTriangle
  }
};

export function OrdersTable({
  orders,
  onViewDetails,
  className,
  isLoading = false
}: OrdersTableProps) {
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

  const handleDownloadInvoice = async (orderId: string) => {
    setDownloadingInvoiceId(orderId);
    try {
      const response = await fetchSellerOrderInvoice(orderId);
      if (response.data?.downloadUrl) {
        window.open(response.data.downloadUrl, '_blank', 'noopener,noreferrer');
      } else {
        toast({
          title: 'No se pudo descargar la factura',
          description: response.error ?? 'La factura aún no tiene PDF disponible',
          variant: 'error',
        });
      }
    } catch {
      toast({ title: 'No se pudo descargar la factura', description: 'Error al descargar la factura', variant: 'error' });
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const columns: Column<Order>[] = [
    {
      key: 'pedido',
      header: 'Pedido',
      accessor: (item) => (
        <div>
          <p className="text-sm font-medium text-origen-bosque">{item.orderNumber}</p>
          <p className="text-xs text-text-subtle">{format(item.createdAt, 'dd MMM yyyy', { locale: es })}</p>
        </div>
      ),
      sortable: true,
      sortValue: (item) => item.orderNumber
    },
    {
      key: 'cliente',
      header: 'Cliente',
      accessor: (item) => (
        <div>
          <p className="text-sm font-medium text-origen-bosque">{item.customerName}</p>
          <p className="text-xs text-text-subtle">{item.customerEmail}</p>
        </div>
      ),
      sortable: true,
      sortValue: (item) => item.customerName
    },
    {
      key: 'importe',
      header: 'Importe',
      accessor: (item) => (
        <div>
          <p className="text-sm font-bold text-origen-bosque">{item.total.toFixed(2)}€</p>
          <p className="text-xs text-text-subtle">{item.items.length} {item.items.length === 1 ? 'producto' : 'productos'}</p>
        </div>
      ),
      sortable: true,
      sortValue: (item) => item.total
    },
    {
      key: 'estado',
      header: 'Estado',
      accessor: (item) => {
        const config = statusConfig[item.status];
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={config.variant} icon={<config.icon className="w-3 h-3" />}>
              {config.label}
            </Badge>
            {item.payoutFreeze?.frozen && (
              <Badge variant="warning" size="sm" icon={<Snowflake className="w-3 h-3" />}>
                Cobro congelado
              </Badge>
            )}
          </div>
        );
      },
      sortable: true,
      sortValue: (item) => item.status
    },
    {
      key: 'pago',
      header: 'Pago',
      accessor: (item) => {
        const statusColor = item.payment.status === 'paid' ? 'success' : 'warning';
        return (
          <Badge variant={statusColor} size="sm">
            {item.payment.status === 'paid' ? 'Pagado' : 'Pendiente'}
          </Badge>
        );
      }
    },
    {
      key: 'factura',
      header: 'Factura',
      accessor: (item) => {
        if (!item.invoice) {
          return <span className="text-xs text-text-disabled">Sin factura</span>;
        }

        if (!item.invoice.hasPdf) {
          return <Badge variant="warning" size="sm">Borrador</Badge>;
        }

        return <Badge variant="success" size="sm">Lista</Badge>;
      },
    },
    {
      key: 'acciones',
      header: '',
      accessor: (item) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            title="Ver detalle"
            aria-label="Ver detalle"
            className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails?.(item.id);
            }}
          >
            <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </Button>
          {item.invoice?.hasPdf && (
            <Button
              variant="ghost"
              size="icon-sm"
              title="Descargar factura"
              aria-label="Descargar factura"
              className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9"
              disabled={downloadingInvoiceId === item.id}
              onClick={(e) => {
                e.stopPropagation();
                void handleDownloadInvoice(item.id);
              }}
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Button>
          )}
        </div>
      ),
      className: 'text-right'
    }
  ];

  const expandableDetails = (order: Order) => (
    <div className="flex flex-col gap-4 p-2">
      {/* Línea de tiempo */}
      <div>
        <h4 className="text-[11px] font-bold uppercase tracking-wide text-hoja-tinta">Línea de tiempo</h4>
        <div className="flex flex-wrap gap-4 mt-2">
          {order.timeline.map((event, index) => (
            <span
              key={event.id}
              className={cn(
                'inline-flex items-center gap-1.5 text-xs',
                index === 0 ? 'font-semibold text-origen-bosque' : 'text-text-subtle'
              )}
            >
              <span className={cn(
                'w-2 h-2 rounded-full shrink-0',
                index === 0 ? 'bg-origen-bosque' : 'border border-border-subtle'
              )} />
              {event.description}
              {index === 0 && (
                <> · {format(event.createdAt, 'dd MMM, HH:mm', { locale: es })}</>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* Productos */}
      <div>
        <h4 className="text-[11px] font-bold uppercase tracking-wide text-hoja-tinta">Productos</h4>
        <div className="space-y-2 mt-2">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-2.5 sm:px-3.5 bg-white border border-border-subtle rounded-[10px]">
              <div className="w-8 h-8 rounded-lg bg-origen-nube flex items-center justify-center shrink-0">
                <Package className="w-4 h-4 text-text-subtle" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-origen-bosque truncate">{item.productName}</p>
                <p className="text-xs text-text-subtle">
                  {item.saleMode === 'WEIGHT'
                    ? `${item.quantity} g × ${((item.pricePerKgCents ?? Math.round(item.unitPrice * 100)) / 100).toFixed(2)}€/kg`
                    : `${item.quantity} x ${item.unitPrice.toFixed(2)}€`}
                </p>
              </div>
              <p className="text-sm font-bold text-origen-bosque shrink-0">{item.totalPrice.toFixed(2)}€</p>
            </div>
          ))}
        </div>
      </div>

      {/* Dirección de envío */}
      <div>
        <h4 className="text-[11px] font-bold uppercase tracking-wide text-hoja-tinta">Dirección de envío</h4>
        <p className="mt-2 text-xs leading-relaxed text-text-subtle">
          {order.shipping.address.fullName}<br />
          {order.shipping.address.addressLine1}
          {order.shipping.address.addressLine2 && <>, {order.shipping.address.addressLine2}</>}<br />
          {order.shipping.address.city}, {order.shipping.address.postalCode} · {order.shipping.address.country}
          {order.shipping.address.phone && <> · Tel: {order.shipping.address.phone}</>}
        </p>
      </div>

      {/* Seguimiento */}
      {order.shipping.trackingNumber && (
        <div>
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-hoja-tinta">Seguimiento</h4>
          <p className="mt-2 text-xs leading-relaxed text-text-subtle">
            Método: {order.shipping.method} · Transportista: {order.shipping.carrier}<br />
            Nº seguimiento: {order.shipping.trackingNumber}
          </p>
          {order.shipping.trackingUrl && (
            <a
              href={order.shipping.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-hoja-tinta hover:underline inline-flex items-center gap-1 mt-1"
            >
              Ver seguimiento
              <ChevronRight className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* Resumen de pago */}
      <div className="p-3.5 bg-white border border-border-subtle rounded-[10px]">
        <div className="flex justify-between text-sm">
          <span className="text-text-subtle">Subtotal</span>
          <span className="font-medium">{order.subtotal.toFixed(2)}€</span>
        </div>
        <div className="flex justify-between text-sm mt-1">
          <span className="text-text-subtle">Gastos de envío</span>
          <span className="font-medium">{order.shipping.cost.toFixed(2)}€</span>
        </div>
        {order.tax && (
          <div className="flex justify-between text-sm mt-1">
            <span className="text-text-subtle">IVA</span>
            <span className="font-medium">{order.tax.toFixed(2)}€</span>
          </div>
        )}
        <div className="flex justify-between text-base font-bold mt-2 pt-2 border-t border-border">
          <span className="text-origen-bosque">Total</span>
          <span className="text-origen-bosque">{order.total.toFixed(2)}€</span>
        </div>
      </div>
    </div>
  );

  return (
    <Table
      data={orders}
      columns={columns}
      keyExtractor={(item) => item.id}
      sortable
      initialSortColumn="pedido"
      initialSortDirection="desc"
      loading={isLoading}
      expandable={{
        renderExpand: expandableDetails
      }}
      onRowClick={(item) => onViewDetails?.(item.id)}
      rowClassName="cursor-pointer hover:bg-origen-crema/30 transition-colors"
      className={className}
      emptyMessage="No hay pedidos para mostrar"
    />
  );
}
