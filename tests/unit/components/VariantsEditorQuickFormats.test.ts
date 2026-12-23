import { describe, expect, it } from 'vitest';
import { appendValue, QUICK_FORMATS } from '@/app/dashboard/products/components/steps/VariantsEditor';

describe('appendValue', () => {
  it('añade al final separando con coma', () => {
    expect(appendValue('', 'Docena (12 ud)')).toBe('Docena (12 ud)');
    expect(appendValue('250 g', '500 g')).toBe('250 g, 500 g');
  });

  it('no duplica un valor ya escrito (sin distinguir mayúsculas)', () => {
    expect(appendValue('1 KG, 500 g', '1 kg')).toBe('1 KG, 500 g');
  });

  it('normaliza espacios y vacíos', () => {
    expect(appendValue(' 250 g ,, ', '1 kg')).toBe('250 g, 1 kg');
  });
});

describe('QUICK_FORMATS', () => {
  it('incluye docena y media docena con su número de unidades', () => {
    expect(QUICK_FORMATS).toContain('Docena (12 ud)');
    expect(QUICK_FORMATS).toContain('Media docena (6 ud)');
  });
});
