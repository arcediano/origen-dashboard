import type { NutritionalExemption } from '@/types/product';

/**
 * Aguas de bebida envasadas (mineral, de manantial…): exentas de información nutricional e ingredientes
 * (Reglamento UE 1169/2011, anexo V). El sistema las identifica por el nombre; el productor no tiene que marcarlo.
 * Debe coincidir con `inferNutritionalExemption` del backend. «Agua de coco», «de rosas» o «de azahar» NO cuentan.
 */
const WATER_NAME_PATTERN = /\bagua(?:s)?\s+(?:mineral(?:es)?|de\s+manantial|de\s+bebida\s+envasada)\b/;

export function inferNutritionalExemption(name?: string | null): NutritionalExemption | null {
  if (!name) return null;
  const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return WATER_NAME_PATTERN.test(normalized) ? 'WATER' : null;
}

/**
 * Subcategorías cuya tabla nutricional es opcional (Reglamento UE 1169/2011, anexo V). Misma lista que el servidor
 * (`NUTRITION_TABLE_EXEMPT_SUBCATEGORY_SLUGS`): el servidor decide para un producto guardado
 * (`publicationStatus.nutritionTableExempt`); esta copia permite decidirlo antes de guardarlo.
 */
const NUTRITION_TABLE_EXEMPT_SUBCATEGORY_SLUGS: ReadonlySet<string> = new Set([
  'frutas-frescas',
  'verduras-hortalizas',
  'setas-frescas',
  'huevos',
  'carnes-frescas',
  'pescado-fresco',
  'mariscos-crustaceos',
  'especias-hierbas',
  'sales-especiales',
  'vinagres',
]);

const SWEETENER_NAME_PATTERN = /\bedulcorantes?\b/;

/** ¿La tabla nutricional es opcional? Aguas, subcategorías del anexo V y edulcorantes de mesa. */
export function isNutritionTableExempt(p: { name?: string | null; subcategorySlug?: string | null }): boolean {
  if (inferNutritionalExemption(p.name)) return true;
  if (p.subcategorySlug && NUTRITION_TABLE_EXEMPT_SUBCATEGORY_SLUGS.has(p.subcategorySlug)) return true;
  const normalized = (p.name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return SWEETENER_NAME_PATTERN.test(normalized);
}

/** Categorías principales que no son alimento (cosmética): no llevan información nutricional, ingredientes ni conservación alimentaria. */
const NON_FOOD_CATEGORY_SLUGS: ReadonlySet<string> = new Set(['cosmetica']);

export function isNonFoodCategory(slug?: string | null): boolean {
  return !!slug && NON_FOOD_CATEGORY_SLUGS.has(slug);
}
