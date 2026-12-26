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
