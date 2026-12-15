/**
 * @component OriginDocumentRow
 * @description Una fila a todo el ancho por documento de «Facturas de Origen». Móvil: icono, título y datos a la izquierda, importe
 * y descarga a la derecha; escritorio: las mismas piezas repartidas en columnas (tipo, fecha, importe, descarga).
 */

'use client';

import { Download, FileMinus, Megaphone, Receipt, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Badge, Button } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { ORIGIN_DOC_TYPE_LABEL, type OriginDocType, type OriginDocument } from '@/lib/invoices/origin-documents';

const ICON: Record<OriginDocType, typeof Receipt> = {
  commission: Receipt,
  'credit-note': FileMinus,
  advertising: Megaphone,
  'ai-credits': Sparkles,
};

const BADGE: Record<OriginDocType, 'info' | 'warning' | 'success' | 'neutral'> = {
  commission: 'info',
  'credit-note': 'warning',
  advertising: 'success',
  'ai-credits': 'neutral',
};

const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

const dateLabel = (iso: string | null) => {
  if (!iso) return 'Sin emitir';
  try {
    return format(new Date(iso), 'd MMM yyyy', { locale: es });
  } catch {
    return iso;
  }
};

export function OriginDocumentRow({ doc, onDownload }: { doc: OriginDocument; onDownload: (doc: OriginDocument) => void }) {
  const Icon = ICON[doc.type];
  return (
    <li
      className="flex w-full items-center gap-3.5 rounded-xl border border-border bg-surface-alt px-4 py-4 shadow-origen transition-colors hover:border-origen-pradera sm:rounded-2xl sm:gap-4 sm:px-5"
      data-testid="origin-document-row"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-origen-pastel shadow-subtle">
        <Icon className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-origen-bosque sm:text-base">{doc.title}</p>
        <p className="truncate text-xs text-text-subtle sm:text-sm">
          {doc.number ? <span className="font-medium text-origen-oscuro">{doc.number}</span> : null}
          {doc.number && doc.detail ? ' · ' : null}
          {doc.detail}
        </p>
        <p className="mt-1 text-[11px] text-text-subtle sm:hidden">
          {ORIGIN_DOC_TYPE_LABEL[doc.type]} · {dateLabel(doc.date)}
        </p>
      </div>

      <div className="hidden w-32 shrink-0 sm:block">
        <Badge variant={BADGE[doc.type]} size="sm">{ORIGIN_DOC_TYPE_LABEL[doc.type]}</Badge>
      </div>
      <p className="hidden w-28 shrink-0 text-sm text-origen-oscuro sm:block">{dateLabel(doc.date)}</p>

      <span className="shrink-0 text-right text-base font-bold tabular-nums text-origen-bosque sm:w-28">{euros(doc.total)}</span>

      {/* Fondo tintado: un botón blanco sobre la fila blanca no se vería (guía 1.3) */}
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={!doc.downloadUrl}
        onClick={() => onDownload(doc)}
        aria-label={doc.downloadUrl ? `Descargar ${doc.number ?? doc.title}` : `${doc.title}: factura aún no disponible`}
        className={cn(TINTED_BUTTON, 'min-h-11 min-w-11 shrink-0 disabled:opacity-40')}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
      </Button>
    </li>
  );
}

export function OriginDocumentRowSkeleton() {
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
