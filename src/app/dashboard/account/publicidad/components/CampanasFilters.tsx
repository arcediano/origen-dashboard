/**
 * @file CampanasFilters.tsx
 * @description Filtros de campañas — patrón "Bosque Comercial" v5.5.
 *
 * `FilterToolbar` (búsqueda + botón "Filtros" con badge contador) en todos
 * los breakpoints + `FilterPanel` (bottom sheet en móvil, panel lateral en
 * escritorio) con las mismas secciones — mismo patrón que `/dashboard/products`.
 *
 * Los filtros activos aparecen como chips bajo la barra.
 */

'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import {
  FilterToolbar,
  ActiveFilterChips,
  type ActiveFilterChip,
} from '@arcediano/ux-library';
import { FilterSidebar, type FilterField } from '@/components/filters/FilterSidebar';
import type { CampaignPhase } from '@/lib/campaign-phase';

/** `ALL` = campañas vigentes (sin las finalizadas ni rechazadas, que van al historial). */
export type CampaignFilter = CampaignPhase | 'ALL' | 'HISTORY';

export const STATUS_FILTER_OPTIONS: Array<{ value: CampaignFilter; label: string }> = [
  { value: 'ALL', label: 'Vigentes' },
  { value: 'ACTIVE', label: 'Activas' },
  { value: 'SCHEDULED', label: 'Programadas' },
  { value: 'PENDING_REVIEW', label: 'En revisión' },
  { value: 'PAUSED', label: 'Pausadas' },
  { value: 'HISTORY', label: 'Historial' },
];

export interface CampanasFiltersProps {
  statusFilter: CampaignFilter;
  onStatusChange: (value: CampaignFilter) => void;
  search: string;
  onSearchChange: (value: string) => void;
  totalCampaigns: number;
  className?: string;
}

export function CampanasFilters({
  statusFilter,
  onStatusChange,
  search,
  onSearchChange,
  totalCampaigns,
  className,
}: CampanasFiltersProps) {
  const [panelOpen, setPanelOpen] = React.useState(false);
  const filtersButtonRef = React.useRef<HTMLButtonElement>(null);

  const activeChips: ActiveFilterChip[] = [
    ...(statusFilter !== 'ALL' ? [{
      id: 'status',
      label: STATUS_FILTER_OPTIONS.find((o) => o.value === statusFilter)?.label ?? statusFilter,
      onRemove: () => onStatusChange('ALL'),
    }] : []),
  ];

  const activeCount = statusFilter !== 'ALL' ? 1 : 0;

  const fields: FilterField[] = [
    {
      id: 'status',
      label: 'Estado',
      placeholder: 'Vigentes',
      options: STATUS_FILTER_OPTIONS.filter((o) => o.value !== 'ALL'),
      value: statusFilter === 'ALL' ? '' : statusFilter,
    },
  ];

  return (
    <div className={cn('space-y-2', className)}>

      <FilterToolbar
        searchValue={search}
        onSearchChange={onSearchChange}
        searchPlaceholder="Buscar por titular o producto..."
        searchAriaLabel="Buscar campañas"
        activeFilterCount={activeCount}
        onOpenFilters={() => setPanelOpen(true)}
        filtersButtonRef={filtersButtonRef}
        compact
      />

      {activeChips.length > 0 && (
        <div className="flex items-center gap-2 bg-origen-nube border border-dashed border-origen-bosque/20 rounded-xl px-3 py-2">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-text-subtle whitespace-nowrap shrink-0">
            Activos:
          </span>
          <ActiveFilterChips chips={activeChips} onClearAll={() => onStatusChange('ALL')} />
        </div>
      )}

      <FilterSidebar
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        fields={fields}
        onApply={(v) => onStatusChange((v.status || 'ALL') as CampaignFilter)}
        onClear={() => onStatusChange('ALL')}
        applyLabel={`Ver ${totalCampaigns} ${totalCampaigns === 1 ? 'campaña' : 'campañas'}`}
      />
    </div>
  );
}

export default CampanasFilters;
