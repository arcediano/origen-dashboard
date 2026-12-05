/**
 * @component InvoiceRow
 * @description Una fila a todo el ancho por factura de venta. Mismo patrón visual que `OriginDocumentRow` (Facturas de Origen):
 * icono, número y pedido a la izquierda; estado, fecha, importe y descarga a la derecha en escritorio.
 * Pulsar el texto abre el pedido; la descarga es un botón aparte.
 */

'use client';

import { Download, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Badge, Button } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { INVOICE_STATUS_CONFIG } from '@/lib/invoices/status-config';
import type { InvoiceListItem } from '@/lib/api/orders';

const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

const dateLabel = (iso: string | null | undefined) => {
  if (!iso) return '—';
  try {
    return format(new Date(iso), 'd MMM yyyy', { locale: es });
  } catch {
    return iso;
  }
};

interface InvoiceRowProps {
  invoice: InvoiceListItem;
  onOpenOrder: (orderId: string) => void;
  onDownload: (orderId: string) => void;
}

export function InvoiceRow({ invoice, onOpenOrder, onDownload }: InvoiceRowProps) {
  const cfg = INVOICE_STATUS_CONFIG[invoice.status];
  return (
    <li
      className="flex w-full items-center gap-3.5 rounded-xl border border-border bg-surface-alt px-4 py-4 shadow-origen transition-colors hover:border-origen-pradera sm:rounded-2xl sm:gap-4 sm:px-5"
      data-testid="invoice-row"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-origen-pastel shadow-subtle">
        <FileText className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
      </span>

      <button
        type="button"
        onClick={() => onOpenOrder(invoice.orderId)}
        className="min-w-0 flex-1 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
        aria-label={`Factura ${invoice.invoiceNumber}, pedido ${invoice.orderNumber}`}
      >
        <p className="truncate text-sm font-bold text-origen-bosque sm:text-base">{invoice.invoiceNumber}</p>
        <p className="truncate text-xs text-text-subtle sm:text-sm">Pedido {invoice.orderNumber}</p>
        <p className="mt-1 text-[11px] text-text-subtle sm:hidden">
          {cfg.label} · {dateLabel(invoice.issuedAt)}
        </p>
      </button>

      <div className="hidden w-32 shrink-0 sm:block">
        <Badge variant={cfg.variant} size="sm">{cfg.label}</Badge>
      </div>
      <p className="hidden w-28 shrink-0 text-sm text-origen-oscuro sm:block">{dateLabel(invoice.issuedAt)}</p>

      <span className="shrink-0 text-right text-base font-bold tabular-nums text-origen-bosque sm:w-28">{euros(invoice.total)}</span>

      {/* Fondo tintado: un botón blanco sobre la fila blanca no se vería (guía 1.3) */}
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={!invoice.hasPdf}
        onClick={() => onDownload(invoice.orderId)}
        aria-label={`Descargar factura ${invoice.invoiceNumber}`}
        className={cn(TINTED_BUTTON, 'min-h-11 min-w-11 shrink-0 disabled:opacity-40')}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
      </Button>
    </li>
  );
}

export function InvoiceRowSkeleton() {
  return (
    <li className="flex w-full animate-pulse items-center gap-3.5 rounded-xl border border-border bg-surface-alt px-4 py-4 sm:rounded-2xl sm:px-5">
      <span className="h-11 w-11 shrink-0 rounded-2xl bg-origen-pastel/60" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="h-3.5 w-1/3 rounded-lg bg-origen-pastel" />
        <div className="h-3 w-1/4 rounded-lg bg-origen-pastel/60" />
      </div>
      <div className="h-4 w-16 rounded-lg bg-origen-pastel" />
    </li>
  );
}
