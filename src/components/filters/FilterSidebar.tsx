/**
 * @file FilterSidebar.tsx
 * @description Panel de filtros común a todas las tablas: sidebar deslizante (≥lg) o bottom sheet (<lg), con cada criterio
 * como `Select` desplegable (nunca chips/badges seleccionables), borrador que se aplica con el botón y «Limpiar filtros».
 * Es el mismo patrón que Productos; `buildFilterChips` resuelve también los chips de filtros activos.
 */

'use client';

import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import {
  FilterBottomSheet,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  useIsMobile,
  type ActiveFilterChip,
} from '@arcediano/ux-library';
import { cn } from '@/lib/utils';

export interface FilterOption {
  value: string;
  label: string;
}

export interface SelectFilterField {
  type?: 'select';
  id: string;
  label: string;
  /** Texto de la opción vacía («Todos», «Todas»…). */
  placeholder: string;
  options: FilterOption[];
  value: string;
}

/** Rango de fechas (yyyy-mm-dd). Claves del borrador: `${id}From` y `${id}To`. */
export interface DateRangeFilterField {
  type: 'daterange';
  id: string;
  label: string;
  from: string;
  to: string;
}

/** Rango numérico. Claves del borrador: `${id}Min` y `${id}Max`. */
export interface NumberRangeFilterField {
  type: 'numberrange';
  id: string;
  label: string;
  min: string;
  max: string;
  prefix?: string;
}

export type FilterField = SelectFilterField | DateRangeFilterField | NumberRangeFilterField;

export type FilterValues = Record<string, string>;

function fieldKeys(f: FilterField): Array<[string, string]> {
  if (f.type === 'daterange') return [[`${f.id}From`, f.from], [`${f.id}To`, f.to]];
  if (f.type === 'numberrange') return [[`${f.id}Min`, f.min], [`${f.id}Max`, f.max]];
  return [[f.id, f.value]];
}

const INPUT_CLASS =
  'h-11 w-full rounded-xl border border-border bg-surface-alt px-3 text-sm text-origen-bosque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera';

export interface FilterSidebarProps {
  open: boolean;
  onClose: () => void;
  fields: FilterField[];
  /** Se llama con el borrador completo al pulsar el botón de aplicar. */
  onApply: (values: FilterValues) => void;
  onClear: () => void;
  /** Texto del botón de aplicar, p. ej. «Ver 12 pedidos». */
  applyLabel?: string;
}

export function FilterSidebar({ open, onClose, fields, onApply, onClear, applyLabel = 'Aplicar filtros' }: FilterSidebarProps) {
  const isMobile = useIsMobile(1024);
  const initial = React.useMemo(() => Object.fromEntries(fields.flatMap(fieldKeys)), [fields]);
  const [draft, setDraft] = React.useState<FilterValues>(initial);

  // Borrador fresco cada vez que se abre.
  React.useEffect(() => {
    if (open) setDraft(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (key: string, value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const hasActive = fields.some((f) => fieldKeys(f).some(([k, v]) => draft[k] || v));

  const body = (
    <div className="flex flex-col gap-5">
      {fields.map((f) => {
        if (f.type === 'daterange') {
          return (
            <fieldset key={f.id} className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium text-origen-bosque">{f.label}</legend>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-xs text-text-subtle">
                  Desde
                  <input type="date" className={INPUT_CLASS} value={draft[`${f.id}From`] ?? ''} onChange={(e) => set(`${f.id}From`, e.target.value)} />
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-subtle">
                  Hasta
                  <input type="date" className={INPUT_CLASS} value={draft[`${f.id}To`] ?? ''} onChange={(e) => set(`${f.id}To`, e.target.value)} />
                </label>
              </div>
            </fieldset>
          );
        }
        if (f.type === 'numberrange') {
          return (
            <fieldset key={f.id} className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium text-origen-bosque">{f.label}</legend>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-xs text-text-subtle">
                  Mínimo{f.prefix ? ` (${f.prefix})` : ''}
                  <input type="number" inputMode="decimal" min={0} className={INPUT_CLASS} value={draft[`${f.id}Min`] ?? ''} onChange={(e) => set(`${f.id}Min`, e.target.value)} />
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-subtle">
                  Máximo{f.prefix ? ` (${f.prefix})` : ''}
                  <input type="number" inputMode="decimal" min={0} className={INPUT_CLASS} value={draft[`${f.id}Max`] ?? ''} onChange={(e) => set(`${f.id}Max`, e.target.value)} />
                </label>
              </div>
            </fieldset>
          );
        }
        return (
          <Select
            key={f.id}
            label={f.label}
            placeholder={f.placeholder}
            value={draft[f.id] ?? ''}
            onValueChange={(v) => set(f.id, v)}
            items={f.options}
          >
            <SelectTrigger>
              <SelectValue placeholder={f.placeholder} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">{f.placeholder}</SelectItem>
              {f.options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      })}
    </div>
  );

  const footer = (
    <div className="flex gap-3">
      <button
        type="button"
        onClick={() => {
          onClear();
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
        onClick={() => {
          onApply(draft);
          onClose();
        }}
        className="h-12 flex-[2] rounded-2xl bg-origen-bosque text-sm font-semibold text-white transition-all hover:bg-origen-pino active:scale-95"
      >
        {applyLabel}
      </button>
    </div>
  );

  if (isMobile) {
    return (
      <FilterBottomSheet open={open} onClose={onClose} title="Filtros" footer={footer}>
        {body}
      </FilterBottomSheet>
    );
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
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

/** Chips de filtros activos (con quitar individual) para los campos de tipo select. */
export function buildFilterChips(fields: FilterField[], onChange: (id: string, value: string) => void): ActiveFilterChip[] {
  return fields
    .filter((f): f is SelectFilterField => (f.type ?? 'select') === 'select')
    .filter((f) => f.value)
    .map((f) => ({
      id: f.id,
      label: f.options.find((o) => o.value === f.value)?.label ?? f.value,
      onRemove: () => onChange(f.id, ''),
    }));
}
