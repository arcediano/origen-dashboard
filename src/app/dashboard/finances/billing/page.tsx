'use client';

/**
 * @page Finanzas → Facturación
 * @description Único acceso a todas las facturas del productor, con dos pestañas:
 *  - «Mis ventas»: las facturas que tú emites a tus compradores.
 *  - «Comisiones y servicios»: las facturas que Origen te emite a ti (comisión mensual, rectificativas, publicidad y créditos).
 * La pestaña activa se enlaza con `?tab=sales` o `?tab=commissions`.
 */

import { ADS_ENABLED } from '@/lib/ads-enabled';
import { Suspense, useCallback, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FileText, Receipt } from 'lucide-react';

import { PageLoader, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { cn } from '@/lib/utils';
import { SalesInvoicesPanel } from './SalesInvoicesPanel';
import { OriginInvoicesPanel } from './OriginInvoicesPanel';

type BillingTab = 'ventas' | 'comisiones';

const TABS: { id: BillingTab; label: string; hint: string; icon: typeof FileText }[] = [
  { id: 'ventas', label: 'Mis ventas', hint: 'Facturas que emites a tus compradores, una por pedido.', icon: FileText },
  { id: 'comisiones', label: 'Comisiones y servicios', hint: ADS_ENABLED ? 'Facturas que Origen te emite: comisión mensual, publicidad y créditos.' : 'Facturas que Origen te emite: comisión mensual y créditos.', icon: Receipt },
];

function parseTab(value: string | null): BillingTab {
  return value === 'commissions' || value === 'comisiones' ? 'comisiones' : 'ventas';
}

function BillingContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = parseTab(searchParams.get('tab'));
  const [counts, setCounts] = useState<Record<BillingTab, number | null>>({ ventas: null, comisiones: null });

  const setCount = useCallback((tab: BillingTab) => (n: number) => setCounts((prev) => (prev[tab] === n ? prev : { ...prev, [tab]: n })), []);
  const onSalesTotal = useCallback((n: number) => setCount('ventas')(n), [setCount]);
  const onOriginTotal = useCallback((n: number) => setCount('comisiones')(n), [setCount]);

  const selectTab = (tab: BillingTab) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', tab === 'comisiones' ? 'commissions' : 'sales');
    router.replace(`${pathname}?${params}`, { scroll: false });
  };

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = TABS[(index + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    selectTab(next.id);
    document.getElementById(`billing-tab-${next.id}`)?.focus();
  };

  return (
    <div className="w-full">
      <PageHeader
        title="Facturación"
        description="Todas tus facturas en un solo sitio"
        badgeIcon={Receipt}
        badgeText="Finanzas"
        tooltip="Facturación"
        tooltipDetailed={`Aquí están las facturas que tú emites a tus compradores (Mis ventas) y las que Origen te emite a ti por la comisión${ADS_ENABLED ? ', la publicidad' : ''} y los créditos (Comisiones y servicios).`}
      />

      <div className={cn('container mx-auto space-y-4 px-4 py-4 sm:px-6 lg:px-8 lg:py-6', appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0), 'sm:pb-8')}>
        <div role="tablist" aria-label="Tipo de factura" className="grid grid-cols-2 gap-1 rounded-2xl border border-border-subtle bg-origen-pastel/40 p-1 sm:inline-grid sm:min-w-[32rem]">
          {TABS.map((tab, index) => {
            const selected = tab.id === active;
            const Icon = tab.icon;
            const count = counts[tab.id];
            return (
              <button
                key={tab.id}
                id={`billing-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`billing-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                onKeyDown={(e) => onKeyDown(e, index)}
                className={cn(
                  'flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera',
                  selected ? 'bg-surface-alt text-origen-bosque shadow-subtle' : 'text-hoja-tinta hover:bg-origen-pastel/70',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{tab.label}</span>
                {count !== null && (
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums', selected ? 'bg-origen-pastel text-origen-bosque' : 'bg-surface-alt text-hoja-tinta')} aria-label={`${count} facturas`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-sm text-text-subtle">{TABS.find((t) => t.id === active)?.hint}</p>

        {/* Ambos paneles se mantienen montados: así el contador de la pestaña inactiva se conoce y no se pierden los filtros al cambiar. */}
        <div role="tabpanel" id="billing-panel-ventas" aria-labelledby="billing-tab-ventas" hidden={active !== 'ventas'}>
          <SalesInvoicesPanel onTotalChange={onSalesTotal} />
        </div>
        <div role="tabpanel" id="billing-panel-comisiones" aria-labelledby="billing-tab-comisiones" hidden={active !== 'comisiones'}>
          <OriginInvoicesPanel onTotalChange={onOriginTotal} />
        </div>
      </div>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<PageLoader message="Cargando facturación..." />}>
      <BillingContent />
    </Suspense>
  );
}
