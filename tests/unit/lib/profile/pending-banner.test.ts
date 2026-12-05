import { afterEach, describe, expect, it } from 'vitest';
import {
  PENDING_BANNER_TTL_MS,
  clearPendingBanner,
  loadPendingBanner,
  savePendingBanner,
} from '@/lib/profile/pending-banner';

const image = { dataUrl: 'data:image/jpeg;base64,QUJD', width: 2400, height: 800, token: 't', attemptsLeft: 1 };

afterEach(() => clearPendingBanner());

describe('pending-banner (imágenes ya pagadas y aún sin usar)', () => {
  it('guarda y recupera las imágenes con la elegida y la descripción', () => {
    savePendingBanner({ images: [image], selected: 0, description: 'huevos' });
    expect(loadPendingBanner()).toMatchObject({ images: [image], selected: 0, description: 'huevos' });
  });

  it('sin imágenes no guarda nada, y clear lo borra', () => {
    savePendingBanner({ images: [], selected: 0, description: 'x' });
    expect(loadPendingBanner()).toBeNull();
    savePendingBanner({ images: [image], selected: 0, description: 'x' });
    clearPendingBanner();
    expect(loadPendingBanner()).toBeNull();
  });

  it('caduca con el token del backend (no se ofrece una «segunda gratis» ya invalidada)', () => {
    savePendingBanner({ images: [image], selected: 0, description: 'x' }, 1_000);
    expect(loadPendingBanner(1_000 + PENDING_BANNER_TTL_MS - 1)).not.toBeNull();
    expect(loadPendingBanner(1_000 + PENDING_BANNER_TTL_MS + 1)).toBeNull();
  });
});
