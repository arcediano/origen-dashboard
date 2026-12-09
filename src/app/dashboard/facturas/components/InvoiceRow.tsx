/**
 * @component InvoiceRow
 * @description Una fila a todo el ancho por factura de venta. Mismo patrón visual que `OriginDocumentRow` (Facturas de Origen):
 * icono, número y pedido a la izquierda; estado, fecha, importe y descarga a la derecha en escritorio.
 * Pulsar el texto abre el pedido; la descarga es un botón aparte.
 */

'use client';

import { Download, FileText, Undo2 } from 'lucide-react';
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
  /** Descarga la rectificativa de un reembolso (pedido, nº de rectificativa). */
  onDownloadCreditNote?: (orderId: string, creditNoteNumber: string) => void;
}

export function InvoiceRow({ invoice, onOpenOrder, onDownload, onDownloadCreditNote }: InvoiceRowProps) {
  const cfg = INVOICE_STATUS_CONFIG[invoice.status];
  const creditNotes = invoice.creditNotes ?? [];
  const refundedCents = invoice.refundedAmountCents ?? 0;
  const refunded = refundedCents > 0 || creditNotes.length > 0;
  return (
    <li
      className="w-full rounded-xl border border-border bg-surface-alt shadow-origen transition-colors hover:border-origen-pradera sm:rounded-2xl"
      data-testid="invoice-row"
    >
      <div className="flex w-full items-center gap-3.5 px-4 py-4 sm:gap-4 sm:px-5">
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
            {cfg.label}{refunded ? ' · Reembolsada' : ''} · {dateLabel(invoice.issuedAt)}
          </p>
        </button>

        <div className="hidden w-32 shrink-0 space-y-1 sm:block">
          <Badge variant={cfg.variant} size="sm">{cfg.label}</Badge>
          {refunded && (
            <div>
              <span data-testid="invoice-refunded"><Badge variant="warning" size="sm">Reembolsada</Badge></span>
            </div>
          )}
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
      </div>

      {/* Reembolso: una línea por factura rectificativa, con su propia descarga. */}
      {refunded && (
        <ul className="space-y-2 border-t border-border-subtle px-4 py-3 sm:px-5" data-testid="credit-note-list" aria-label={`Rectificativas de ${invoice.invoiceNumber}`}>
          {creditNotes.length === 0 ? (
            <li className="flex items-center gap-2 text-xs text-text-subtle">
              <Undo2 className="h-4 w-4 shrink-0 text-feedback-warning" aria-hidden="true" />
              Reembolsada ({euros(refundedCents / 100)}). La rectificativa aún no está disponible.
            </li>
          ) : (
            creditNotes.map((note) => (
              <li key={note.creditNoteNumber} className="flex items-center gap-3" data-testid="credit-note-row">
                <Undo2 className="h-4 w-4 shrink-0 text-feedback-warning" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-origen-bosque">Rectificativa {note.creditNoteNumber}</p>
                  <p className="text-[11px] text-text-subtle">Reembolso del {dateLabel(note.issuedAt)}</p>
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums text-feedback-warning">{euros(note.amountCents / 100)}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={!note.hasPdf || !onDownloadCreditNote}
                  onClick={() => onDownloadCreditNote?.(invoice.orderId, note.creditNoteNumber)}
                  aria-label={`Descargar rectificativa ${note.creditNoteNumber}`}
                  className={cn(TINTED_BUTTON, 'min-h-11 min-w-11 shrink-0 disabled:opacity-40')}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                </Button>
              </li>
            ))
          )}
        </ul>
      )}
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
