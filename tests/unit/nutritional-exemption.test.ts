import { describe, it, expect } from 'vitest';
import {
  inferNutritionalExemption,
  isNonFoodCategory,
  isNutritionTableExempt,
} from '@/lib/products/nutritional-exemption';

describe('inferNutritionalExemption (por subcategoría, no por nombre)', () => {
  it('la subcategoría «aguas» es agua exenta', () => expect(inferNutritionalExemption('aguas')).toBe('WATER'));
  it.each(['vinos', 'zumos-naturales', 'quesos', '', null, undefined])('%s no es agua exenta', (slug) =>
    expect(inferNutritionalExemption(slug as string | null | undefined)).toBeNull(),
  );
});

describe('isNutritionTableExempt (anexo V)', () => {
  it.each(['frutas-frescas', 'verduras-hortalizas', 'setas-frescas', 'huevos', 'carnes-frescas', 'pescado-fresco', 'mariscos-crustaceos', 'especias-hierbas', 'sales-especiales', 'vinagres', 'edulcorantes', 'cafe-te-infusiones', 'cervezas-artesanas', 'licores-destilados', 'aguas'])(
    '%s no exige tabla nutricional',
    (slug) => expect(isNutritionTableExempt({ subcategorySlug: slug })).toBe(true),
  );
  it.each(['miel', 'aceite-oliva', 'quesos', 'pan-artesano', 'vinos', 'conservas-vegetales', null])(
    '%s sigue exigiéndola',
    (slug) => expect(isNutritionTableExempt({ subcategorySlug: slug })).toBe(false),
  );
});

describe('isNonFoodCategory', () => {
  it('la cosmética no es alimento y el resto sí', () => {
    expect(isNonFoodCategory('cosmetica')).toBe(true);
    expect(isNonFoodCategory('miel-apicultura')).toBe(false);
    expect(isNonFoodCategory(undefined)).toBe(false);
  });
});
