/**
 * @page ProducerDashboard
 * @description Dashboard principal - Refactorizado con componentes modulares
 */

'use client';

import { ADS_ENABLED } from '@/lib/ads-enabled';
import { useState, useEffect, useMemo, useRef } from 'react';
import { PageLoader, PageError, ToggleGroup, ToggleGroupItem } from '@arcediano/ux-library';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { DashboardFooter } from '@/app/dashboard/components/footer/DashboardFooter';
import {
  AlertList,
  DashboardShell,
  StatsGrid,
  OrdersSummary,
  TopProducts,
  WelcomeHeader,
  SalesChart,
  VisitsChart,
} from '@/components/features/dashboard';
import type { DashboardAlert } from '@/components/features/dashboard';
import { buildVisibilityAlert } from '@/lib/readiness-blockers';
import { ReturnAddressNotice } from '@/components/features/dashboard/components/return-address-notice';
import { TodayTasksCard } from '@/components/features/dashboard/components/today-tasks-card';
import { fetchMyCampaigns } from '@/lib/api/campaigns';

// Hooks
import {
  useDashboardStats,
  useRecentOrders,
  useTopProducts,
} from '@/components/features/dashboard/hooks';
import { useAuth } from '@/contexts/AuthContext';
import { useReadiness } from '@/contexts/ReadinessContext';
import { SellChecklistCard } from '@/components/features/verification/SellChecklistCard';

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export default function ProducerDashboard() {
  const [chartPeriod, setChartPeriod] = useState<'7d' | '6m' | '1y'>('6m');
  const { user } = useAuth();
  const isFirstLoad = useRef(true);
  // Compartido con DashboardHeader/UserMenu vía ReadinessProvider (antes cada
  // uno pedía getMyReadiness() por su cuenta, duplicando la petición).
  const { readiness, refetch: refetchReadiness } = useReadiness();

  // Al volver desde «Cobros» u otra sección el estado de pago puede haber cambiado: se actualiza al entrar.
  useEffect(() => {
    void refetchReadiness();
  }, [refetchReadiness]);

  // Campañas activas: solo se consultan si el productor no es visible, para avisar de que tampoco se emiten.
  const [activeCampaigns, setActiveCampaigns] = useState(0);
  const notVisible = readiness != null && !readiness.canSubmitProducts;
  useEffect(() => {
    // Con la publicidad aparcada no hay campañas que avisar (ver `lib/ads-enabled`).
    if (!notVisible || !ADS_ENABLED) {
      setActiveCampaigns(0);
      return;
    }
    let cancelled = false;
    void fetchMyCampaigns({ status: 'ACTIVE', limit: 1 }).then((res) => {
      if (!cancelled) setActiveCampaigns(res.data?.total ?? 0);
    });
    return () => {
      cancelled = true;
    };
  }, [notVisible]);

  // Hooks para datos
  const {
    stats: realStats,
    isLoading: statsLoading,
    pendingOrders,
    error: statsError,
    refetch: refetchStats,
  } = useDashboardStats();
  const { orders: realOrders, isLoading: ordersLoading, error: ordersError, refetch: refetchOrders } = useRecentOrders(3);
  const { products: realProducts, isLoading: productsLoading, error: productsError, refetch: refetchProducts } = useTopProducts(3);

  const showPageLoader = useDelayedLoading(isFirstLoad.current && statsLoading);

  // Marcar primera carga como completada cuando los datos lleguen
  useEffect(() => {
    if (!statsLoading && realStats) {
      isFirstLoad.current = false;
    }
  }, [statsLoading, realStats]);

  // BUG FIX: usar el nombre real del usuario autenticado en lugar del hardcodeado 'María'
  const userName = user?.firstName ?? 'Productor';

  const alerts = useMemo<DashboardAlert[]>(() => {
    const dashboardAlerts: DashboardAlert[] = [];

    // ── Visibilidad: la tarjeta «Qué te falta para vender» ya explica por qué la tienda no se ve; aquí solo se avisa si
    // hay campañas de publicidad activas que tampoco se emiten mientras tanto. ──
    const visibilityAlert = activeCampaigns > 0 ? buildVisibilityAlert(readiness, activeCampaigns) : null;
    if (visibilityAlert) dashboardAlerts.push(visibilityAlert);

    // ── Alertas de Stripe (Estado de cuenta de pago) ──────────────────────────────
    if (readiness?.payment) {
      const { status } = readiness.payment;

      // RESTRICTED: Bloqueo activo — no puede cobrar
      if (status === 'RESTRICTED') {
        dashboardAlerts.push({
          id: 'payment-restricted',
          type: 'error',
          title: 'Tus cobros están pausados',
          description: 'Stripe ha restringido tu cuenta y no puedes recibir pagos hasta resolverlo. Tus productos pueden dejar de ser visibles mientras tanto.',
          dismissible: false,
          action: {
            label: 'Resolver ahora',
            href: '/dashboard/settings/payout-account',
          },
        });
      }

      // PENDING_VERIFICATION: el productor ya envió sus datos y Stripe los está validando
      if (status === 'PENDING_VERIFICATION' && readiness.payment.requirementsDue.length === 0) {
        dashboardAlerts.push({
          id: 'payment-pending-verification',
          type: 'accent',
          title: 'Stripe está validando tu cuenta de cobro',
          description: 'Has completado el alta y Stripe está comprobando tus datos. Suele tardar unos minutos, y como máximo 1-2 días laborables. Te avisaremos cuando tus cobros estén activos; mientras tanto no podrás recibir pagos.',
          dismissible: false,
          action: {
            label: 'Ver estado de cobros',
            href: '/dashboard/settings/payout-account',
          },
        });
      }

      // ACTION_REQUIRED: Cuenta operativa pero con verificacion pendiente
      if (status === 'ACTION_REQUIRED') {
        dashboardAlerts.push({
          id: 'payment-action-required',
          type: 'warning',
          title: 'Tu cuenta de Stripe necesita atención',
          description: 'Stripe pide información adicional para mantener tus cobros activos. Resuelvelo antes de que se restrinja tu cuenta.',
          dismissible: true,
          action: {
            label: 'Revisar cobros',
            href: '/dashboard/settings/payout-account',
          },
        });
      }
    }

    if (pendingOrders > 0) {
      dashboardAlerts.push({
        id: 'pending-orders',
        type: 'success',
        title: 'Hay pedidos que requieren atención',
        description: `Tienes ${pendingOrders} pedido(s) pendiente(s) de revisar o procesar.`,
        dismissible: false,
      });
    }

    return dashboardAlerts;
  }, [pendingOrders, readiness, activeCampaigns]);

  if (showPageLoader) {
    return <PageLoader message="Cargando dashboard..." className="animate-fade-in" />;
  }

  // Mostrar PageError si hay errores críticos
  if (statsError || ordersError || productsError) {
    return (
      <PageError
        title="Error al cargar el dashboard"
        message={statsError || ordersError || productsError || 'Algo salió mal'}
        onRetry={() => {
          void Promise.all([refetchStats(), refetchOrders(), refetchProducts()]);
        }}
      />
    );
  }

  return (
    <div className="w-full">
      {/* Header */}
      <div className="bg-transparent">
        <div className="container mx-auto px-4 py-3 sm:px-6 sm:py-4 lg:py-6">
          <WelcomeHeader userName={userName} showViewStoreButton={false} />
        </div>
      </div>

      {/* Contenido principal */}
      <DashboardShell>
        <SellChecklistCard hideWhenVisible />
        <ReturnAddressNotice />
        <TodayTasksCard />
        {alerts.length > 0 && <AlertList alerts={alerts} />}

        <StatsGrid
          stats={realStats}
          isLoading={statsLoading}
          collapsible={false}
        />

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Rendimiento comercial</h3>
            <ToggleGroup
              type="single"
              value={chartPeriod}
              onValueChange={(v) => v && setChartPeriod(v as '7d' | '6m' | '1y')}
            >
              <ToggleGroupItem className="min-h-11 sm:min-h-0" value="7d">7D</ToggleGroupItem>
              <ToggleGroupItem className="min-h-11 sm:min-h-0" value="6m">6M</ToggleGroupItem>
              <ToggleGroupItem className="min-h-11 sm:min-h-0" value="1y">1A</ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {statsLoading && !realStats ? (
              <div className="h-64 animate-pulse rounded-2xl bg-origen-pastel/20" />
            ) : (
              <SalesChart period={chartPeriod} />
            )}
            {statsLoading && !realStats ? (
              <div className="h-64 animate-pulse rounded-2xl bg-origen-pastel/20" />
            ) : (
              <VisitsChart period={chartPeriod} />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:items-start">
          <OrdersSummary orders={realOrders} isLoading={ordersLoading} className="lg:col-span-2" />
          <TopProducts products={realProducts} isLoading={productsLoading} />
        </div>
      </DashboardShell>

      <DashboardFooter />
    </div>
  );
}
