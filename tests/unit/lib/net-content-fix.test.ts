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
