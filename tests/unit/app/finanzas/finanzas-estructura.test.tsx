import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
const redirectMock = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ redirect: redirectMock, useRouter: () => ({ push: vi.fn(), back: vi.fn() }), usePathname: () => '/dashboard/account' }));

import AccountPage from '@/app/dashboard/account/page';
import OldPayments from '@/app/dashboard/account/payments/page';
import OldStripe from '@/app/dashboard/account/payments/stripe/page';
import OldHistory from '@/app/dashboard/account/payments/history/page';
import FinanzasHistorial from '@/app/dashboard/finanzas/historial/page';
import OldFacturacion from '@/app/dashboard/account/facturacion/page';
import { DASHBOARD_NAV_SECTIONS, getDashboardPageTitle } from '@/constants/sidebar';

describe('Reestructura Cuenta / Finanzas', () => {
  it('Cuenta solo contiene lo personal: seguridad, cuenta de cobro y perfil comercial (sin cobros ni facturación)', () => {
    render(<AccountPage />);
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/dashboard/account/security', '/dashboard/account/cobro', '/dashboard/profile']));
    expect(hrefs).not.toContain('/dashboard/account/payments');
    expect(hrefs).not.toContain('/dashboard/account/facturacion');
    expect(screen.queryByText('Facturación')).toBeNull();
  });

  it('Cuenta avisa de dónde están ahora los cobros y las facturas', () => {
    render(<AccountPage />);
    expect(screen.getByTestId('account-finance-pointer')).toHaveAttribute('href', '/dashboard/finanzas');
  });

  it('el menú lateral tiene una sección Finanzas con cobros y pagos, facturas de venta y facturas de Origen', () => {
    const finanzas = DASHBOARD_NAV_SECTIONS.find((s) => s.id === 'finanzas');
    expect(finanzas?.label).toBe('Finanzas');
    expect(finanzas?.items.map((i) => [i.label, i.href])).toEqual([
      ['Cobros y pagos', '/dashboard/finanzas'],
      ['Facturas de venta', '/dashboard/facturas'],
      ['Créditos y Rewards', '/dashboard/finanzas/creditos'],
      ['Facturas de Origen', '/dashboard/finanzas/facturas-origen'],
    ]);
  });

  it('títulos de las rutas nuevas', () => {
    expect(getDashboardPageTitle('/dashboard/finanzas')).toBe('Cobros y pagos');
    expect(getDashboardPageTitle('/dashboard/finanzas/creditos')).toBe('Créditos y Rewards');
    expect(getDashboardPageTitle('/dashboard/finanzas/facturas-origen')).toBe('Facturas de Origen');
    expect(getDashboardPageTitle('/dashboard/account/cobro')).toBe('Cuenta de cobro');
  });

  it('las rutas antiguas redirigen a las nuevas (enlaces, marcadores y avisos ya enviados)', () => {
    for (const [Page, target] of [
      [OldPayments, '/dashboard/finanzas'],
      [OldStripe, '/dashboard/account/cobro'],
      [OldHistory, '/dashboard/finanzas?vista=historial'],
      [FinanzasHistorial, '/dashboard/finanzas?vista=historial'],
      [OldFacturacion, '/dashboard/finanzas/facturas-origen'],
    ] as const) {
      redirectMock.mockClear();
      (Page as () => unknown)();
      expect(redirectMock).toHaveBeenCalledWith(target);
    }
  });
});
