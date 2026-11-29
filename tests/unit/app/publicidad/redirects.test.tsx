import { describe, it, expect, vi, beforeEach } from 'vitest';

const redirect = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ redirect }));

import CampanasRedirect from '@/app/dashboard/campanas/page';
import ReservarRedirect from '@/app/dashboard/campanas/reservar/page';

describe('rutas antiguas de Campañas', () => {
  beforeEach(() => redirect.mockReset());

  it('/dashboard/campanas lleva a Mi cuenta → Publicidad', () => {
    CampanasRedirect();
    expect(redirect).toHaveBeenCalledWith('/dashboard/account/publicidad');
  });

  it('/dashboard/campanas/reservar lleva al asistente dentro de Publicidad', () => {
    ReservarRedirect();
    expect(redirect).toHaveBeenCalledWith('/dashboard/account/publicidad/reservar');
  });
});
