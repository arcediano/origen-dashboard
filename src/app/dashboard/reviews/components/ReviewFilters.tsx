/**
 * @component ReviewFilters
 * @description Filtros de reseñas — mismo patrón que `ProductFilters` ("Bosque Comercial" v7): UNA línea con la
 * búsqueda, el botón "Filtros" (con contador) y el botón "Ordenar", también en móvil (la barra va en modo `compact`:
 * los botones se quedan en solo icono en `<sm`). "Ordenar" tiene su propia hoja, independiente de "Filtros".
 *
 * El panel de filtros es propio (no `FilterPanel` de la librería, que solo admite chips/rangos/toggles/texto): el
 * estado y la valoración se eligen con el `Select` de la librería en vez de una lista de chips (petición del humano,
 * 2026-11-29), con el mismo contenedor — bottom sheet en móvil/tablet (<lg), panel lateral en escritorio (≥lg) — y
 * el mismo borrador + "Ver N reseñas". Los filtros activos aparecen como chips bajo la barra.
 */

'use client';

import React from 'react';
import { ArrowUpDown, Check, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  FilterToolbar,
  FilterBottomSheet,
  ActiveFilterChips,
  Sheet,
  SheetContent,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Switch,
  useIsMobile,
  type ActiveFilterChip,
} from '@arcediano/ux-library';
import type {
  ReviewFilters as ReviewFiltersType,
  ReviewRating,
  ReviewSortBy,
  ReviewStatus,
} from '@/types/review';

// ─── Opciones ─────────────────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { label: 'Pendientes', value: 'pending' },
  { label: 'Aprobadas', value: 'approved' },
  { label: 'Rechazadas', value: 'rejected' },
  { label: 'Reportadas', value: 'flagged' },
];

const RATING_OPTIONS = [
  { label: '★ 5', value: '5' },
  { label: '★ 4', value: '4' },
  { label: '★ 3', value: '3' },
  { label: '★ 2', value: '2' },
  { label: '★ 1', value: '1' },
];

const SORT_OPTIONS: { value: ReviewSortBy; label: string }[] = [
  { value: 'newest', label: 'Más recientes' },
  { value: 'oldest', label: 'Más antiguas' },
  { value: 'rating-desc', label: 'Mejor valoradas' },
  { value: 'rating-asc', label: 'Peor valoradas' },
  { value: 'helpful', label: 'Más útiles' },
];

const TOGGLES: { key: 'verifiedOnly' | 'hasResponse' | 'hasImages'; label: string }[] = [
  { key: 'verifiedOnly', label: 'Solo compras verificadas' },
  { key: 'hasResponse', label: 'Solo con respuesta' },
  { key: 'hasImages', label: 'Solo con imágenes' },
];

// ─── Panel de filtros propio ───────────────────────────────────────────────────

interface Draft {
  status: string;
  rating: string;
  verifiedOnly: boolean;
  hasResponse: boolean;
  hasImages: boolean;
}

const toDraft = (f: ReviewFiltersType): Draft => ({
  status: f.status ?? '',
  rating: f.rating ? String(f.rating) : '',
  verifiedOnly: Boolean(f.verifiedOnly),
  hasResponse: Boolean(f.hasResponse),
  hasImages: Boolean(f.hasImages),
});

function ReviewFiltersPanel({
  isOpen,
  onClose,
  filters,
  onApply,
  onClearAll,
  totalReviews,
}: {
  isOpen: boolean;
  onClose: () => void;
  filters: ReviewFiltersType;
  onApply: (draft: Partial<ReviewFiltersType>) => void;
  onClearAll: () => void;
  totalReviews: number;
}) {
  const isMobile = useIsMobile(1024);
  const [draft, setDraft] = React.useState<Draft>(toDraft(filters));

  // Borrador fresco cada vez que se abre.
  React.useEffect(() => {
    if (isOpen) setDraft(toDraft(filters));
  }, [isOpen, filters]);

  const hasActive = Boolean(
    draft.status || draft.rating || draft.verifiedOnly || draft.hasResponse || draft.hasImages,
  );

  const handleApply = () => {
    onApply({
      status: (draft.status || undefined) as ReviewStatus | undefined,
      rating: (draft.rating ? Number(draft.rating) : undefined) as ReviewRating | undefined,
      verifiedOnly: draft.verifiedOnly || undefined,
      hasResponse: draft.hasResponse || undefined,
      hasImages: draft.hasImages || undefined,
    });
    onClose();
  };

  const body = (
    <div className="flex flex-col gap-6">
      <Select
        label="Estado"
        placeholder="Todos"
        value={draft.status}
        onValueChange={(v) => setDraft((d) => ({ ...d, status: v }))}
        items={STATUS_OPTIONS}
      >
        <SelectTrigger>
          <SelectValue placeholder="Todos" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">Todos</SelectItem>
          {STATUS_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        label="Valoración"
        placeholder="Cualquiera"
        value={draft.rating}
        onValueChange={(v) => setDraft((d) => ({ ...d, rating: v }))}
        items={RATING_OPTIONS}
      >
        <SelectTrigger>
          <SelectValue placeholder="Cualquiera" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">Cualquiera</SelectItem>
          {RATING_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-origen-oscuro">Opciones</p>
        {TOGGLES.map(({ key, label }) => (
          <label
            key={key}
            className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-1 text-sm text-origen-oscuro"
          >
            <span>{label}</span>
            <Switch
              checked={draft[key]}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, [key]: v }))}
              aria-label={label}
            />
          </label>
        ))}
      </div>
    </div>
  );

  const footer = (
    <div className="flex gap-3">
      <button
        type="button"
        onClick={() => {
          onClearAll();
          onClose();
        }}
        disabled={!hasActive}
        className={cn(
          'h-12 flex-1 rounded-2xl border-2 text-sm font-medium transition-all active:scale-95',
          hasActive
            ? 'border-origen-bosque/40 text-origen-bosque hover:border-origen-bosque/70'
            : 'cursor-not-allowed border-border text-text-subtle opacity-40',
        )}
      >
        Limpiar filtros
      </button>
      <button
        type="button"
        onClick={handleApply}
        className="flex-2 h-12 rounded-2xl bg-origen-bosque text-sm font-semibold text-white transition-all hover:bg-origen-pino active:scale-95"
      >
        Ver {totalReviews} {totalReviews === 1 ? 'reseña' : 'reseñas'}
      </button>
    </div>
  );

  if (isMobile) {
    return (
      <FilterBottomSheet open={isOpen} onClose={onClose} title="Filtros" footer={footer}>
        {body}
      </FilterBottomSheet>
    );
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="flex w-[360px] max-w-[90vw] flex-col overflow-y-auto">
        <div className="mb-4 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-origen-bosque" />
          <span className="text-sm font-semibold text-origen-bosque">Filtros</span>
        </div>
        <div className="flex-1">{body}</div>
        <div className="mt-6 border-t border-border-subtle pt-4">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────

export interface ReviewFiltersProps {
  filters: ReviewFiltersType;
  onFilterChange: (filters: ReviewFiltersType) => void;
  onClearFilters: () => void;
  sortBy: ReviewSortBy;
  onSortChange: (value: ReviewSortBy) => void;
  totalReviews: number;
  className?: string;
}

export function ReviewFilters({
  filters,
  onFilterChange,
  onClearFilters,
  sortBy,
  onSortChange,
  totalReviews,
  className,
}: ReviewFiltersProps) {
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [sortOpen, setSortOpen] = React.useState(false);
  const filtersButtonRef = React.useRef<HTMLButtonElement>(null);
  const [localSearch, setLocalSearch] = React.useState(filters.search ?? '');

  // Sincroniza el campo cuando se limpian los filtros desde fuera.
  React.useEffect(() => {
    setLocalSearch(filters.search ?? '');
  }, [filters.search]);

  const clear = (patch: Partial<ReviewFiltersType>) => onFilterChange(patch as ReviewFiltersType);

  // ── Chips de filtros activos ──────────────────────────────────────────────

  const activeChips: ActiveFilterChip[] = [
    ...(filters.status
      ? [
          {
            id: 'status',
            label: STATUS_OPTIONS.find((o) => o.value === filters.status)?.label ?? filters.status,
            onRemove: () => clear({ status: undefined }),
          },
        ]
      : []),
    ...(filters.rating
      ? [{ id: 'rating', label: `★ ${filters.rating}`, onRemove: () => clear({ rating: undefined }) }]
      : []),
    ...(filters.verifiedOnly
      ? [{ id: 'verifiedOnly', label: 'Verificadas', onRemove: () => clear({ verifiedOnly: undefined }) }]
      : []),
    ...(filters.hasResponse
      ? [{ id: 'hasResponse', label: 'Con respuesta', onRemove: () => clear({ hasResponse: undefined }) }]
      : []),
    ...(filters.hasImages
      ? [{ id: 'hasImages', label: 'Con imágenes', onRemove: () => clear({ hasImages: undefined }) }]
      : []),
  ];

  const sortLabel = SORT_OPTIONS.find((o) => o.value === sortBy)?.label;

  // ── Botón "Ordenar" — separado de "Filtros", con su propia hoja ───────────
  const sortButton = (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setSortOpen(true)}
        aria-haspopup="dialog"
        aria-label={sortLabel ? `Ordenar (${sortLabel})` : 'Ordenar'}
        className={cn(
          'relative flex h-10 w-10 items-center justify-center gap-1.5 rounded-xl border px-0 text-sm font-medium transition-colors sm:w-auto sm:justify-start sm:px-3.5',
          sortBy ? 'border-origen-bosque bg-origen-bosque text-white' : 'border-border bg-surface-alt text-origen-bosque',
        )}
      >
        <ArrowUpDown className="h-4 w-4" />
        <span className="hidden sm:inline">Ordenar</span>
      </button>
    </div>
  );

  return (
    <div className={cn('space-y-2', className)}>
      {/* ── Búsqueda + "Filtros" + "Ordenar" — una sola línea en todos los breakpoints ── */}
      <FilterToolbar
        searchValue={localSearch}
        onSearchChange={setLocalSearch}
        onSearchDebouncedChange={(value) => onFilterChange({ search: value || undefined } as ReviewFiltersType)}
        searchDebounceMs={300}
        searchPlaceholder="Buscar reseñas..."
        searchAriaLabel="Buscar reseñas"
        activeFilterCount={activeChips.length}
        onOpenFilters={() => setPanelOpen(true)}
        filtersButtonRef={filtersButtonRef}
        compact
        actions={sortButton}
      />

      {/* ── Chips de filtros activos — solo cuando hay filtros activos ───────── */}
      {activeChips.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-origen-bosque/20 bg-origen-nube px-3 py-2">
          <span className="shrink-0 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-text-subtle">
            Activos:
          </span>
          <ActiveFilterChips chips={activeChips} onClearAll={onClearFilters} />
        </div>
      )}

      <ReviewFiltersPanel
        isOpen={panelOpen}
        onClose={() => setPanelOpen(false)}
        filters={filters}
        onApply={(patch) => onFilterChange(patch as ReviewFiltersType)}
        onClearAll={onClearFilters}
        totalReviews={totalReviews}
      />

      {/* ── "Ordenar" — hoja propia; selección inmediata (es un único valor) ── */}
      <FilterBottomSheet open={sortOpen} onClose={() => setSortOpen(false)} title="Ordenar por">
        <div className="flex flex-col gap-1">
          {[{ value: '' as ReviewSortBy, label: 'Por defecto' }, ...SORT_OPTIONS].map((opt) => {
            const active = sortBy === opt.value;
            return (
              <button
                key={opt.value || 'default'}
                type="button"
                onClick={() => {
                  onSortChange(opt.value);
                  setSortOpen(false);
                }}
                className={cn(
                  'flex min-h-[44px] w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition-colors',
                  active ? 'bg-origen-nube text-origen-bosque' : 'text-origen-oscuro hover:bg-surface',
                )}
              >
                <span>{opt.label}</span>
                {active && <Check className="h-4 w-4 shrink-0 text-origen-bosque" />}
              </button>
            );
          })}
        </div>
      </FilterBottomSheet>
    </div>
  );
}
