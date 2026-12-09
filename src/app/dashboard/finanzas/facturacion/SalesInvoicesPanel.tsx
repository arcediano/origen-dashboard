'use client';

/**
 * @description Pestaña «Mis ventas» de Facturación: las facturas que el productor emite a sus compradores (una por pedido de un
 * solo vendedor). Antes era la página /dashboard/facturas («Facturas de venta»); la lógica de carga, filtros y descarga no cambia.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText } from 'lucide-react';

import { Card, Pagination, MobilePullRefresh, PageError, EmptyState, toast } from '@arcediano/ux-library';
import { InvoiceRow, InvoiceRowSkeleton } from '@/app/dashboard/facturas/components/InvoiceRow';
import { InvoiceFilters, type InvoiceSortBy } from '@/app/dashboard/facturas/components/InvoiceFilters';
import { fetchSellerInvoices, type InvoiceListItem, type InvoiceFilterParams } from '@/lib/api/orders';

const DEFAULT_FILTERS: InvoiceFilterParams = { status: 'issued' };

interface SalesInvoicesPanelProps {
  /** Total de facturas emitidas sin filtros, para el contador de la pestaña. */
  onTotalChange?: (total: number) => void;
}

export function SalesInvoicesPanel({ onTotalChange }: SalesInvoicesPanelProps) {
  const router = useRouter();
  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isListLoading, setIsListLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalInvoices, setTotalInvoices] = useState(0);
  const [filters, setFilters] = useState<InvoiceFilterParams>(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState<InvoiceSortBy>('newest');
  const isFirstLoad = useRef(true);

  const loadInvoices = async (initial = false) => {
    if (initial) setIsLoading(true);
    else setIsListLoading(true);
    setError(null);
    try {
      const response = await fetchSellerInvoices({ ...filters, page: currentPage, limit: 10 });
      if (response.error) {
        setError(response.error);
      } else if (response.data) {
        setInvoices(response.data.invoices);
        setTotalPages(Math.ceil(response.data.total / response.data.limit));
        setTotalInvoices(response.data.total);
        const unfiltered = !filters.search && !filters.dateFrom && !filters.dateTo && (!filters.status || filters.status === 'issued');
        if (unfiltered) onTotalChange?.(response.data.total);
      }
    } catch {
      setError('Error al cargar las facturas');
    } finally {
      setIsLoading(false);
      setIsListLoading(false);
    }
  };

  useEffect(() => {
    const initial = isFirstLoad.current;
    isFirstLoad.current = false;
    void loadInvoices(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, filters]);

  const handleDownload = (orderId: string) => {
    try {
      window.open(`/api/v1/orders/seller/${orderId}/invoice/download`, '_blank');
    } catch {
      toast({ title: 'Error al descargar la factura', description: 'Inténtalo de nuevo en unos segundos.', variant: 'error' });
    }
  };

  const handleDownloadCreditNote = (orderId: string, creditNoteNumber: string) => {
    try {
      window.open(`/api/v1/orders/seller/${orderId}/credit-notes/${encodeURIComponent(creditNoteNumber)}/download`, '_blank');
    } catch {
      toast({ title: 'Error al descargar la rectificativa', description: 'Inténtalo de nuevo en unos segundos.', variant: 'error' });
    }
  };

  const handleFilterChange = (next: InvoiceFilterParams) => {
    setFilters({ ...filters, ...next });
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setCurrentPage(1);
  };

  // El backend no expone orden para /orders/seller/invoices: se ordena la página actual.
  const sortedInvoices = useMemo(() => {
    const sorted = [...invoices];
    const time = (i: InvoiceListItem) => new Date(i.issuedAt ?? 0).getTime();
    switch (sortBy) {
      case 'oldest':
        return sorted.sort((a, b) => time(a) - time(b));
      case 'amount-desc':
        return sorted.sort((a, b) => b.total - a.total);
      case 'amount-asc':
        return sorted.sort((a, b) => a.total - b.total);
      default:
        return sorted.sort((a, b) => time(b) - time(a));
    }
  }, [invoices, sortBy]);

  if (error) {
    return <PageError title="Error al cargar" message={error} onRetry={() => void loadInvoices()} />;
  }

  const hasActiveFilters = !!(filters.search || filters.dateFrom || filters.dateTo || (filters.status && filters.status !== 'issued'));

  return (
    <MobilePullRefresh onRefresh={() => loadInvoices()}>
      <div className="space-y-4">
        <InvoiceFilters
          filters={filters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          totalInvoices={totalInvoices}
          sortBy={sortBy}
          onSortChange={setSortBy}
        />

        {isLoading ? (
          <ul className="space-y-3" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <InvoiceRowSkeleton key={i} />
            ))}
          </ul>
        ) : invoices.length === 0 ? (
          <Card className="!rounded-2xl">
            <EmptyState
              size="sm"
              icon={<FileText className="h-6 w-6" />}
              title={hasActiveFilters ? 'No hay facturas que coincidan' : 'Aún no has emitido facturas'}
              description={hasActiveFilters ? 'Prueba con otros filtros o criterios de búsqueda.' : 'La factura de cada pedido aparecerá aquí en cuanto se emita.'}
            />
          </Card>
        ) : (
          <>
            <ul className="space-y-3" aria-busy={isListLoading || undefined} data-testid="invoice-list" aria-label="Facturas de mis ventas">
              {isListLoading
                ? Array.from({ length: 5 }).map((_, i) => <InvoiceRowSkeleton key={i} />)
                : sortedInvoices.map((invoice) => (
                    <InvoiceRow key={invoice.orderId} invoice={invoice} onOpenOrder={(id) => router.push(`/dashboard/orders/${id}`)} onDownload={handleDownload} onDownloadCreditNote={handleDownloadCreditNote} />
                  ))}
            </ul>
            {totalPages > 1 && <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} className="mt-6" />}
          </>
        )}
      </div>
    </MobilePullRefresh>
  );
}
