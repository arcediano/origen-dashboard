import type { NutritionalExemption } from '@/types/product';

/**
 * Aguas de bebida envasadas (mineral, de manantial…): exentas de información nutricional e ingredientes
 * (Reglamento UE 1169/2011, anexo V). El sistema las identifica por la SUBCATEGORÍA «Aguas» (slug `aguas`), no por el
 * nombre del producto, que puede no decir «agua». Debe coincidir con el servidor (`WATER_SUBCATEGORY_SLUG`).
 */
export const WATER_SUBCATEGORY_SLUG = 'aguas';

export function inferNutritionalExemption(subcategorySlug?: string | null): NutritionalExemption | null {
  return subcategorySlug === WATER_SUBCATEGORY_SLUG ? 'WATER' : null;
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
  // Edulcorantes de mesa (anexo V, punto 6).
  'edulcorantes',
  // Café, té e infusiones sin ingredientes añadidos (anexo V, punto 7).
  'cafe-te-infusiones',
  // Bebidas de más de 1,2 % vol. (art. 16.4): sin tabla ni ingredientes. El vino NO (Reglamento UE 2021/2117).
  'cervezas-artesanas',
  'licores-destilados',
]);

/** ¿La tabla nutricional es opcional? Aguas, subcategorías del anexo V y edulcorantes de mesa, decididos por la categoría. */
export function isNutritionTableExempt(p: { subcategorySlug?: string | null }): boolean {
  if (inferNutritionalExemption(p.subcategorySlug)) return true;
  return !!p.subcategorySlug && NUTRITION_TABLE_EXEMPT_SUBCATEGORY_SLUGS.has(p.subcategorySlug);
}

/** Categorías principales que no son alimento (cosmética): no llevan información nutricional, ingredientes ni conservación alimentaria. */
const NON_FOOD_CATEGORY_SLUGS: ReadonlySet<string> = new Set(['cosmetica']);

export function isNonFoodCategory(slug?: string | null): boolean {
  return !!slug && NON_FOOD_CATEGORY_SLUGS.has(slug);
}
