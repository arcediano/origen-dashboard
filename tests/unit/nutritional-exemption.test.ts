import { describe, it, expect } from 'vitest';
import { inferNutritionalExemption } from '@/lib/products/nutritional-exemption';

describe('inferNutritionalExemption', () => {
  it.each(['Agua mineral Cabreiroa', 'AGUA MINERAL NATURAL sin gas', 'Agua de manantial 1,5 L', 'Aguas minerales del Pirineo'])(
    'detecta %s como agua exenta',
    (name) => expect(inferNutritionalExemption(name)).toBe('WATER'),
  );
  it.each(['Agua de coco', 'Agua de rosas', 'Agua de azahar', 'Edulcorante', 'Aguacate', '', null, undefined])(
    'no toma %s por agua exenta',
    (name) => expect(inferNutritionalExemption(name as string | null | undefined)).toBeNull(),
  );
});

import { isNutritionTableExempt } from '@/lib/products/nutritional-exemption';

describe('isNutritionTableExempt (anexo V)', () => {
  it.each(['frutas-frescas', 'verduras-hortalizas', 'setas-frescas', 'huevos', 'carnes-frescas', 'pescado-fresco', 'mariscos-crustaceos', 'especias-hierbas', 'sales-especiales', 'vinagres'])(
    '%s no exige tabla nutricional',
    (slug) => expect(isNutritionTableExempt({ name: 'x', subcategorySlug: slug })).toBe(true),
  );
  it.each(['miel', 'aceite-oliva', 'quesos', 'pan-artesano', 'vinos', 'conservas-vegetales', null])(
    '%s sigue exigiéndola',
    (slug) => expect(isNutritionTableExempt({ name: 'x', subcategorySlug: slug })).toBe(false),
  );
  it('edulcorante y agua por el nombre', () => {
    expect(isNutritionTableExempt({ name: 'Edulcorante de stevia' })).toBe(true);
    expect(isNutritionTableExempt({ name: 'Agua mineral' })).toBe(true);
  });
});

import { isNonFoodCategory } from '@/lib/products/nutritional-exemption';

describe('isNonFoodCategory', () => {
  it('la cosmética no es alimento y el resto sí', () => {
    expect(isNonFoodCategory('cosmetica')).toBe(true);
    expect(isNonFoodCategory('miel-apicultura')).toBe(false);
    expect(isNonFoodCategory(undefined)).toBe(false);
  });
});
