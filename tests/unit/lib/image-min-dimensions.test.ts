import { describe, it, expect } from 'vitest';
import { IMAGE_QUALITY_PRESETS, meetsMinDimensions } from '@/lib/validations/image-quality';
import { optimizeImageFile } from '@/lib/validations/optimize-image';

describe('meetsMinDimensions: independiente de la orientación', () => {
  const min = IMAGE_QUALITY_PRESETS.profileGallery.minDimensions; // 1200×800
  it('acepta la misma foto en horizontal o vertical', () => {
    expect(meetsMinDimensions({ width: 1280, height: 960 }, min)).toBe(true); // foto de WhatsApp
    expect(meetsMinDimensions({ width: 960, height: 1280 }, min)).toBe(true); // vertical
  });
  it('rechaza lo que de verdad es pequeño', () => {
    expect(meetsMinDimensions({ width: 1000, height: 700 }, min)).toBe(false);
    expect(meetsMinDimensions({ width: 700, height: 1000 }, min)).toBe(false);
  });
  it('el logo pide 300×300, no 800', () => {
    expect(IMAGE_QUALITY_PRESETS.businessLogo.minDimensions).toEqual({ width: 300, height: 300 });
  });
});

describe('optimizeImageFile', () => {
  it('no toca GIF ni ficheros que no son imagen', async () => {
    const gif = new File(['x'], 'a.gif', { type: 'image/gif' });
    const pdf = new File(['x'], 'a.pdf', { type: 'application/pdf' });
    expect(await optimizeImageFile(gif)).toBe(gif);
    expect(await optimizeImageFile(pdf)).toBe(pdf);
  });
});
