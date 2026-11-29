/**
 * @component AvailabilityCalendar
 * @description Calendario de un punto de publicidad: muestra de un vistazo qué días están libres, con huecos o completos y deja
 * elegir un tramo de días seguidos (primer clic = inicio, segundo = fin). Los días completos y los anteriores a mañana no se pueden
 * pulsar y un tramo no puede cruzarlos. Se navega por meses; en móvil la rejilla de 7 columnas cabe en 320 px.
 */

'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  buildMonth,
  dayState,
  inRange,
  isSelectable,
  monthLabel,
  packSelection,
  toDayMap,
  type DayAvailability,
  type DayState,
} from '@/lib/ad-calendar';
import { formatDay, type PackDays } from '@/lib/ad-reservation-flow';

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export interface AvailabilityCalendarProps {
  days: DayAvailability[];
  capacity: number;
  firstBookableDay: string;
  start: string;
  end: string;
  packDays: PackDays;
  onChange: (start: string, end: string) => void;
  /** Aviso cuando un clic no se puede aplicar (día ocupado, tramo que cruza días completos, pack que se sale del calendario). */
  onNotice?: (message: string | null) => void;
}

const STATE_LABEL: Record<DayState, string> = { past: 'no disponible', full: 'completo', partial: 'quedan huecos', free: 'libre' };

export function AvailabilityCalendar({ days, capacity, firstBookableDay, start, end, packDays, onChange, onNotice }: AvailabilityCalendarProps) {
  const map = useMemo(() => toDayMap(days), [days]);
  const lastDay = days.length > 0 ? days[days.length - 1].date : firstBookableDay;
  const initial = new Date(`${start || firstBookableDay}T00:00:00Z`);
  const [cursor, setCursor] = useState({ year: initial.getUTCFullYear(), month: initial.getUTCMonth() });

  const minCursor = new Date(`${firstBookableDay}T00:00:00Z`);
  const maxCursor = new Date(`${lastDay}T00:00:00Z`);
  const atMin = cursor.year === minCursor.getUTCFullYear() && cursor.month === minCursor.getUTCMonth();
  const atMax = cursor.year === maxCursor.getUTCFullYear() && cursor.month === maxCursor.getUTCMonth();
  const move = (delta: number) => {
    const d = new Date(Date.UTC(cursor.year, cursor.month + delta, 1));
    setCursor({ year: d.getUTCFullYear(), month: d.getUTCMonth() });
  };

  const weeks = useMemo(() => buildMonth(cursor.year, cursor.month), [cursor]);

  const press = (date: string) => {
    const r = packSelection({ start, end }, date, packDays, map, firstBookableDay, lastDay);
    onNotice?.(r.notice ?? null);
    if (r.start !== start || r.end !== end) onChange(r.start, r.end);
  };

  return (
    <div className="rounded-2xl border border-border-subtle bg-surface-alt p-3 sm:p-4" data-testid="availability-calendar">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => move(-1)}
          disabled={atMin}
          aria-label="Mes anterior"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-origen-bosque hover:bg-origen-pastel/60 disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className="text-sm font-semibold text-origen-bosque" aria-live="polite">
          {monthLabel(cursor.year, cursor.month)}
        </p>
        <button
          type="button"
          onClick={() => move(1)}
          disabled={atMax}
          aria-label="Mes siguiente"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-origen-bosque hover:bg-origen-pastel/60 disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center" role="group" aria-label={monthLabel(cursor.year, cursor.month)}>
        {WEEKDAYS.map((w) => (
          <div key={w} aria-hidden="true" className="py-1 text-[11px] font-semibold uppercase text-text-subtle">
            {w}
          </div>
        ))}
        {weeks.flat().map((cell) => {
          if (!cell.inMonth) return <div key={cell.date} aria-hidden="true" />;
          const state = dayState(cell.date, map, firstBookableDay);
          const selectable = isSelectable(state);
          const selected = inRange(cell.date, { start, end });
          const edge = cell.date === start || cell.date === (end || start);
          const left = map.get(cell.date)?.free;
          return (
            <button
              key={cell.date}
              type="button"
              disabled={!selectable}
              aria-pressed={selected}
              aria-label={`${formatDay(cell.date)}: ${STATE_LABEL[state]}${state === 'partial' && left != null ? ` (${left} de ${capacity})` : ''}`}
              data-state={state}
              data-testid={`day-${cell.date}`}
              onClick={() => press(cell.date)}
              className={cn(
                'relative flex h-10 items-center justify-center rounded-lg text-sm tabular-nums transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera',
                selected && edge && 'bg-origen-bosque font-semibold text-white',
                selected && !edge && 'bg-origen-pradera/25 text-origen-bosque',
                !selected && state === 'free' && 'bg-origen-pastel/50 text-origen-oscuro hover:bg-origen-pradera/20',
                !selected && state === 'partial' && 'bg-origen-mandarina/20 text-origen-oscuro hover:bg-origen-mandarina/30',
                state === 'full' && 'cursor-not-allowed border border-feedback-danger-border bg-feedback-danger-subtle text-feedback-danger-text line-through',
                state === 'past' && 'cursor-not-allowed text-text-disabled',
              )}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-text-subtle" aria-label="Leyenda del calendario">
        <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-origen-pastel/80" aria-hidden="true" />Libre</li>
        {capacity > 1 && <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-origen-mandarina/30" aria-hidden="true" />Quedan huecos</li>}
        <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-feedback-danger-border bg-feedback-danger-subtle" aria-hidden="true" />Completo</li>
        <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-origen-bosque" aria-hidden="true" />Tu selección</li>
      </ul>
    </div>
  );
}
