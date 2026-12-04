import { describe, expect, it } from 'vitest';
import { normalizeNotice } from '@/components/features/auth/components/login-form';

describe('normalizeNotice', () => {
  it('deja intacto un texto normal', () => {
    expect(normalizeNotice('Tu sesión ha expirado.')).toBe('Tu sesión ha expirado.');
  });
  it('arregla el texto con + por espacio', () => {
    expect(normalizeNotice('Tu+sesión+ha+expirado.+Por+favor,+inicia+sesión')).toBe('Tu sesión ha expirado. Por favor, inicia sesión');
  });
  it('arregla el texto codificado dos veces (%20)', () => {
    expect(normalizeNotice('Tu%20sesi%C3%B3n%20ha%20expirado')).toBe('Tu sesión ha expirado');
  });
  it('no falla con un % suelto', () => {
    expect(normalizeNotice('100% seguro')).toBe('100% seguro');
  });
});
