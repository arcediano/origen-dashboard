/**
 * @file stats-grid.tsx
 * @description Grid de tarjetas de estadísticas del dashboard principal.
 * Usa StatCard / StatGrid de @arcediano/ux-library (diseño unificado).
 */

'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, ShoppingBag, DollarSign, Star, ChevronRight, Sparkles } from 'lucide-react';
import { StatCard, StatGrid, Card, EmptyState } from '@arcediano/ux-library';
import type { StatGridItem } from '@arcediano/ux-library';
import { itemVariants } from '../layout/dashboard-shell';
import type { DashboardStats } from '../../types';

interface StatsGridProps {
  stats: DashboardStats | null;
  isLoading?: boolean;
  className?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
}

// Valores por defecto para mostrar mientras carga
const DEFAULT_STATS: DashboardStats = {
  profileViews: { today: 0, trend: { value: 0, isPositive: true } },
  orders: { today: 0, trend: { value: 0, isPositive: true } },
  revenue: { today: 0, trend: { value: 0, isPositive: true } },
  rating: { average: 0, total: 0 },
};

export function StatsGrid({
  stats,
  isLoading = false,
  className,
  collapsible = false,
  defaultCollapsed = false
}: StatsGridProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const displayStats = stats || DEFAULT_STATS;

  // Mostrar mensaje si no hay datos
  const isEmpty = !isLoading && stats &&
    stats.profileViews.today === 0 &&
    stats.orders.today === 0 &&
    stats.revenue.today === 0;

  const statsItems: StatGridItem[] = [
    {
      label: 'Visitas hoy',
      value: displayStats.profileViews.today,
      // Solo visitas al perfil del productor (no a fichas de producto, que se
      // cuentan aparte). Deduplicadas por IP en 24h, no por dispositivo: dos
      // visitas desde la misma red (p. ej. PC y móvil por el mismo wifi)
      // cuentan como una sola; desde redes distintas, como dos.
      subtitle: 'Por IP, 24h',
      icon: <Eye />,
      variant: 'pradera',
      trend: displayStats.profileViews.trend
        ? { value: displayStats.profileViews.trend.value, isPositive: displayStats.profileViews.trend.isPositive }
        : undefined,
    },
    {
      label: 'Pedidos hoy',
      value: displayStats.orders.today,
      icon: <ShoppingBag />,
      variant: 'pradera',
      trend: displayStats.orders.trend
        ? { value: displayStats.orders.trend.value, isPositive: displayStats.orders.trend.isPositive }
        : undefined,
    },
    {
      label: 'Ingresos hoy',
      value: `${displayStats.revenue.today}€`,
      icon: <DollarSign />,
      variant: 'hoja',
      trend: displayStats.revenue.trend
        ? { value: displayStats.revenue.trend.value, isPositive: displayStats.revenue.trend.isPositive }
        : undefined,
    },
    {
      label: 'Valoración',
      value: displayStats.rating.average.toFixed(1),
      subtitle: `${displayStats.rating.total} reseñas`,
      icon: <Star />,
      variant: 'bosque',
    },
  ];

  return (
    <motion.div
      variants={itemVariants}
      className={`${className || ''}`}
    >
      {collapsible && (
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="flex items-center gap-2 mb-4 text-origen-bosque hover:text-origen-pino transition-colors"
        >
          <ChevronRight className={`w-4 h-4 transition-transform ${isCollapsed ? '' : 'rotate-90'}`} />
          <span>Estadísticas {isCollapsed ? '(mostrar)' : '(ocultar)'}</span>
        </button>
      )}

      {isEmpty ? (
        <Card className="bg-surface-alt">
          <EmptyState
            icon={<Sparkles className="h-8 w-8" />}
            title="Tu panel está listo"
            description="Los datos aparecerán en cuanto tengas visitas o pedidos en tu tienda."
            action={{ label: 'Añadir producto', href: '/dashboard/products' }}
            size="sm"
          />
        </Card>
      ) : !isCollapsed && (
        isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6" role="status" aria-label="Cargando estadísticas">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl border border-border-subtle bg-surface-alt p-4">
                <div className="h-3 w-1/2 rounded bg-origen-pastel" />
                <div className="mt-4 h-6 w-2/3 rounded bg-origen-pastel" />
              </div>
            ))}
          </div>
        ) : (
          <StatGrid items={statsItems} columns={4} />
        )
      )}
    </motion.div>
  );
}
