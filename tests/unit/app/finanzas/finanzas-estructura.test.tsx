import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }), usePathname: () => '/dashboard/account' }));

import AccountPage from '@/app/dashboard/account/page';
import { resolvePortalLink } from '@/lib/portal-links';
import { DASHBOARD_NAV_SECTIONS, getDashboardPageTitle } from '@/constants/sidebar';

describe('Reestructura Cuenta / Finanzas', () => {
  it('Cuenta solo contiene lo personal: seguridad y perfil del productor (la cuenta de cobro está en Configuraciones; sin cobros ni facturación)', () => {
    render(<AccountPage />);
    // El aviso «dónde están ahora los cobros» (account-finance-pointer) sí enlaza a Finanzas: es el único enlace permitido.
    const hrefs = Array.from(document.querySelectorAll('a:not([data-testid="account-finance-pointer"])')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/dashboard/account/security', '/dashboard/profile']));
    expect(hrefs).not.toContain('/dashboard/settings/payout-account');
    expect(hrefs).not.toContain('/dashboard/finances');
    expect(hrefs).not.toContain('/dashboard/finances/billing?tab=commissions');
    expect(screen.queryByText('Facturación')).toBeNull();
  });

  it('Cuenta avisa de dónde están ahora los cobros y las facturas', () => {
    render(<AccountPage />);
    expect(screen.getByTestId('account-finance-pointer')).toHaveAttribute('href', '/dashboard/finances');
  });

  it('el menú lateral tiene una sección Finanzas con el resumen financiero y un único acceso a Facturación', () => {
    const finanzas = DASHBOARD_NAV_SECTIONS.find((s) => s.id === 'finanzas');
    expect(finanzas?.label).toBe('Finanzas');
    expect(finanzas?.items.map((i) => [i.label, i.href])).toEqual([
      ['Resumen financiero', '/dashboard/finances'],
      ['Facturación', '/dashboard/finances/billing'],
    ]);
  });

  it('títulos de las rutas nuevas', () => {
    expect(getDashboardPageTitle('/dashboard/finances')).toBe('Resumen financiero');
    expect(getDashboardPageTitle('/dashboard/finances/billing')).toBe('Facturación');
    expect(getDashboardPageTitle('/dashboard/finances/credits')).toBe('Créditos y premios');
    expect(getDashboardPageTitle('/dashboard/settings/payout-account')).toBe('Cuenta de cobro');
  });

  it('las rutas antiguas redirigen a las nuevas (enlaces, marcadores y avisos ya enviados)', () => {
    for (const [path, target] of [
      ['/dashboard/account/payments', '/dashboard/finances'],
      ['/dashboard/account/payments/stripe', '/dashboard/settings/payout-account'],
      ['/dashboard/account/payments/history', '/dashboard/finances?view=history'],
      ['/dashboard/finanzas/historial', '/dashboard/finances?view=history'],
      ['/dashboard/account/facturacion', '/dashboard/finances/billing?tab=commissions'],
      ['/dashboard/facturas', '/dashboard/finances/billing?tab=sales'],
      ['/dashboard/finanzas/facturas-origen', '/dashboard/finances/billing?tab=commissions'],
    ] as const) {
      expect(resolvePortalLink(path)).toBe(target);
    }
  });
});

describe('Configuraciones incluye la cuenta de cobro', () => {
  it('lista «Cuenta de cobro» junto a notificaciones y envíos', async () => {
    const { default: ConfiguracionPage } = await import('@/app/dashboard/settings/page');
    render(<ConfiguracionPage />);
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/dashboard/settings/notifications', '/dashboard/settings/payout-account', '/dashboard/settings/shipping']));
  });
});
