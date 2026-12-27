'use client';

/**
 * @component NetContentField
 * @description Formato de venta (contenido neto: a qué cantidad corresponde el precio):
 * cantidad + unidad (g, kg, ml, l, unidades). Compartido por el paso de precios y la
 * pantalla de revisión del alta con IA.
 */

import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Tooltip } from '@arcediano/ux-library';
import { Package } from 'lucide-react';
import { NET_CONTENT_UNIT_LABELS, type NetContentUnit } from '@/types/product';

interface NetContentFieldProps {
  netContent?: number;
  netContentUnit?: NetContentUnit;
  onChange: (field: 'netContent' | 'netContentUnit', value: number | NetContentUnit | undefined) => void;
}

/** Atajos para los formatos más habituales: un toque rellena cantidad y unidad (sin escribir ni elegir de la lista). */
const QUICK_FORMATS: ReadonlyArray<{ id: string; label: string; amount: number; unit: NetContentUnit }> = [
  { id: '250g', label: '250 g', amount: 250, unit: 'g' },
  { id: '500g', label: '500 g', amount: 500, unit: 'g' },
  { id: '1kg', label: '1 kg', amount: 1, unit: 'kg' },
  { id: '1l', label: '1 l', amount: 1, unit: 'l' },
  { id: '12ud', label: 'Docena (12 ud)', amount: 12, unit: 'ud' },
  { id: '6ud', label: 'Media docena (6 ud)', amount: 6, unit: 'ud' },
];

export function NetContentField({ netContent, netContentUnit, onChange }: NetContentFieldProps) {
  return (
    <div className="space-y-2" data-testid="net-content">
      <div className="flex items-center gap-2">
        <Package className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
        <span className="text-sm font-medium text-foreground">Formato de venta</span>
        <Tooltip
          content="Lo que recibe el cliente por este precio"
          detailed="Indica la cantidad de producto que incluye una unidad a la venta: un tarro de 500 g, una pieza de 1 kg, una botella de 750 ml o un pack de 6 unidades. Así el cliente sabe a qué cantidad corresponde lo que paga."
          size="sm"
        />
      </div>
      <div className="flex max-w-xs gap-2">
        <Input
          type="number"
          inputMode="decimal"
          aria-label="Cantidad del formato de venta"
          value={netContent ?? ''}
          onChange={(e) => onChange('netContent', e.target.value ? parseFloat(e.target.value) : undefined)}
          min={0}
          step="any"
          inputSize="lg"
          placeholder="Ej: 500"
          containerClassName="min-w-0 flex-1"
        />
        <Select
          className="w-28 shrink-0"
          value={netContentUnit ?? 'g'}
          onValueChange={(v) => onChange('netContentUnit', v as NetContentUnit)}
        >
          <SelectTrigger className="h-12 rounded-xl" aria-label="Unidad del formato">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(NET_CONTENT_UNIT_LABELS) as NetContentUnit[]).map((unit) => (
              <SelectItem key={unit} value={unit}>
                {NET_CONTENT_UNIT_LABELS[unit]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Formatos habituales">
        <span className="text-xs text-muted-foreground">Formatos habituales:</span>
        {QUICK_FORMATS.map((q) => {
          const active = netContent === q.amount && (netContentUnit ?? 'g') === q.unit;
          return (
            <button
              key={q.id}
              type="button"
              aria-pressed={active}
              data-testid={`net-content-quick-${q.id}`}
              onClick={() => {
                onChange('netContent', q.amount);
                onChange('netContentUnit', q.unit);
              }}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera ${
                active ? 'border-origen-bosque bg-origen-pradera/15 text-origen-bosque' : 'border-border bg-surface text-foreground hover:bg-surface-alt'
              }`}
            >
              {q.label}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Lo que recibe el cliente por este precio, no tu stock. Una botella de agua: 1,5 l; un tarro de miel: 500 g; «6 ud» solo si vendes un pack de 6 unidades. No lo pongas en el nombre del producto. Se muestra junto al precio: «12,50 € · 500 g».
      </p>
    </div>
  );
}
