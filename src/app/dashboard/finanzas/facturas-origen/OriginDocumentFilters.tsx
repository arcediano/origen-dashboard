/**
 * @file OriginDocumentFilters.tsx
 * @description Filtros de «Facturas de Origen» — mismo patrón que Facturas de venta: `FilterToolbar` (búsqueda + «Filtros» + «Ordenar»),
 * `FilterPanel` (tipo de documento y periodo de emisión), `FilterBottomSheet` para ordenar y chips de filtros activos.
 */

'use client';

import { ADS_ENABLED } from '@/lib/ads-enabled';
import React from 'react';
import { ArrowUpDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FilterToolbar, FilterPanel, FilterBottomSheet, ActiveFilterChips, type ActiveFilterChip, type FilterSection } from '@arcediano/ux-library';
import {
  EMPTY_FILTERS,
  ORIGIN_DOC_TYPE_LABEL,
  activeFilterCount,
  type OriginDocFilters,
  type OriginDocSort,
  type OriginDocType,
} from '@/lib/invoices/origin-documents';

const SORT_OPTIONS: Array<{ value: OriginDocSort; label: string }> = [
  { value: 'newest', label: 'Más recientes' },
  { value: 'oldest', label: 'Más antiguas' },
  { value: 'amount-desc', label: 'Importe ↓' },
  { value: 'amount-asc', label: 'Importe ↑' },
];

const TYPE_OPTIONS: Array<{ value: OriginDocType | 'all'; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'commission', label: 'Comisión' },
  { value: 'credit-note', label: 'Rectificativas' },
  ...(ADS_ENABLED ? [{ value: 'advertising' as const, label: 'Publicidad' }] : []),
  { value: 'ai-credits', label: 'Créditos' },
];

export interface OriginDocumentFiltersProps {
  filters: OriginDocFilters;
  onChange: (next: OriginDocFilters) => void;
  sort: OriginDocSort;
  onSortChange: (s: OriginDocSort) => void;
  resultCount: number;
}

export function OriginDocumentFilters({ filters, onChange, sort, onSortChange, resultCount }: OriginDocumentFiltersProps) {
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [sortOpen, setSortOpen] = React.useState(false);
  const filtersButtonRef = React.useRef<HTMLButtonElement>(null);
  const sortLabel = SORT_OPTIONS.find((o) => o.value === sort)?.label;
  const patch = (p: Partial<OriginDocFilters>) => onChange({ ...filters, ...p });
  const clearAll = () => onChange({ ...EMPTY_FILTERS, search: filters.search });

  const chips: ActiveFilterChip[] = [
    ...(filters.types.length > 0
      ? [{ id: 'type', label: ORIGIN_DOC_TYPE_LABEL[filters.types[0]], onRemove: () => patch({ types: [] }) }]
      : []),
    ...(filters.dateFrom ? [{ id: 'from', label: `Desde: ${filters.dateFrom}`, onRemove: () => patch({ dateFrom: '' }) }] : []),
    ...(filters.dateTo ? [{ id: 'to', label: `Hasta: ${filters.dateTo}`, onRemove: () => patch({ dateTo: '' }) }] : []),
  ];

  const sections: FilterSection[] = [
    {
      type: 'chips',
      id: 'type',
      title: 'Tipo de documento',
      options: TYPE_OPTIONS,
      value: filters.types[0] ?? 'all',
      onChange: (v) => patch({ types: v === 'all' ? [] : [v as OriginDocType] }),
    },
    {
      type: 'daterange',
      id: 'period',
      title: 'Fecha de emisión',
      valueFrom: filters.dateFrom,
      valueTo: filters.dateTo,
      onChangeFrom: (v) => patch({ dateFrom: v || '' }),
      onChangeTo: (v) => patch({ dateTo: v || '' }),
    },
  ];

  return (
    <div className="space-y-2">
      <FilterToolbar
        searchValue={filters.search}
        onSearchChange={(v) => patch({ search: v })}
        searchPlaceholder="Buscar por nº de factura o concepto..."
        searchAriaLabel="Buscar facturas"
        activeFilterCount={activeFilterCount(filters)}
        onOpenFilters={() => setPanelOpen(true)}
        filtersButtonRef={filtersButtonRef}
        compact
        actions={
          <button
            type="button"
            onClick={() => setSortOpen(true)}
            aria-haspopup="dialog"
            aria-label={sortLabel ? `Ordenar (${sortLabel})` : 'Ordenar'}
            className={cn(
              'relative flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-0 text-sm font-medium transition-colors sm:w-auto sm:justify-start sm:px-3.5',
              sort !== 'newest' ? 'border-origen-bosque bg-origen-bosque text-white' : 'border-border bg-surface-alt text-origen-bosque',
            )}
          >
            <ArrowUpDown className="h-4 w-4" />
            <span className="hidden sm:inline">Ordenar</span>
          </button>
        }
      />

      {chips.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-origen-bosque/20 bg-origen-nube px-3 py-2">
          <span className="shrink-0 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-text-subtle">Activos:</span>
          <ActiveFilterChips chips={chips} onClearAll={clearAll} />
        </div>
      )}

      <FilterPanel
        isOpen={panelOpen}
        onClose={() => setPanelOpen(false)}
        triggerRef={filtersButtonRef}
        sections={sections}
        onClearAll={clearAll}
        resultCount={resultCount}
        resultLabel={resultCount === 1 ? 'documento' : 'documentos'}
        variant="drawer"
      />

      <FilterBottomSheet open={sortOpen} onClose={() => setSortOpen(false)} title="Ordenar por">
        <div className="flex flex-col gap-1">
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onSortChange(opt.value);
                setSortOpen(false);
              }}
              className={cn(
                'flex min-h-[44px] w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition-colors',
                sort === opt.value ? 'bg-origen-nube text-origen-bosque' : 'text-origen-oscuro hover:bg-surface',
              )}
            >
              <span>{opt.label}</span>
              {sort === opt.value && <Check className="h-4 w-4 shrink-0 text-origen-bosque" />}
            </button>
          ))}
        </div>
      </FilterBottomSheet>
    </div>
  );
}
