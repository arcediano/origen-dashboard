'use client';

/**
 * @description Pestaña «Comisiones y servicios» de Facturación: todo lo que Origen le factura al productor (comisión mensual,
 * rectificativas, publicidad y compras de créditos de IA) en una sola lista. Antes era /dashboard/finanzas/facturas-origen
 * («Facturas de Origen»); la carga, filtros y descarga no cambian.
 */

import { useEffect, useMemo, useState } from 'react';
import { Receipt } from 'lucide-react';

import { Pagination, PageError, EmptyState, Card, toast } from '@arcediano/ux-library';
import {
  adInvoiceDownloadPath,
  aiCreditInvoiceDownloadPath,
  fetchSellerAdInvoices,
  fetchSellerAiCreditInvoices,
  fetchSellerCommissionCreditNotes,
  fetchSellerCommissionInvoices,
  fetchSellerPayouts,
} from '@/lib/api/orders';
import { listAiCreditPurchases } from '@/lib/api/ai-assist';
import { commissionInvoiceNote, type PendingPayoutRef } from '@/lib/invoices/commission-invoice-note';
import {
  EMPTY_FILTERS,
  filterDocuments,
  fromAdInvoice,
  fromAiCreditInvoice,
  fromAiPurchase,
  fromCommissionInvoice,
  fromCreditNote,
  mergeAiCreditDocuments,
  sortDocuments,
  type OriginDocFilters,
  type OriginDocSort,
  type OriginDocument,
} from '@/lib/invoices/origin-documents';
import { OriginDocumentFilters } from '../facturas-origen/OriginDocumentFilters';
import { OriginDocumentRow, OriginDocumentRowSkeleton } from '../facturas-origen/OriginDocumentRow';

const PAGE_SIZE = 10;
const FETCH_LIMIT = 50;

/** Recorre todas las páginas de un listado paginado (los productores tienen decenas de documentos, no miles). */
async function fetchAll<T>(
  fetchPage: (p: { page: number; limit: number }) => Promise<{ data?: { items: T[]; total: number }; error?: string }>,
): Promise<{ items: T[]; error?: string }> {
  const items: T[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await fetchPage({ page, limit: FETCH_LIMIT });
    if (res.error || !res.data) return { items, error: res.error ?? 'Error al cargar' };
    items.push(...res.data.items);
    if (items.length >= res.data.total || res.data.items.length === 0) break;
  }
  return { items };
}

interface OriginInvoicesPanelProps {
  /** Total de documentos sin filtros, para el contador de la pestaña. */
  onTotalChange?: (total: number) => void;
}

export function OriginInvoicesPanel({ onTotalChange }: OriginInvoicesPanelProps) {
  const [docs, setDocs] = useState<OriginDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emptyNote, setEmptyNote] = useState<string | null>(null);
  const [filters, setFilters] = useState<OriginDocFilters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<OriginDocSort>('newest');
  const [page, setPage] = useState(1);

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // La comisión es lo esencial: si falla, error. Lo demás es complementario y no debe romper la lista.
      const [commission, notes, ads, ai, aiInvoices] = await Promise.all([
        fetchAll(fetchSellerCommissionInvoices),
        fetchAll(fetchSellerCommissionCreditNotes).catch(() => ({ items: [] })),
        fetchAll(fetchSellerAdInvoices).catch(() => ({ items: [] })),
        listAiCreditPurchases().catch(() => []),
        fetchSellerAiCreditInvoices().catch(() => ({ data: undefined })),
      ]);
      if (commission.error) {
        setError(commission.error);
        return;
      }
      const all = [
        ...commission.items.map(fromCommissionInvoice),
        ...notes.items.map(fromCreditNote),
        ...ads.items.map((a) => fromAdInvoice(a, adInvoiceDownloadPath)),
        ...mergeAiCreditDocuments(
          (aiInvoices.data?.items ?? []).map((i) => fromAiCreditInvoice(i, aiCreditInvoiceDownloadPath)),
          ai.map(fromAiPurchase),
        ),
      ];
      setDocs(all);
      onTotalChange?.(all.length);
    } catch {
      setError('Error al cargar las facturas de comisiones y servicios');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sin documentos: explica por qué (cuándo se libera su primer pago y en qué factura entrará su comisión).
  useEffect(() => {
    if (isLoading || error || docs.length > 0) return;
    let cancelled = false;
    fetchSellerPayouts({ page: 1, limit: 50 }).then((res) => {
      if (cancelled || !res.data) return;
      const pending: PendingPayoutRef[] = res.data.items.map((p) => ({
        transferScheduledAt: p.transferScheduledAt,
        frozen: !!p.payoutFreeze,
      }));
      setEmptyNote(commissionInvoiceNote(pending));
    });
    return () => {
      cancelled = true;
    };
  }, [isLoading, error, docs.length]);

  const visible = useMemo(() => sortDocuments(filterDocuments(docs, filters), sort), [docs, filters, sort]);
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const pageItems = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const handleDownload = (doc: OriginDocument) => {
    if (!doc.downloadUrl) return;
    try {
      window.open(doc.downloadUrl, '_blank');
    } catch {
      toast({ title: 'Error al descargar la factura', description: 'Inténtalo de nuevo en unos segundos.', variant: 'error' });
    }
  };

  if (error) return <PageError title="Error al cargar" message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-4">
      {!isLoading && docs.length > 0 && (
        <OriginDocumentFilters
          filters={filters}
          onChange={(next) => {
            setFilters(next);
            setPage(1);
          }}
          sort={sort}
          onSortChange={setSort}
          resultCount={visible.length}
        />
      )}

      {isLoading ? (
        <ul className="space-y-3" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <OriginDocumentRowSkeleton key={i} />
          ))}
        </ul>
      ) : docs.length === 0 ? (
        <Card className="!rounded-2xl">
          <EmptyState
            size="sm"
            icon={<Receipt className="h-6 w-6" />}
            title="Aún no hay facturas de comisiones ni servicios"
            description={emptyNote ?? 'La factura mensual de comisión aparecerá aquí en cuanto se emita (se genera automáticamente el día 2 de cada mes).'}
          />
        </Card>
      ) : visible.length === 0 ? (
        <Card className="!rounded-2xl">
          <EmptyState size="sm" icon={<Receipt className="h-6 w-6" />} title="Sin resultados" description="Ninguna factura coincide con la búsqueda o los filtros aplicados." />
        </Card>
      ) : (
        <>
          <p className="text-sm text-text-subtle" aria-live="polite">
            {visible.length} {visible.length === 1 ? 'documento' : 'documentos'}
          </p>
          <ul className="space-y-3" aria-label="Facturas de comisiones y servicios">
            {pageItems.map((d) => (
              <OriginDocumentRow key={d.key} doc={d} onDownload={handleDownload} />
            ))}
          </ul>
          {totalPages > 1 && <Pagination currentPage={current} totalPages={totalPages} onPageChange={setPage} className="mt-6" />}
        </>
      )}
    </div>
  );
}
