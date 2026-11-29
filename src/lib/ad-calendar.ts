/**
 * @file ad-calendar.ts
 * @description Reglas puras del calendario de reserva de un punto de publicidad: rejilla del mes, estado de cada día (libre, con
 * huecos, completo, no contratable) y selección de un pack de días seguidos (1, 3 o 5) que no cruce días completos. Sin React ni red.
 */

import { addDays, type PackDays } from '@/lib/ad-reservation-flow';

export interface DayAvailability {
  date: string;
  taken: number;
  free: number;
}

export type DayState = 'past' | 'full' | 'partial' | 'free';

export type DayMap = Map<string, DayAvailability>;

export const toDayMap = (days: DayAvailability[]): DayMap => new Map(days.map((d) => [d.date, d]));

/** Estado de un día: antes del primer día contratable, completo, con huecos (cupo > 1 y alguno ya ocupado) o libre. */
export function dayState(date: string, map: DayMap, firstBookable: string): DayState {
  if (date < firstBookable) return 'past';
  const info = map.get(date);
  if (!info) return 'free';
  if (info.free <= 0) return 'full';
  return info.taken > 0 ? 'partial' : 'free';
}

export const isSelectable = (state: DayState) => state === 'free' || state === 'partial';

export interface MonthCell {
  date: string;
  /** Día del mes (1–31). */
  day: number;
  inMonth: boolean;
}

/** Rejilla de un mes con semanas de lunes a domingo (celdas de relleno de los meses vecinos marcadas con `inMonth: false`). */
export function buildMonth(year: number, month: number): MonthCell[][] {
  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7; // lunes = 0
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const total = Math.ceil((lead + daysInMonth) / 7) * 7;
  const cells: MonthCell[] = [];
  for (let i = 0; i < total; i += 1) {
    const d = new Date(Date.UTC(year, month, 1 - lead + i));
    cells.push({ date: d.toISOString().slice(0, 10), day: d.getUTCDate(), inMonth: d.getUTCMonth() === month });
  }
  return Array.from({ length: total / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

export function monthLabel(year: number, month: number): string {
  const s = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(year, month, 1)));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface SelectionResult {
  start: string;
  end: string;
  /** Mensaje si el clic no se pudo aplicar (la selección queda vacía o como estaba). */
  notice?: string;
}

/**
 * Selección al pulsar el primer día de un pack: ocupa ese día y los siguientes hasta completar `packDays` días seguidos.
 * Si alguno no está disponible (completo, pasado o fuera del calendario), avisa y deja la selección como estaba.
 */
export function packSelection(prev: { start: string; end: string }, clicked: string, packDays: PackDays, map: DayMap, firstBookable: string, lastDay: string): SelectionResult {
  if (!isSelectable(dayState(clicked, map, firstBookable))) return { ...prev, notice: 'Ese día no está disponible.' };
  const end = addDays(clicked, packDays - 1);
  if (end > lastDay) return { ...prev, notice: 'Ese pack llega más allá del calendario: elige un día anterior.' };
  for (let d = clicked; d <= end; d = addDays(d, 1)) {
    if (!isSelectable(dayState(d, map, firstBookable))) {
      return { ...prev, notice: `Con ${packDays} días seguidos desde ahí hay días ocupados: elige otro día de inicio o un pack más corto.` };
    }
  }
  return { start: clicked, end };
}

/** ¿Está el día dentro del rango elegido (extremos incluidos)? */
export const inRange = (date: string, sel: { start: string; end: string }) => sel.start !== '' && date >= sel.start && date <= (sel.end || sel.start);
