'use client';

/**
 * @page FacturasPage
 * @description Página de listado de facturas de venta del productor
 *
 * Solo facturas de venta (las que genera cada compra de un cliente) — las
 * facturas que Origen emite al productor (comisión, publicidad, créditos de IA) viven en /dashboard/finanzas/facturas-origen
 * (decisión del humano, 2026-09-09: separar los dos accesos que antes
 * convivían aquí como pestañas "Ventas"/"Comisión").
 *
 * Sigue el mismo patrón de orders/page.tsx:
 * - PageHeader con información contextual
 * - Vista móvil: lista de cards con InvoiceCard (space-y-3, mismo patrón que orders/page.tsx)
 * - Vista desktop: Tabla con InvoicesTable
 * - Paginación
 * - Estados de error, carga y vacío
 */

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion, type Variants } from 'framer-motion';
import { FileText } from 'lucide-react';

// Componentes UI
import { Card, Pagination, MobilePullRefresh, PageLoader, PageError, EmptyState, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD, toast } from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { InvoicesTable } from './components/InvoicesTable';
import { InvoiceCard, InvoiceCardSkeleton } from './components/InvoiceCard';
import { InvoiceFilters, type InvoiceSortBy } from './components/InvoiceFilters';

// API
import { fetchSellerInvoices, type InvoiceListItem, type InvoiceFilterParams } from '@/lib/api/orders';

// ============================================================================
// ANIMACIONES
// ============================================================================

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1
    }
  }
};

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export default function FacturasPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion() ?? false;

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: prefersReducedMotion
        ? { duration: 0.01 }
        : { type: 'spring', stiffness: 300, damping: 25 },
    },
  };

  // Estados
  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalInvoices, setTotalInvoices] = useState(0);
  const [filters, setFilters] = useState<InvoiceFilterParams>({ status: 'issued' });
  const [sortBy, setSortBy] = useState<InvoiceSortBy>('newest');

  // ==========================================================================
  // CARGA DE DATOS
  // ==========================================================================

  const isFirstLoad = React.useRef(true);

  useEffect(() => {
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      loadInvoices(true);
      return;
    }
    loadInvoices(false);
  }, [currentPage, filters]);

  const loadInvoices = async (isInitialLoad = false) => {
    if (isInitialLoad) {
      setIsLoading(true);
    } else {
      setIsTableLoading(true);
    }
    setError(null);

    try {
      const response = await fetchSellerInvoices({
        ...filters,
        page: currentPage,
        limit: 10,
      });

      if (response.error) {
        setError(response.error);
      } else if (response.data) {
        setInvoices(response.data.invoices);
        setTotalPages(Math.ceil(response.data.total / response.data.limit));
        setTotalInvoices(response.data.total);
      }
    } catch (err) {
      setError('Error al cargar las facturas');
    } finally {
      setIsLoading(false);
      setIsTableLoading(false);
    }
  };

  // ==========================================================================
  // HANDLERS
  // ==========================================================================

  const handleViewOrder = (orderId: string) => {
    router.push(`/dashboard/orders/${orderId}`);
  };

  const handleDownload = async (orderId: string) => {
    try {
      // Construir la URL de descarga directa
      const downloadUrl = `/api/v1/orders/seller/${orderId}/invoice/download`;
      window.open(downloadUrl, '_blank');
    } catch (err) {
      console.error('Error descargando factura:', err);
      toast({ title: 'Error al descargar la factura', description: 'Inténtalo de nuevo en unos segundos.', variant: 'error' });
    }
  };

  const handleFilterChange = (newFilters: InvoiceFilterParams) => {
    setFilters({ ...filters, ...newFilters });
    setCurrentPage(1); // Reset a página 1 al cambiar filtros
  };

  const handleClearFilters = () => {
    setFilters({ status: 'issued' });
    setCurrentPage(1);
  };

  // Orden aplicado sobre la página actual — el backend no expone todavía un
  // parámetro de orden para /orders/seller/invoices (misma limitación ya
  // documentada para /dashboard/orders).
  const sortedInvoices = React.useMemo(() => {
    const sorted = [...invoices];
    switch (sortBy) {
      case 'oldest':
        return sorted.sort((a, b) => new Date(a.issuedAt ?? 0).getTime() - new Date(b.issuedAt ?? 0).getTime());
      case 'amount-desc':
        return sorted.sort((a, b) => b.total - a.total);
      case 'amount-asc':
        return sorted.sort((a, b) => a.total - b.total);
      case 'newest':
      default:
        return sorted.sort((a, b) => new Date(b.issuedAt ?? 0).getTime() - new Date(a.issuedAt ?? 0).getTime());
    }
  }, [invoices, sortBy]);

  const handleRefresh = async () => {
    await loadInvoices();
  };

  // ==========================================================================
  // RENDER
  // ==========================================================================

  if (isFirstLoad.current && isLoading) {
    return <PageLoader message="Cargando facturas..." className="animate-fade-in" />;
  }

  if (error && !isFirstLoad.current) {
    return (
      <PageError
        title="Error al cargar"
        message={error}
        onRetry={loadInvoices}
      />
    );
  }

  return (
    <MobilePullRefresh onRefresh={handleRefresh}>
      <>
        {/* Cabecera */}
        <PageHeader
          title="Facturas de venta"
          description={`${totalInvoices} facturas en total`}
          badgeIcon={FileText}
          badgeText="Finanzas"
          tooltip="Facturas de venta"
          tooltipDetailed="La factura de cada pedido de un solo vendedor (los pedidos con productos de varios productores no generan factura individual). Las facturas que Origen te emite a ti (comisión, publicidad y créditos de IA) están en Finanzas → Facturas de Origen."
        />

        {/* Contenido principal */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className={`container mx-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8 space-y-5 sm:space-y-6 lg:space-y-8 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}
        >
          {/* Filtros */}
          <motion.div variants={itemVariants}>
            <InvoiceFilters
              filters={filters}
              onFilterChange={handleFilterChange}
              onClearFilters={handleClearFilters}
              totalInvoices={totalInvoices}
              sortBy={sortBy}
              onSortChange={setSortBy}
            />
          </motion.div>

          {/* Lista móvil / Tabla desktop */}
          <motion.div variants={itemVariants}>
            {invoices.length === 0 ? (
              <Card>
                <EmptyState
                  size="sm"
                  icon={<FileText className="w-6 h-6" />}
                  title={
                    filters.search || filters.dateFrom || filters.dateTo || (filters.status && filters.status !== 'issued')
                      ? "No hay facturas que coincidan"
                      : "Sin facturas"
                  }
                  description={
                    filters.search || filters.dateFrom || filters.dateTo || (filters.status && filters.status !== 'issued')
                      ? "Intenta con otros filtros o criterios de búsqueda."
                      : "Aún no tienes facturas emitidas."
                  }
                />
              </Card>
            ) : (
              <>
                {/* Móvil: lista de tarjetas */}
                <div className="space-y-3 block lg:hidden" aria-busy={isTableLoading || undefined}>
                  {isTableLoading
                    ? Array.from({ length: 5 }).map((_, i) => (
                        <InvoiceCardSkeleton key={i} />
                      ))
                    : sortedInvoices.map((invoice) => (
                        <InvoiceCard
                          key={invoice.orderId}
                          invoice={invoice}
                          onPress={handleViewOrder}
                          onDownload={handleDownload}
                        />
                      ))}
                </div>

                {/* Desktop: tabla */}
                <div className="hidden lg:block">
                  <InvoicesTable
                    invoices={sortedInvoices}
                    onDownload={handleDownload}
                    isLoading={isTableLoading}
                  />
                </div>

                {/* Paginación */}
                {totalPages > 1 && (
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                    className="mt-6"
                  />
                )}
              </>
            )}
          </motion.div>
        </motion.div>
      </>
    </MobilePullRefresh>
  );
}
