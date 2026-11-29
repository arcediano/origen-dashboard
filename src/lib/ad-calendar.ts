/**
 * @file ad-calendar.ts
 * @description Reglas puras del calendario de reserva de un punto de publicidad: rejilla del mes, estado de cada día (libre, con
 * huecos, completo, no contratable) y selección de un rango de días seguidos que no cruce días completos. Sin React ni red.
 */

import { MAX_RESERVATION_DAYS, addDays, daysBetween } from '@/lib/ad-reservation-flow';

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

export interface Selection {
  start: string;
  end: string;
}

export interface SelectionResult {
  /** `end` vacío mientras solo se ha elegido el primer día. */
  start: string;
  end: string;
  /** Mensaje si el clic no se pudo aplicar tal cual (sigue habiendo selección válida). */
  notice?: string;
}

/**
 * Siguiente selección tras pulsar un día. Primer clic: empieza un rango. Segundo clic en un día igual o posterior: lo cierra, siempre
 * que no cruce días completos ni pase de 60 días; si no, avisa y deja el rango como estaba. Un clic anterior al inicio, o con el rango
 * ya cerrado, empieza uno nuevo.
 */
export function nextSelection(prev: { start: string; end: string }, clicked: string, map: DayMap, firstBookable: string): SelectionResult {
  if (!isSelectable(dayState(clicked, map, firstBookable))) return { ...prev, notice: 'Ese día no está disponible.' };
  const hasOpenStart = prev.start !== '' && prev.end === '';
  if (!hasOpenStart || clicked < prev.start) return { start: clicked, end: '' };

  if (daysBetween(prev.start, clicked) > MAX_RESERVATION_DAYS) {
    return { ...prev, notice: `Como máximo se reservan ${MAX_RESERVATION_DAYS} días seguidos.` };
  }
  for (let d = prev.start; d <= clicked; d = addDays(d, 1)) {
    if (!isSelectable(dayState(d, map, firstBookable))) {
      return { ...prev, notice: 'Hay días ocupados entre esas fechas: elige un tramo que no los cruce.' };
    }
  }
  return { start: prev.start, end: clicked };
}

/** ¿Está el día dentro del rango elegido (extremos incluidos)? */
export const inRange = (date: string, sel: { start: string; end: string }) => sel.start !== '' && date >= sel.start && date <= (sel.end || sel.start);
