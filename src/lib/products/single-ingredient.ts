/**
 * Subcategorías de productos de UN solo ingrediente sin transformar (huevos, fruta fresca, miel, aceite de oliva…):
 * la lista de ingredientes no es obligatoria (Reglamento UE 1169/2011, art. 19.1.e). Misma lista que el servidor
 * (`SINGLE_INGREDIENT_SUBCATEGORY_SLUGS` en origen-master-microservices): el servidor decide para un producto guardado
 * (`publicationStatus.ingredientsRequired`); esta copia solo permite decidirlo antes de guardarlo.
 */
const SINGLE_INGREDIENT_SUBCATEGORY_SLUGS: ReadonlySet<string> = new Set([
  'huevos',
  'frutas-frescas',
  'verduras-hortalizas',
  'legumbres',
  'cereales-semillas',
  'setas-frescas',
  'carnes-frescas',
  'pescado-fresco',
  'mariscos-crustaceos',
  'miel',
  'aceite-oliva',
  'sales-especiales',
  'especias-hierbas',
]);

export function isSingleIngredientSubcategory(slug?: string | null): boolean {
  return !!slug && SINGLE_INGREDIENT_SUBCATEGORY_SLUGS.has(slug);
}
