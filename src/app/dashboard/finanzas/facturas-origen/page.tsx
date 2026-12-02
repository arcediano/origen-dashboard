'use client';

/**
 * @page Finanzas - Facturas de Origen
 * @description Todo lo que Origen le factura al productor, en un solo sitio: la comisión mensual (con sus rectificativas),
 * la publicidad y las compras de créditos de IA. Las facturas que el productor emite a sus clientes están en
 * /dashboard/facturas («Facturas de venta»).
 *
 * Historial: nació como pestaña «Comisión» de /dashboard/facturas, pasó a Cuenta → Facturación (2026-09-09) y se mueve a
 * Finanzas (2026-12-02, petición del humano: facturación y cobros no son ajustes de la cuenta).
 */

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Receipt } from 'lucide-react';

import { Pagination, PageError, EmptyState, Card, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD, toast } from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { CommissionInvoicesTable } from '../../facturas/components/CommissionInvoicesTable';
import { CommissionInvoiceCard, CommissionInvoiceCardSkeleton } from '../../facturas/components/CommissionInvoiceCard';
import { CommissionCreditNotesSection } from './CommissionCreditNotesSection';
import { AiCreditPurchasesSection } from './AiCreditPurchasesSection';
import { AdInvoicesSection } from '../../account/publicidad/components/AdInvoicesSection';
import { fetchSellerCommissionInvoices, fetchSellerPayouts, type CommissionInvoiceItem } from '@/lib/api/orders';
import { commissionInvoiceNote, type PendingPayoutRef } from '@/lib/invoices/commission-invoice-note';

export default function FacturacionPage() {
  const [invoices, setInvoices] = useState<CommissionInvoiceItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [emptyNote, setEmptyNote] = useState<string | null>(null);

  const loadInvoices = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetchSellerCommissionInvoices({
        page: currentPage,
        limit: 10,
      });

      if (response.error) {
        setError(response.error);
      } else if (response.data) {
        setInvoices(response.data.items);
        setTotalPages(Math.ceil(response.data.total / response.data.limit));
        setTotal(response.data.total);
      }
    } catch (err) {
      setError('Error al cargar las facturas de comisión');
    } finally {
      setIsLoading(false);
    }
  };

  // Sin facturas: explica por qué (cuándo se libera su primer pago y en qué factura entrará su comisión).
  useEffect(() => {
    if (isLoading || error || invoices.length > 0) return;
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
  }, [isLoading, error, invoices.length]);

  useEffect(() => {
    loadInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  const handleDownload = async (id: string) => {
    try {
      const downloadUrl = `/api/v1/orders/seller/commission-invoices/${id}/download`;
      window.open(downloadUrl, '_blank');
    } catch (err) {
      console.error('Error descargando factura de comisión:', err);
      toast({ title: 'Error al descargar la factura', description: 'Inténtalo de nuevo en unos segundos.', variant: 'error' });
    }
  };

  return (
    <div className="w-full">
      <PageHeader
        title="Facturas de Origen"
        description="Lo que Origen te factura: comisión mensual, publicidad y créditos de IA"
        badgeIcon={Receipt}
        badgeText="Finanzas"
        tooltip="Facturas de Origen"
        tooltipDetailed="Los documentos fiscales que Origen te emite a ti: la comisión de tus ventas (cada día 2 del mes siguiente), las reservas de publicidad y las compras de créditos de IA. Las facturas que tú emites a tus clientes están en Facturas de venta."
      />

      <div className={`container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8 space-y-6`}>
        <p className="text-sm text-text-subtle">
          ¿Buscas las facturas que tú emites a tus clientes?{' '}
          <Link href="/dashboard/facturas" className="font-medium text-hoja-tinta underline-offset-2 hover:underline">
            Ver facturas de venta
          </Link>
        </p>

        <section aria-labelledby="commission-heading" className="space-y-3">
          <div>
            <h2 id="commission-heading" className="text-base font-bold text-origen-bosque sm:text-lg">Comisión mensual</h2>
            <p className="text-sm text-text-subtle">
              {total} {total === 1 ? 'factura' : 'facturas'} · Origen la emite el día 2 de cada mes con las comisiones de tus ventas del mes anterior.
            </p>
          </div>
        {isLoading && invoices.length === 0 ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <CommissionInvoiceCardSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <PageError title="Error al cargar" message={error} onRetry={loadInvoices} />
        ) : invoices.length === 0 ? (
          <Card>
            <EmptyState
              size="sm"
              icon={<Receipt className="w-6 h-6" />}
              title="Sin facturas de comisión"
              description={emptyNote ?? 'La factura mensual de comisión de Origen aparecerá aquí en cuanto se emita (se genera automáticamente el día 2 de cada mes).'}
            />
          </Card>
        ) : (
          <>
            {/* Móvil: lista de tarjetas */}
            <div className="space-y-3 block lg:hidden" aria-busy={isLoading || undefined}>
              {invoices.map((invoice) => (
                <CommissionInvoiceCard
                  key={invoice.id}
                  invoice={invoice}
                  onDownload={handleDownload}
                />
              ))}
            </div>

            {/* Desktop: tabla */}
            <div className="hidden lg:block">
              <CommissionInvoicesTable
                invoices={invoices}
                onDownload={handleDownload}
                isLoading={isLoading}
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
        </section>

        {!isLoading && !error && <CommissionCreditNotesSection />}
        {!isLoading && !error && <AdInvoicesSection />}
        {!isLoading && !error && <AiCreditPurchasesSection />}
      </div>
    </div>
  );
}
