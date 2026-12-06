'use client';

/**
 * @component AdInvoicesSection
 * @description Facturas de publicidad que Origen emite al productor por cada reserva de un punto de publicidad (IVA incluido, con la
 * base y el IVA desglosados) y las rectificativas cuando se devuelve el importe. No se muestra nada si el productor no tiene ninguna.
 */

import { useEffect, useState } from 'react';
import { Download, FileMinus, Megaphone } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { Button, Pagination, toast } from '@arcediano/ux-library';
import { adInvoiceDownloadPath, fetchSellerAdInvoices, type AdInvoiceItem } from '@/lib/api/orders';

const PAGE_SIZE = 10;

export const formatEuros = (n: number) =>
  `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

const formatDate = (iso: string) => {
  try {
    return format(new Date(iso), 'd MMM yyyy', { locale: es });
  } catch {
    return iso;
  }
};

function handleDownload(doc: AdInvoiceItem) {
  try {
    window.open(adInvoiceDownloadPath(doc.kind, doc.id), '_blank');
  } catch {
    toast({ title: 'Error al descargar la factura', description: 'Inténtalo de nuevo en unos segundos.', variant: 'error' });
  }
}

function AdInvoiceCard({ doc }: { doc: AdInvoiceItem }) {
  const credit = doc.kind === 'credit-note';
  return (
    <div className="rounded-xl border border-border bg-surface-alt p-4 shadow-origen sm:rounded-2xl" data-testid="ad-invoice-card">
      {/* Fila 1: número y total (lo importante, sin truncar) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-origen-pastel shadow-subtle">
            {credit ? <FileMinus className="h-5 w-5 text-origen-pino" /> : <Megaphone className="h-5 w-5 text-origen-pino" />}
          </div>
          <p className="break-all text-sm font-bold text-origen-bosque">{doc.number}</p>
        </div>
        <span className="shrink-0 text-base font-bold tabular-nums text-origen-bosque">{formatEuros(doc.total)}</span>
      </div>

      {/* Fila 2: concepto y periodo completos */}
      <p className="mt-2 text-sm text-origen-oscuro">{doc.description}</p>
      <p className="text-xs text-text-subtle">{credit ? `Rectifica ${doc.originalNumber}` : doc.periodLabel}</p>

      {/* Fila 3: fecha, desglose y descarga */}
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-border-subtle pt-2">
        <p className="min-w-0 text-[11px] tabular-nums text-text-subtle">
          {formatDate(doc.issuedAt)} · Base {formatEuros(doc.subtotal)} · IVA {formatEuros(doc.vatAmount)}
        </p>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => handleDownload(doc)}
          aria-label={`Descargar ${credit ? 'factura rectificativa' : 'factura de publicidad'} ${doc.number}`}
          className="min-h-11 min-w-11 shrink-0"
        >
          <Download className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function AdInvoicesSection() {
  const [docs, setDocs] = useState<AdInvoiceItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void fetchSellerAdInvoices({ page, limit: PAGE_SIZE }).then((res) => {
      if (cancelled || !res.data) return;
      setDocs(res.data.items);
      setTotal(res.data.total);
    });
    return () => {
      cancelled = true;
    };
  }, [page]);

  // Sin facturas de publicidad (o error al cargarlas) no se ocupa espacio en la página.
  if (total === 0) return null;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <section aria-labelledby="ad-invoices-heading">
      <h2 id="ad-invoices-heading" className="mb-1 text-lg font-semibold text-origen-bosque">
        Facturas de publicidad
      </h2>
      <p className="mb-4 text-sm text-text-subtle">
        Lo que Origen te factura por reservar puntos de publicidad. El precio incluye el IVA. Si se devuelve el importe, verás aquí la rectificativa.
      </p>
      <div className="grid gap-3 lg:grid-cols-2">
        {docs.map((d) => (
          <AdInvoiceCard key={`${d.kind}-${d.id}`} doc={d} />
        ))}
      </div>
      {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} className="mt-6" />}
    </section>
  );
}
