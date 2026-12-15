import { describe, expect, it } from 'vitest';
import { postLoginPath, resolvePortalLink } from '@/lib/portal-links';

describe('enlaces históricos del portal', () => {
  it('conserva el identificador de disputa y el fragmento', () => {
    expect(resolvePortalLink('/dashboard/disputas?id=DISP%2F1#message'))
      .toBe('/dashboard/disputes?id=DISP%2F1#message');
  });

  it('conserva la pestaña histórica y los demás parámetros', () => {
    expect(resolvePortalLink('/dashboard/finanzas/facturas-origen?source=email'))
      .toBe('/dashboard/finances/billing?source=email&tab=commissions');
  });

  it('vuelve al destino después del login sin saltarse el onboarding', () => {
    expect(postLoginPath('/dashboard/disputas?id=123', true)).toBe('/dashboard/disputes?id=123');
    expect(postLoginPath('/dashboard/disputas?id=123', false)).toBe('/onboarding');
    expect(postLoginPath('/onboarding?step=3', false)).toBe('/onboarding?step=3');
  });

  it('conserva el destino o el panel por defecto cuando el estado del onboarding es null', () => {
    expect(postLoginPath('/dashboard/disputas?id=123', null)).toBe('/dashboard/disputes?id=123');
    expect(postLoginPath(null, null)).toBe('/dashboard');
  });

  it.each(['//another.example/path', '/\\another.example/path', 'https://another.example', 'javascript:alert(1)'])(
    'no navega a una URL externa o inválida: %s',
    (href) => {
      expect(resolvePortalLink(href)).toBeUndefined();
      expect(postLoginPath(href, true)).toBe('/dashboard');
    },
  );
});
