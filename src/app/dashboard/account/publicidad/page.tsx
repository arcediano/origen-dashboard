'use client';

/**
 * Campañas y rendimiento (menú Marketing → Publicidad): reservar un punto, el rendimiento medido y las campañas del productor.
 * Las facturas de publicidad viven en Finanzas → Facturación → Comisiones y servicios (aquí solo hay un enlace). Diseñada primero para móvil:
 * una columna, bloques completos y rejilla de dos columnas desde escritorio.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, EyeOff, Megaphone, Receipt, RefreshCw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  MobilePullRefresh,
  NAV_HEIGHT_MOBILE_DASHBOARD,
  PageError,
  PageLoader,
  appShellPaddingClass,
  toast,
} from '@arcediano/ux-library';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { deleteCampaign, fetchMyCampaigns, type Campaign } from '@/lib/api/campaigns';
import { CampanasFilters } from './components/CampanasFilters';
import { CampaignRow } from './components/CampaignRow';
import { PLACEMENT_LABELS } from './components/CampaignCard';
import type { CampaignFilter } from './components/CampanasFilters';
import { campaignPhase, isHistoryPhase } from '@/lib/campaign-phase';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { CampaignPerformance } from './components/CampaignPerformance';
import { useReadiness } from '@/contexts/ReadinessContext';
import { buildVisibilityAlert, campaignsPausedText } from '@/lib/readiness-blockers';

export default function PublicidadPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<CampaignFilter>('ALL');
  const { readiness } = useReadiness();
  const [search, setSearch] = useState('');
  const isFirstLoad = useRef(true);
  const showPageLoader = useDelayedLoading(isFirstLoad.current && loading);

  const load = useCallback(
    async (initial = false) => {
      if (initial) setLoading(true);
      else setRefreshing(true);
      setError(null);
      const result = await fetchMyCampaigns({ limit: 100 });
      setLoading(false);
      setRefreshing(false);
      if (result.error) setError(result.error);
      else if (result.data) {
        setCampaigns(result.data.data);
        isFirstLoad.current = false;
      }
    },
    [],
  );

  useEffect(() => {
    void load(isFirstLoad.current);
  }, [load]);

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar esta campaña en borrador?')) return;
    const result = await deleteCampaign(id);
    if (result.error) toast({ title: 'Error al eliminar la campaña', description: result.error, variant: 'error' });
    else void load();
  };

  if (showPageLoader) return <PageLoader message="Cargando publicidad..." className="animate-fade-in" />;
  if (error && !loading) return <PageError title="Error al cargar la publicidad" message={error} onRetry={() => void load()} />;

  // «Activa» es solo lo que se ve ahora: una aprobada cuyo periodo no ha empezado está programada, y una vencida, finalizada.
  const phases = new Map(campaigns.map((c) => [c.id, campaignPhase(c)]));
  const count = (p: string) => campaigns.filter((c) => phases.get(c.id) === p).length;
  const active = count('ACTIVE');
  const scheduled = count('SCHEDULED');
  const pending = count('PENDING_REVIEW');
  const historyCount = campaigns.filter((c) => isHistoryPhase(phases.get(c.id)!)).length;

  // Sin perfil visible la publicidad no se emite (sigue pagada): se avisa aquí, donde el productor mira sus campañas.
  const visibilityAlert = buildVisibilityAlert(readiness);

  const q = search.trim().toLowerCase();
  const byFilter = campaigns.filter((c) => {
    const phase = phases.get(c.id)!;
    if (statusFilter === 'ALL') return !isHistoryPhase(phase);
    if (statusFilter === 'HISTORY') return isHistoryPhase(phase);
    return phase === statusFilter;
  });
  const visible = q ? byFilter.filter((c) => (c.headline ?? '').toLowerCase().includes(q) || c.productSlug.toLowerCase().includes(q)) : byFilter;

  return (
    <div className="w-full">
      <MobilePullRefresh onRefresh={async () => { await load(); }}>
        <div className={`container mx-auto space-y-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
          <PageHeader
            title="Campañas y rendimiento"
            description="Reserva puntos en la web y la app y comprueba cómo funcionan tus campañas."
            badgeText="Publicidad"
            badgeIcon={Megaphone}
            tooltip="Publicidad"
            tooltipDetailed="Aquí ves cuántas veces se ha visto y pulsado tu publicidad y el estado de cada campaña. Las facturas de publicidad están en Finanzas → Facturación → Comisiones y servicios."
            actions={
              // En móvil el botón junto al título lo apretaba en tres líneas: allí va en su propia fila (abajo).
              <Link href="/dashboard/account/publicidad/reservar" className="hidden sm:block">
                <Button variant="primary" size="sm" data-testid="reserve-cta">
                  <Megaphone className="h-4 w-4" aria-hidden="true" />
                  Reservar publicidad
                </Button>
              </Link>
            }
          />

          <Link href="/dashboard/account/publicidad/reservar" className="-mt-2 block sm:hidden">
            <Button variant="primary" size="lg" fullWidth data-testid="reserve-cta-mobile">
              <Megaphone className="h-4 w-4" aria-hidden="true" />
              Reservar publicidad
            </Button>
          </Link>

          {visibilityAlert && (
            <div
              role="alert"
              data-testid="ads-not-visible-alert"
              className="flex items-start gap-3 rounded-2xl border border-feedback-danger/30 border-l-4 border-l-feedback-danger bg-surface-alt p-4 shadow-subtle"
            >
              <EyeOff className="mt-0.5 h-5 w-5 shrink-0 text-feedback-danger-text" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-origen-bosque">Tu publicidad está en pausa</p>
                <p className="text-sm text-text-subtle">
                  Mientras tu perfil no sea visible para los compradores, ninguna de tus campañas se muestra en la web ni en la app.{' '}
                  {active > 0 ? campaignsPausedText(active) : 'Las que reserves tampoco se mostrarán hasta que vuelvas a ser visible.'}
                </p>
                {visibilityAlert.action && (
                  <Link href={visibilityAlert.action.href} className="mt-2 inline-block text-sm font-semibold text-hoja-tinta underline">
                    {visibilityAlert.action.label}
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Rendimiento: cifras, serie diaria y desglose */}
          <CampaignPerformance placementLabels={PLACEMENT_LABELS} />

          {/* Mis campañas */}
          <section aria-labelledby="my-campaigns-heading" className="space-y-3">
            <div className="flex items-end justify-between gap-2">
              <div>
                <h2 id="my-campaigns-heading" className="text-lg font-semibold text-origen-bosque">
                  Mis campañas
                </h2>
                {campaigns.length === 0 ? (
                  <p className="text-sm text-text-subtle">Aún no tienes campañas</p>
                ) : (
                  <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Resumen de campañas" data-testid="campaign-summary">
                    <li><Badge variant="success" size="sm">{active} {active === 1 ? 'activa' : 'activas'}</Badge></li>
                    {scheduled > 0 && <li><Badge variant="leaf" size="sm">{scheduled} {scheduled === 1 ? 'programada' : 'programadas'}</Badge></li>}
                    <li><Badge variant="warning" size="sm">{pending} en revisión</Badge></li>
                    {historyCount > 0 && <li><Badge variant="neutral" size="sm">{historyCount} en el historial</Badge></li>}
                  </ul>
                )}
              </div>
              <Button variant="ghost" size="sm" className="!w-auto shrink-0" onClick={() => void load()} aria-label="Actualizar campañas">
                <RefreshCw className={`h-4 w-4 ${loading || refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              </Button>
            </div>

            <CampanasFilters
              statusFilter={statusFilter}
              onStatusChange={setStatusFilter}
              search={search}
              onSearchChange={setSearch}
              totalCampaigns={visible.length}
            />

            {refreshing ? (
              <div className="space-y-3" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-36 animate-pulse rounded-2xl border border-border-subtle bg-surface-alt" />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <Card className="!rounded-2xl">
                <EmptyState
                  size="sm"
                  icon={<Megaphone className="h-6 w-6" />}
                  title={campaigns.length === 0 ? 'Sin campañas' : 'Sin resultados'}
                  description={
                    campaigns.length === 0
                      ? 'Reserva un punto de publicidad para empezar a promocionar tus productos.'
                      : 'No hay campañas que coincidan con la búsqueda o el filtro aplicado.'
                  }
                />
              </Card>
            ) : (
              <ul className="space-y-2" aria-label="Campañas">
                {visible.map((c) => (
                  <CampaignRow key={c.id} campaign={c} onDelete={(id) => void handleDelete(id)} />
                ))}
              </ul>
            )}
          </section>

          {/* Las facturas de publicidad viven en Finanzas */}
          <Link
            href="/dashboard/finanzas/facturacion?tab=comisiones"
            className="flex items-center gap-3 rounded-2xl border border-border bg-surface-alt p-4 shadow-subtle transition-colors hover:border-origen-pradera"
            data-testid="ad-invoices-link"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-origen-pastel">
              <Receipt className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-origen-bosque">Facturas de publicidad</span>
              <span className="block text-sm text-text-subtle">Las encuentras en Finanzas → Facturación → Comisiones y servicios, con sus rectificativas.</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-origen-pino" aria-hidden="true" />
          </Link>
        </div>
      </MobilePullRefresh>
    </div>
  );
}
