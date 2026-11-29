/**
 * @file ad-reservation-flow.ts
 * @description Reglas puras del asistente «Reservar un punto de publicidad»: formatos, fechas (día de Madrid, desde mañana,
 * máx. 60 días), validación del banner y qué puntos puede reservar un productor. Sin React ni red, para poder probarlas.
 */

import type { AdFormat, AdPlacement, AdTargetType } from '@/lib/api/ad-reservations';

export const MAX_RESERVATION_DAYS = 60;
export const HEADLINE_MAX = 50;
export const TAGLINE_MAX = 100;
export const CTA_MAX = 24;

export const FORMAT_INFO: Record<AdFormat, { label: string; size: string; aspect: string; hint: string }> = {
  WIDE: { label: 'Cabecera panorámica', size: '1680 × 720 px', aspect: '7 / 3', hint: 'Ancho completo con titular a la izquierda.' },
  SLIM: { label: 'Franja', size: '1680 × 420 px', aspect: '4 / 1', hint: 'Banda baja y alargada con una frase y un botón.' },
  CARD: { label: 'Tarjeta', size: '1200 × 900 px', aspect: '4 / 3', hint: 'Imagen con el titular debajo, dentro de un listado.' },
};

export const SURFACE_LABELS = { WEB: 'Web', APP: 'App', BOTH: 'Web y app' } as const;

/** Un punto por territorio necesita elegir una zona: de momento no se reserva desde el panel. */
export function isReservable(p: AdPlacement): boolean {
  return p.isActive && p.scope !== 'TERRITORY' && (p.allowsProduct || p.allowsProducer);
}

export function targetsOf(p: AdPlacement): AdTargetType[] {
  return [p.allowsProduct && 'PRODUCT', p.allowsProducer && 'PRODUCER'].filter(Boolean) as AdTargetType[];
}

/** Hoy en Madrid, `AAAA-MM-DD`. */
export function madridToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Primer día reservable: mañana (el día en curso ya no se puede reservar). */
export function firstBookableDay(now: Date = new Date()): string {
  return addDays(madridToday(now), 1);
}

export function lastBookableDay(start: string): string {
  return addDays(start, MAX_RESERVATION_DAYS - 1);
}

export function daysBetween(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;
}

/** Error de la ventana elegida, o null si es válida. */
export function windowError(start: string, end: string, now: Date = new Date()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return 'Elige la fecha de inicio y la de fin.';
  if (start < firstBookableDay(now)) return 'Se reserva desde mañana: el día de hoy ya no está disponible.';
  if (end < start) return 'La fecha de fin no puede ser anterior a la de inicio.';
  if (daysBetween(start, end) > MAX_RESERVATION_DAYS) return `Como máximo se reservan ${MAX_RESERVATION_DAYS} días seguidos.`;
  return null;
}

export function formatDay(day: string): string {
  return new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${day}T00:00:00Z`));
}

export interface BannerDraft {
  headline: string;
  tagline: string;
  ctaText: string;
  imageUrl: string | null;
}

/** Qué falta o sobra en el banner antes de poder pagar; vacío = listo. */
export function bannerIssues(d: BannerDraft): string[] {
  const issues: string[] = [];
  if (!d.imageUrl) issues.push('Añade una imagen para el banner.');
  const headline = d.headline.trim();
  if (!headline) issues.push('Escribe un titular.');
  else if (headline.length > HEADLINE_MAX) issues.push(`El titular no puede pasar de ${HEADLINE_MAX} caracteres.`);
  if (d.tagline.trim().length > TAGLINE_MAX) issues.push(`El subtítulo no puede pasar de ${TAGLINE_MAX} caracteres.`);
  const cta = d.ctaText.trim();
  if (!cta) issues.push('Escribe el texto del botón.');
  else if (cta.length > CTA_MAX) issues.push(`El botón no puede pasar de ${CTA_MAX} caracteres.`);
  return issues;
}

export function formatEur(cents: number): string {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}
