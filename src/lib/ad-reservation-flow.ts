/**
 * @file ad-reservation-flow.ts
 * @description Reglas puras del asistente «Reservar un punto de publicidad»: formatos, fechas (día de Madrid, desde mañana,
 * packs de 1, 3 o 5 días seguidos con descuento), validación del banner y qué puntos puede reservar un productor. Sin React ni red, para poder probarlas.
 */

import type { AdFormat, AdPlacement, AdTargetType } from '@/lib/api/ad-reservations';

/** Duraciones contratables (días seguidos) y descuento por pack: cuantos más días, mejor precio por día. Espejo de las reglas del servidor. */
export const PACK_DAYS = [1, 3, 5] as const;
export type PackDays = (typeof PACK_DAYS)[number];
export const PACK_DISCOUNT_PERCENT: Record<PackDays, number> = { 1: 0, 3: 10, 5: 20 };

/** Importe del pack en céntimos (IVA incluido) para una tarifa diaria en euros. */
export function packTotalCents(dailyRate: number, days: PackDays): number {
  return Math.round((Math.round(dailyRate * 100) * days * (100 - PACK_DISCOUNT_PERCENT[days])) / 100);
}
/** Productos del collage del banner de perfil (los más vendidos con foto). */
export const SHOWCASE_PRODUCTS = 3;
export const HEADLINE_MAX = 50;
export const TAGLINE_MAX = 100;
export const CTA_MAX = 24;

export const FORMAT_INFO: Record<AdFormat, { label: string; size: string; aspect: string; hint: string }> = {
  WIDE: { label: 'Cabecera panorámica', size: '1680 × 720 px', aspect: '7 / 3', hint: 'Ancho completo con titular a la izquierda.' },
  SLIM: { label: 'Franja', size: '1680 × 420 px', aspect: '4 / 1', hint: 'Banda baja y alargada con una frase y un botón.' },
  CARD: { label: 'Tarjeta', size: '1200 × 900 px', aspect: '4 / 3', hint: 'Imagen con el titular debajo, dentro de un listado.' },
};

export const SURFACE_LABELS = { WEB: 'Web', APP: 'App', BOTH: 'Web y app' } as const;

/** Un punto se puede reservar si está activo y admite promocionar algo (los de categoría y zona piden además elegirla). */
export function isReservable(p: AdPlacement): boolean {
  return p.isActive && (p.allowsProduct || p.allowsProducer);
}

export function targetsOf(p: AdPlacement): AdTargetType[] {
  return [p.allowsProduct && 'PRODUCT', p.allowsProducer && 'PRODUCER'].filter(Boolean) as AdTargetType[];
}

/** Objetivo comercial con el que empieza la reserva: decide qué se promociona y qué puntos se ofrecen. */
export type AdObjective = 'STORE' | 'PRODUCT';

export const OBJECTIVE_INFO: Record<AdObjective, { label: string; description: string; target: AdTargetType }> = {
  STORE: { label: 'Dar visibilidad a mi tienda', description: 'Tu perfil de productor delante de quien descubre tiendas.', target: 'PRODUCER' },
  PRODUCT: { label: 'Promocionar un producto', description: 'Un producto tuyo con enlace directo a su ficha.', target: 'PRODUCT' },
};

/** Puntos compatibles con el objetivo: los que admiten promocionar ese tipo de destino. */
export function placementsForObjective(placements: AdPlacement[], objective: AdObjective): AdPlacement[] {
  const target = OBJECTIVE_INFO[objective].target;
  return placements.filter((p) => targetsOf(p).includes(target));
}

/**
 * Todos los puntos reservables hoy se cobran por periodo contratado (CPD). El pago por clic no se ofrece hasta que el servidor
 * permita crear campañas CPC y exista una tarifa aprobada; no se inventa ninguna aquí.
 */
export const CPD_TERMS = 'Pagas por los días que eliges. Tu anuncio estará activo durante el periodo contratado, sujeto a las condiciones de distribución del punto; no garantizamos un número de impresiones ni de clics.';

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

export function daysBetween(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;
}

/** Error de la ventana elegida, o null si es válida. */
export function windowError(start: string, end: string, now: Date = new Date()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return 'Elige la fecha de inicio y la de fin.';
  if (start < firstBookableDay(now)) return 'Se reserva desde mañana: el día de hoy ya no está disponible.';
  if (end < start) return 'La fecha de fin no puede ser anterior a la de inicio.';
  if (!(PACK_DAYS as readonly number[]).includes(daysBetween(start, end))) return 'La publicidad se contrata por 1, 3 o 5 días seguidos.';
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

/** «12 créditos» / «1 crédito». */
export const formatCredits = (n: number): string => `${n} crédito${n === 1 ? '' : 's'}`;
