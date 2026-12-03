import { describe, it, expect } from 'vitest';
import { isWhiteBorder } from '@/lib/validations/white-background';

const make = (size: number, border: [number, number, number], center: [number, number, number] = [30, 120, 60]) => {
  const d = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const inner = x > 1 && x < size - 2 && y > 1 && y < size - 2;
      const [r, g, b] = inner ? center : border;
      const i = (y * size + x) * 4;
      d.set([r, g, b, 255], i);
    }
  return d;
};

describe('isWhiteBorder', () => {
  it('fondo blanco con producto en el centro → true', () => expect(isWhiteBorder(make(48, [255, 255, 255]), 48)).toBe(true));
  it('blanco roto muy claro → true', () => expect(isWhiteBorder(make(48, [240, 240, 238]), 48)).toBe(true));
  it('fondo gris, madera o de color → false', () => {
    expect(isWhiteBorder(make(48, [150, 150, 150]), 48)).toBe(false);
    expect(isWhiteBorder(make(48, [200, 170, 120]), 48)).toBe(false);
    expect(isWhiteBorder(make(48, [255, 230, 200]), 48)).toBe(false);
  });
});
