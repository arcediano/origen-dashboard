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
