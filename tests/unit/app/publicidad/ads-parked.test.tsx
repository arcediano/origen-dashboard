import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const notFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});
vi.mock('next/navigation', () => ({ notFound: () => notFound() }));

async function parked() {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_ADS_ENABLED', '');
}

afterEach(() => {
  vi.unstubAllEnvs();
  notFound.mockClear();
});

describe('Publicidad aparcada en la primera fase', () => {
  it('el menú lateral no tiene la sección Publicidad ni sus entradas', async () => {
    await parked();
    const { DASHBOARD_NAV_SECTIONS } = await import('@/constants/sidebar');
    const marketing = DASHBOARD_NAV_SECTIONS.find((s) => s.label === 'Marketing')!;
    expect(marketing.items.map((i) => i.label)).toEqual(['Descuentos']);
    expect(JSON.stringify(DASHBOARD_NAV_SECTIONS)).not.toMatch(/account\/publicidad/);
  });

  it('las pantallas de publicidad y campañas no existen (404)', async () => {
    await parked();
    const ads = (await import('@/app/dashboard/account/publicidad/layout')).default;
    const campanas = (await import('@/app/dashboard/campanas/layout')).default;
    expect(() => ads({ children: null })).toThrow('NEXT_NOT_FOUND');
    expect(() => campanas({ children: null })).toThrow('NEXT_NOT_FOUND');
  });

  it('con la publicidad activada las pantallas se muestran', async () => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_ADS_ENABLED', 'true');
    const ads = (await import('@/app/dashboard/account/publicidad/layout')).default;
    expect(() => ads({ children: null })).not.toThrow();
    expect(notFound).not.toHaveBeenCalled();
  });

  it('la nota legal de la compra de créditos habla solo del asistente de IA', async () => {
    await parked();
    const { CreditsLegalNote } = await import('@/components/shared/CreditsLegalNote');
    const { container } = render(<CreditsLegalNote variant="purchase" />);
    expect(container.textContent).toMatch(/asistente de IA/);
    expect(container.textContent).not.toMatch(/publicidad/i);
  });
});
