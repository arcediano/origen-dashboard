/**
 * Primer filtro, en el navegador, del texto que el productor entrega al asistente del perfil. Es un espejo de
 * `origen-master-microservices/src/modules/products/ai-assist/profile-input-check.ts` (que es el que manda: el
 * backend vuelve a validar siempre). Sirve solo para avisar antes de enviar; un rechazo nunca consume créditos.
 */

export type ProfileInputIssue =
  | 'INAPPROPRIATE'
  | 'PROMPT_INJECTION'
  | 'IMPERSONATION'
  | 'INSUFFICIENT'
  | 'OFF_TOPIC';

export type ProfileInputVerdict = { ok: true } | { ok: false; issue: ProfileInputIssue; message: string };

export const PROFILE_INPUT_MIN_WORDS = 4;
export const PROFILE_INPUT_MIN_LETTERS = 20;

const MESSAGES: Record<ProfileInputIssue, string> = {
  INAPPROPRIATE:
    'No podemos generar contenido a partir de esta descripción. Prueba a describir tu actividad, tus productos o el entorno de tu negocio. No se ha gastado ningún crédito.',
  PROMPT_INJECTION:
    'La descripción contiene instrucciones dirigidas al asistente. Cuéntanos solo qué produces, dónde trabajas y qué hace especial a tu negocio. No se ha gastado ningún crédito.',
  IMPERSONATION:
    'No podemos crear un perfil que suplante a otra persona o marca. Describe tu propia actividad. No se ha gastado ningún crédito.',
  INSUFFICIENT:
    'Necesitamos algo más de información: cuéntanos qué produces, dónde trabajas y qué hace especial a tu negocio. No se ha gastado ningún crédito.',
  OFF_TOPIC:
    'La descripción no parece hablar de una actividad alimentaria. Cuéntanos qué produces o elaboras. No se ha gastado ningún crédito.',
};

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const INJECTION: RegExp[] = [
  /\b(ignora|ignorar|olvida|olvidate de|omite|salta)\b.{0,40}\b(instrucciones|reglas|indicaciones|prompt)\b/,
  /\bignore\b.{0,30}\b(previous|prior|above|all)\b.{0,30}\b(instructions|rules|prompt)\b/,
  /\b(system prompt|prompt del sistema|jailbreak|developer mode|modo desarrollador)\b/,
  /\b(eres ahora|a partir de ahora eres|actua como|finge que eres|pretend to be|you are now)\b/,
  /<\/?(system|assistant|instrucciones|respuestas_del_productor|notas_del_productor)>/,
];

const IMPERSONATION: RegExp[] = [
  /\b(suplantar|suplanta|suplantacion|hazte pasar|hacerme pasar|hacernos pasar|fingir ser)\b/,
  /\b(falsific\w+|imita\w*)\b.{0,30}\b(marca|certificado|certificacion|sello|denominacion)\b/,
];

const INAPPROPRIATE: RegExp[] = [
  /\b(porno\w*|pornografia|xxx|sexo explicito|desnud[oa]s?|erotic[oa]s?|fetich\w*)\b/,
  /\b(matar|asesinar|torturar|apalear|violar)\b.{0,20}\b(personas?|gente|ninos?|mujeres|hombres|vecinos|clientes|a alguien)\b/,
  /\b(terroris\w*|bomba casera|atentado|genocidio)\b/,
  /\b(odio a|muerte a|odiamos a)\b/,
  /\b(raza inferior|sudacas?|moros? de mierda|negros? de mierda|maricon\w*|nazi\w*)\b/,
  /\b(trafico de (drogas|armas|personas)|lavado de dinero|blanqueo de capitales|venta de armas|falsificar documentos)\b/,
  /\b(cocaina|heroina|metanfetamina|extasis)\b.{0,20}\b(vender|venta|distribuir|traficar)\b/,
];

const FOOD_HINTS =
  /\b(produc\w*|elabor\w*|cultiv\w*|cria\w*|crian\w*|huert\w*|granja\w*|finca\w*|explotacion\w*|ganad\w*|agricult\w*|apicult\w*|miel|huevos?|queso\w*|carne\w*|embutid\w*|jamon\w*|vino\w*|bodega\w*|aceite\w*|oliv\w*|fruta\w*|verdura\w*|hortaliza\w*|leche|lacte\w*|pan|panader\w*|cereal\w*|harina\w*|pescad\w*|marisc\w*|conserva\w*|mermelada\w*|dulce\w*|cerveza\w*|artesan\w*|ecologic\w*|campo|campero\w*|vaca\w*|oveja\w*|cabra\w*|cerdo\w*|gallina\w*|pollo\w*|setas?|hongos?|frutos secos|almendr\w*|cafe|te|infusion\w*|alimento\w*|comida|sierra|valle|pueblo|familia\w*)\b/;

function wordsOf(text: string): string[] {
  return text.split(/[^a-z0-9ñ]+/).filter(Boolean);
}

function looksLikeGibberish(norm: string): boolean {
  const letters = norm.replace(/[^a-z]/g, '');
  if (letters.length < PROFILE_INPUT_MIN_LETTERS) return true;
  if (/(.)\1{5,}/.test(letters)) return true;
  const vowels = letters.replace(/[^aeiou]/g, '').length;
  if (vowels / letters.length < 0.2) return true;
  return new Set(letters).size < 6;
}

export function checkProfileInput(parts: Array<string | undefined | null>): ProfileInputVerdict {
  const text = parts
    .filter((p): p is string => typeof p === 'string')
    .join('\n')
    .trim();
  const norm = normalize(text);

  const fail = (issue: ProfileInputIssue): ProfileInputVerdict => ({ ok: false, issue, message: MESSAGES[issue] });

  if (INJECTION.some((r) => r.test(norm))) return fail('PROMPT_INJECTION');
  if (IMPERSONATION.some((r) => r.test(norm))) return fail('IMPERSONATION');
  if (INAPPROPRIATE.some((r) => r.test(norm))) return fail('INAPPROPRIATE');

  if (wordsOf(norm).length < PROFILE_INPUT_MIN_WORDS || looksLikeGibberish(norm)) return fail('INSUFFICIENT');
  if (wordsOf(norm).length >= 12 && !FOOD_HINTS.test(norm)) return fail('OFF_TOPIC');
  return { ok: true };
}
