/**
 * @page ReviewsPage
 * @description Panel principal de gestión de reseñas — "Bosque Comercial" v5.5.
 *
 * Estado de carga unificado con Productos y Pedidos:
 *   - Carga inicial: PageLoader (pantalla completa)
 *   - Recarga por filtros/paginación (isTableLoading):
 *       · Móvil: MobileCardList con renderSkeleton (ReviewCardSkeleton)
 *       · Desktop: ReviewsList con isLoading=true (ReviewsListSkeleton inline)
 *   No se usa overlay con Spinner en ningún caso.
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, useReducedMotion, type Variants } from 'framer-motion';
import { MessageSquare } from 'lucide-react';

// Componentes UI
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { ReviewHeader } from './components/ReviewHeader';
import { ReviewFilters } from './components/ReviewFilters';
import { ReviewsList } from './components/ReviewsList';
import { ReviewFlagDialog, type ReviewFlagReason } from './components/ReviewFlagDialog';
import { ReviewCard, ReviewCardSkeleton } from './components/ReviewCard';
import { Card, EmptyState, MobileCardList, Pagination, MobilePullRefresh, toast, PageLoader, PageError, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';

// Hooks y API
import { fetchReviews, addReviewResponse, flagReview, markReviewHelpful } from '@/lib/api/reviews';
import type { Review, ReviewFilters as ReviewFiltersType, ReviewSortBy } from '@/types/review';

// ============================================================================
// ANIMACIONES
// ============================================================================

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export default function ReviewsPage() {
  const searchParams = useSearchParams();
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

  const [reviews, setReviews]             = useState<Review[]>([]);
  const [stats, setStats]                 = useState<any>(null);
  const [isLoading, setIsLoading]         = useState(true);
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [error, setError]                 = useState<string | null>(null);
  const [filters, setFilters]             = useState<ReviewFiltersType>({});
  const [sortBy, setSortBy]               = useState<ReviewSortBy>('');
  const [currentPage, setCurrentPage]     = useState(1);
  const [totalPages, setTotalPages]       = useState(1);
  const [totalReviews, setTotalReviews]   = useState(0);
  const [flagTarget, setFlagTarget]       = useState<Review | null>(null);

  const isFirstLoad = React.useRef(true);

  // ── Aplica filtro de producto desde query param al primer render ──────────────
  useEffect(() => {
    const productId = searchParams.get('product');
    if (productId && isFirstLoad.current) {
      setFilters((prev) => ({ ...prev, product: productId }));
    }
  }, [searchParams]);

  useEffect(() => {
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      loadReviews(true);
      return;
    }
    loadReviews(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, sortBy, currentPage]);

  const loadReviews = async (isInitialLoad = false) => {
    if (isInitialLoad) {
      setIsLoading(true);
    } else {
      setIsTableLoading(true);
    }
    setError(null);
    try {
      const response = await fetchReviews({ page: currentPage, limit: 10, filters, sort: sortBy });
      if (response.error) {
        setError(response.error);
      } else if (response.data) {
        setReviews(response.data.reviews);
        setStats(response.data.stats);
        setTotalPages(Math.ceil(response.data.meta.total / 10));
        setTotalReviews(response.data.meta.total);
      }
    } catch {
      setError('Error al cargar las reseñas');
    } finally {
      setIsLoading(false);
      setIsTableLoading(false);
    }
  };

  const handleRespond = async (reviewId: string, response: string) => {
    const res = await addReviewResponse(reviewId, { authorId: '', authorName: '', content: response });
    if (res.error) {
      toast({ title: 'Error al responder', description: res.error, variant: 'error' });
    } else {
      toast({ title: 'Respuesta enviada correctamente', variant: 'success' });
      loadReviews();
    }
  };

  /** Abre el diálogo de reporte (motivo + confirmación) para la reseña indicada. */
  const handleRequestFlag = (reviewId: string) => {
    const target = reviews.find((r) => r.id === reviewId);
    if (target) setFlagTarget(target);
  };

  /** Envía el reporte ya confirmado. Devuelve `true` si se registró. */
  const handleConfirmFlag = async (
    reviewId: string,
    reason: ReviewFlagReason,
    description?: string,
  ): Promise<boolean> => {
    const res = await flagReview(reviewId, reason, description);
    if (res.error) {
      toast({ title: 'No se pudo reportar la reseña', description: res.error, variant: 'error' });
      return false;
    }
    toast({ title: 'Reseña reportada', description: 'El equipo de Origen la revisará.', variant: 'success' });
    loadReviews();
    return true;
  };

  const handleHelpful = async (reviewId: string, helpful: boolean) => {
    const res = await markReviewHelpful(reviewId, helpful);
    if (res.error) {
      toast({ title: 'Error', description: res.error, variant: 'error' });
      return;
    }
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              helpful:    helpful  ? r.helpful    + 1 : r.helpful,
              notHelpful: !helpful ? r.notHelpful + 1 : r.notHelpful,
            }
          : r,
      ),
    );
  };

  const handleFilterChange = (newFilters: ReviewFiltersType) => {
    setFilters((prev) => {
      const merged = { ...prev, ...newFilters };
      // Un filtro quitado llega como `undefined`: se elimina la clave para que `hasActiveFilters` sea fiable.
      (Object.keys(merged) as (keyof ReviewFiltersType)[]).forEach((k) => {
        if (merged[k] === undefined) delete merged[k];
      });
      return merged;
    });
    setCurrentPage(1);
  };

  const handleSortChange = (value: ReviewSortBy) => {
    setSortBy(value);
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setFilters({});
    setCurrentPage(1);
  };

  const hasActiveFilters = Object.keys(filters).length > 0;

  // ── Carga inicial: PageLoader de pantalla completa ────────────────────────
  if (isFirstLoad.current && isLoading) return <PageLoader message="Cargando reseñas..." className="animate-fade-in" />;

  if (error && !isFirstLoad.current) return <PageError title="Error al cargar" message={error} onRetry={loadReviews} />;

  const handleRefresh = async () => { await loadReviews(); };

  return (
    <MobilePullRefresh onRefresh={handleRefresh}>
      <>
        {/* Cabecera */}
        <PageHeader
          title="Reseñas"
          description="Gestiona, responde y modera las valoraciones de tus productos y productores"
          badgeIcon={MessageSquare}
          badgeText="Reseñas"
          tooltip="Reseñas"
          tooltipDetailed="Gestiona las reseñas de productos y productores, responde a tus clientes y reporta contenido inapropiado."
        />

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className={`container mx-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8 space-y-5 sm:space-y-6 lg:space-y-8 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}
        >
          {/* Cabecera: ReviewSummary (desktop) + 4 KPIs 2×2 */}
          {stats && (
            <motion.div variants={itemVariants}>
              <ReviewHeader stats={stats} isLoading={isTableLoading} />
            </motion.div>
          )}

          {/* Contenido principal: filtros + lista */}
          <motion.div variants={itemVariants}>
            <div className="space-y-5 sm:space-y-6">

              <ReviewFilters
                filters={filters}
                onFilterChange={handleFilterChange}
                onClearFilters={handleClearFilters}
                sortBy={sortBy}
                onSortChange={handleSortChange}
                totalReviews={totalReviews}
              />

              {reviews.length === 0 ? (
                <Card>
                  <EmptyState
                    size="sm"
                    icon={<MessageSquare className="w-6 h-6" />}
                    title={hasActiveFilters ? 'No hay reseñas' : 'Aún no tienes reseñas'}
                    description={
                      hasActiveFilters
                        ? 'No se encontraron reseñas con los filtros seleccionados.'
                        : 'Cuando tus productos reciban reseñas, aparecerán aquí.'
                    }
                  />
                </Card>
              ) : (
                <div>
                  {/* Móvil (< lg): MobileCardList con skeleton */}
                  <MobileCardList
                    className="block lg:hidden mb-4"
                    isLoading={isTableLoading}
                    renderSkeleton={() => <ReviewCardSkeleton />}
                    skeletonCount={5}
                  >
                    {reviews.map((review) => (
                      <ReviewCard
                        key={review.id}
                        review={review}
                        onRespond={handleRespond}
                        onFlag={handleRequestFlag}
                      />
                    ))}
                  </MobileCardList>

                  {/* Desktop (>= lg): ReviewsList con isLoading skeleton */}
                  <div className="hidden lg:block">
                    <ReviewsList
                      reviews={reviews}
                      onRespond={handleRespond}
                      onFlag={handleRequestFlag}
                      onHelpful={handleHelpful}
                      isLoading={isTableLoading}
                      skeletonCount={5}
                    />
                  </div>

                  {totalPages > 1 && (
                    <Pagination
                      currentPage={currentPage}
                      totalPages={totalPages}
                      onPageChange={setCurrentPage}
                      className="mt-6"
                    />
                  )}
                </div>
              )}
            </div>

          </motion.div>
        </motion.div>

        <ReviewFlagDialog
          review={flagTarget}
          onClose={() => setFlagTarget(null)}
          onConfirm={handleConfirmFlag}
        />
      </>
    </MobilePullRefresh>
  );
}
