/**
 * @component ChartLegend
 * @description Leyenda que además muestra/oculta series. Botones con área táctil de 40 px y `aria-pressed`.
 */

import { cn } from '@/lib/utils';

export interface LegendItem {
  key: string;
  label: string;
  color: string;
}

export function ChartLegend({ items, hidden, onToggle, className }: { items: LegendItem[]; hidden: ReadonlySet<string>; onToggle: (key: string) => void; className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)} role="group" aria-label="Series de la gráfica">
      {items.map((item) => {
        const off = hidden.has(item.key);
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={!off}
            onClick={() => onToggle(item.key)}
            className={cn(
              'inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors',
              off ? 'border-border-subtle text-text-subtle' : 'border-origen-pradera/60 bg-origen-pastel/60 text-origen-bosque',
            )}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: off ? 'hsl(var(--data-anterior))' : item.color }} aria-hidden="true" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
