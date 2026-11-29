import { describe, expect, it } from 'vitest';
import { barHeights, formatCtr, shortDay } from '@/lib/ad-report';

describe('ad-report', () => {
  it('CTR: un decimal por debajo del 10 %, sin decimales por encima, y guion sin impresiones', () => {
    expect(formatCtr(0.034, 1000)).toBe('3,4 %');
    expect(formatCtr(0.25, 40)).toBe('25 %');
    expect(formatCtr(0, 0)).toBe('—');
    expect(formatCtr(0, 500)).toBe('0 %');
  });

  it('alturas de la serie: el máximo a 100, los días sin datos a 0 y un mínimo visible para los pequeños', () => {
    expect(barHeights([0, 50, 100])).toEqual([0, 50, 100]);
    expect(barHeights([1, 1000])).toEqual([4, 100]);
    expect(barHeights([0, 0, 0])).toEqual([0, 0, 0]);
    expect(barHeights([])).toEqual([]);
  });

  it('etiqueta de día corta en español', () => {
    expect(shortDay('2026-12-03')).toMatch(/3\s+dic/);
  });
});
