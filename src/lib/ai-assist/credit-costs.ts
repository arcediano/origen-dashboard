/**
 * Créditos que cuesta cada acción del asistente de IA (petición del humano,
 * 2026-11-28: el coste real de una foto y de un producto entero es muy
 * distinto). Debe coincidir con `AI_CREDIT_COST` del backend (ai-usage.service).
 * El precio del crédito lo manda el backend (`getAiCreditsPricing`).
 */
export const AI_CREDIT_COST = {
  PRODUCT: 3,
  PROFILE_REVIEW: 2,
  PHOTO: 1,
} as const;

/** "1 crédito" / "3 créditos". */
export function creditsLabel(n: number): string {
  return `${n} ${n === 1 ? 'crédito' : 'créditos'}`;
}

/** IVA incluido en el precio de los créditos (los precios que ve el productor ya lo llevan). */
export const CREDITS_VAT_RATE_PCT = 21;

/** Separa un importe con IVA incluido en base imponible + IVA (céntimos, redondeo al céntimo). */
export function splitVatIncluded(totalCents: number): { baseCents: number; vatCents: number } {
  const baseCents = Math.round(totalCents / (1 + CREDITS_VAT_RATE_PCT / 100));
  return { baseCents, vatCents: totalCents - baseCents };
}

/** Qué se puede hacer con N créditos, en lenguaje llano ("1 producto o 4 fotos"). */
export function whatCreditsCover(credits: number): string {
  const photos = Math.max(0, credits);
  const products = Math.floor(photos / AI_CREDIT_COST.PRODUCT);
  const photosText = `${photos} ${photos === 1 ? 'foto' : 'fotos'}`;
  if (products < 1) return photosText;
  return `${products} ${products === 1 ? 'producto' : 'productos'} o ${photosText}`;
}
