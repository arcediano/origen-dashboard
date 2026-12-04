import { describe, it, expect } from 'vitest';
import { BANNER_SPEC, bannerQuality, describeBannerRequirement, heroCrop } from '@/lib/profile/banner-spec';
import { IMAGE_QUALITY_PRESETS } from '@/lib/validations/image-quality';

describe('banner-spec', () => {
  it('coincide con el preset de validación del navegador (una sola regla)', () => {
    const p = IMAGE_QUALITY_PRESETS.profileBanner;
    expect(p.minDimensions).toEqual(BANNER_SPEC.min);
    expect(p.aspectRatio).toEqual(BANNER_SPEC.ratio);
  });

  it('la medida recomendada es 3:1 y está dentro del rango admitido', () => {
    const { width, height } = BANNER_SPEC.recommended;
    expect(width / height).toBe(3);
    expect(width / height).toBeGreaterThanOrEqual(BANNER_SPEC.ratio.min);
    expect(width / height).toBeLessThanOrEqual(BANNER_SPEC.ratio.max);
    expect(describeBannerRequirement()).toContain('2400×800');
  });

  it('una 3:1 de 2400×800 se ve bien en escritorio y queda recortada al centro en móvil', () => {
    expect(bannerQuality(2400, 800, 'desktop')).toBe('good');
    expect(bannerQuality(2400, 800, 'mobile')).toBe('crop');
    expect(heroCrop(2400, 800, 'mobile').visibleWidth).toBeLessThan(0.35);
  });

  it('el mínimo 1600×600 aguanta el escritorio; una foto más pequeña se ampliaría demasiado', () => {
    expect(bannerQuality(1600, 600, 'desktop')).toBe('good');
    expect(bannerQuality(1200, 400, 'desktop')).toBe('blurry');
  });
});
