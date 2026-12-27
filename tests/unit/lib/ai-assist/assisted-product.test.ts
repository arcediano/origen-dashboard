import { describe, it, expect } from 'vitest';
import {
  EMPTY_TEXT_STATE,
  buildAssistedProductInput,
  firstInvalidStep,
  validateStep,
  type StepValidationInput,
} from '@/lib/ai-assist/assisted-product';

const valid: StepValidationInput = {
  ...EMPTY_TEXT_STATE,
  productDescription: 'Queso curado de oveja, intenso y cremoso',
  hasProductPhoto: true,
};

describe('assisted-product (formulario guiado de Origen Assist)', () => {
  it('exige la foto del producto en el paso de fotos', () => {
    expect(validateStep('images', { ...valid, hasProductPhoto: false })).toMatch(/foto del producto/);
    expect(validateStep('images', valid)).toBeNull();
  });

  it('exige una descripción mínima del producto', () => {
    expect(validateStep('story', { ...valid, productDescription: '  corto ' })).toMatch(/qué es tu producto/);
    expect(validateStep('story', valid)).toBeNull();
  });

  it('firstInvalidStep devuelve el primer paso que falla (o null)', () => {
    expect(firstInvalidStep(valid)).toBeNull();
    expect(firstInvalidStep({ ...valid, hasProductPhoto: false, productDescription: '' })).toBe('images');
    expect(firstInvalidStep({ ...valid, productDescription: '' })).toBe('story');
  });

  it('buildAssistedProductInput recorta y omite lo vacío: solo viajan textos e imágenes', () => {
    const images = { product: { mediaType: 'image/jpeg' as const, data: 'QUJD' } };
    const input = buildAssistedProductInput(
      { ...EMPTY_TEXT_STATE, name: '  Queso El Pastor ', productDescription: ' Queso curado de oveja ' },
      images,
    );
    expect(input).toEqual({ images, name: 'Queso El Pastor', productDescription: 'Queso curado de oveja' });
    expect(buildAssistedProductInput(EMPTY_TEXT_STATE, images).name).toBeUndefined();
  });
});
