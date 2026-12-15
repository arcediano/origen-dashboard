import { describe, it, expect } from 'vitest';
import { resolvePortalLink } from '@/lib/portal-links';

describe('rutas antiguas de Campañas', () => {
  it('/dashboard/campanas lleva a Mi cuenta → Publicidad', () => {
    expect(resolvePortalLink('/dashboard/campanas')).toBe('/dashboard/account/advertising');
  });

  it('/dashboard/campanas/reservar lleva al asistente dentro de Publicidad', () => {
    expect(resolvePortalLink('/dashboard/campanas/reservar')).toBe('/dashboard/account/advertising/book');
  });
});
