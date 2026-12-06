'use client';

/**
 * Publicidad (Mi cuenta): todo lo de publicidad en un solo sitio — reservar un punto, el rendimiento medido, las campañas del
 * productor y sus facturas. Diseñada primero para móvil: una columna, bloques completos (nada partido en varias tarjetas pequeñas)
 * y la acción principal a ancho completo.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Megaphone, RefreshCw } from 'lucide-react';
import {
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
import { deleteCampaign, fetchMyCampaigns, type Campaign, type CampaignStatus } from '@/lib/api/campaigns';
import { CampanasFilters } from './components/CampanasFilters';
import { CampaignCard, PLACEMENT_LABELS } from './components/CampaignCard';
import { CampaignPerformance } from './components/CampaignPerformance';
import { AdInvoicesSection } from './components/AdInvoicesSection';

export default function PublicidadPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<CampaignStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const isFirstLoad = useRef(true);
  const showPageLoader = useDelayedLoading(isFirstLoad.current && loading);

  const load = useCallback(
    async (initial = false) => {
      if (initial) setLoading(true);
      else setRefreshing(true);
      setError(null);
      const result = await fetchMyCampaigns({ status: statusFilter === 'ALL' ? undefined : statusFilter, limit: 50 });
      setLoading(false);
      setRefreshing(false);
      if (result.error) setError(result.error);
      else if (result.data) {
        setCampaigns(result.data.data);
        isFirstLoad.current = false;
      }
    },
    [statusFilter],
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

  const active = campaigns.filter((c) => c.status === 'ACTIVE').length;
  const pending = campaigns.filter((c) => c.status === 'PENDING_REVIEW').length;
  const summary = campaigns.length === 0 ? 'Aún no tienes campañas' : `${active} ${active === 1 ? 'activa' : 'activas'} · ${pending} en revisión · ${campaigns.length} en total`;

  const q = search.trim().toLowerCase();
  const visible = q ? campaigns.filter((c) => (c.headline ?? '').toLowerCase().includes(q) || c.productSlug.toLowerCase().includes(q)) : campaigns;

  return (
    <div className="w-full">
      <MobilePullRefresh onRefresh={async () => { await load(); }}>
        <div className={`container mx-auto space-y-5 px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
          {/* Cabecera: título, una frase y la acción principal a ancho completo en móvil */}
          <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold text-origen-bosque sm:text-2xl">Publicidad</h1>
              <p className="mt-0.5 text-sm text-text-subtle">Reserva puntos en la web y la app y mira cómo funcionan.</p>
            </div>
            <Link href="/dashboard/account/publicidad/reservar" className="sm:shrink-0">
              <Button variant="primary" className="w-full sm:w-auto" data-testid="reserve-cta">
                <Megaphone className="h-4 w-4" aria-hidden="true" />
                Reservar publicidad
              </Button>
            </Link>
          </header>

          {/* Rendimiento: cifras, serie diaria y desglose en un solo bloque */}
          <CampaignPerformance placementLabels={PLACEMENT_LABELS} summary={summary} />

          {/* Mis campañas */}
          <section aria-labelledby="my-campaigns-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="my-campaigns-heading" className="text-base font-semibold text-origen-bosque">
                Mis campañas
              </h2>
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
                  <div key={i} className="h-24 animate-pulse rounded-2xl bg-origen-pastel/30" />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <Card>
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
              <div className="grid gap-3 lg:grid-cols-2">
                {visible.map((c) => (
                  <CampaignCard key={c.id} campaign={c} onDelete={(id) => void handleDelete(id)} />
                ))}
              </div>
            )}
          </section>

          {/* Facturas de publicidad (y rectificativas) */}
          <AdInvoicesSection />
        </div>
      </MobilePullRefresh>
    </div>
  );
}
