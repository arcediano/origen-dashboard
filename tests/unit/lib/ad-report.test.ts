import { describe, expect, it } from 'vitest';
import { formatCtr, shortDay } from '@/lib/ad-report';

describe('ad-report', () => {
  it('CTR: un decimal por debajo del 10 %, sin decimales por encima, y guion sin impresiones', () => {
    expect(formatCtr(0.034, 1000)).toBe('3,4 %');
    expect(formatCtr(0.25, 40)).toBe('25 %');
    expect(formatCtr(0, 0)).toBe('—');
    expect(formatCtr(0, 500)).toBe('0 %');
  });

  it('etiqueta de día corta en español', () => {
    expect(shortDay('2026-12-03')).toMatch(/3\s+dic/);
  });
});
