import { describe, it, expect } from 'vitest';
import { parseNetContentFix, formatNetContent } from '@/lib/net-content-fix';

describe('net-content-fix', () => {
  it('parsea cantidad y unidad', () => {
    expect(parseNetContentFix('12 ud')).toEqual({ netContent: 12, netContentUnit: 'ud' });
    expect(parseNetContentFix('0,75 L')).toEqual({ netContent: 0.75, netContentUnit: 'l' });
  });
  it('rechaza formatos inválidos', () => {
    for (const bad of ['', 'docena', '12', '0 ud', '-1 g']) expect(parseNetContentFix(bad)).toBeNull();
  });
  it('formatea para el productor', () => {
    expect(formatNetContent(12, 'ud')).toBe('12 unidades');
    expect(formatNetContent(0.5, 'kg')).toBe('0,5 kg');
    expect(formatNetContent(undefined, 'g')).toBe('');
  });
});

import { stockUnitInfo } from '@/lib/net-content-fix';

describe('stockUnitInfo · qué es «1 unidad» de stock', () => {
  it('docena y media docena', () => {
    expect(stockUnitInfo(12, 'ud')).toEqual({ plural: 'docenas', one: '1 docena (12 unidades)' });
    expect(stockUnitInfo(6, 'ud')?.plural).toBe('medias docenas');
  });
  it('otros packs y envases con peso o volumen', () => {
    expect(stockUnitInfo(4, 'ud')).toEqual({ plural: 'packs de 4 unidades', one: '1 pack de 4 unidades' });
    expect(stockUnitInfo(500, 'g')).toEqual({ plural: 'envases de 500 g', one: '1 envase de 500 g' });
    expect(stockUnitInfo(0.75, 'l')?.one).toBe('1 envase de 0,75 l');
  });
  it('sin formato o de 1 unidad no aporta nada', () => {
    expect(stockUnitInfo(undefined, 'ud')).toBeNull();
    expect(stockUnitInfo(0, 'g')).toBeNull();
    expect(stockUnitInfo(1, 'ud')).toBeNull();
  });
});
