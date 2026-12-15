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
import OldFacturas from '@/app/dashboard/facturas/page';
import OldFacturasOrigen from '@/app/dashboard/finanzas/facturas-origen/page';
import { DASHBOARD_NAV_SECTIONS, getDashboardPageTitle } from '@/constants/sidebar';

describe('Reestructura Cuenta / Finanzas', () => {
  it('Cuenta solo contiene lo personal: seguridad y perfil del productor (la cuenta de cobro está en Configuraciones; sin cobros ni facturación)', () => {
    render(<AccountPage />);
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/dashboard/account/security', '/dashboard/profile']));
    expect(hrefs).not.toContain('/dashboard/configuracion/cobro');
    expect(hrefs).not.toContain('/dashboard/account/payments');
    expect(hrefs).not.toContain('/dashboard/account/facturacion');
    expect(screen.queryByText('Facturación')).toBeNull();
  });

  it('Cuenta avisa de dónde están ahora los cobros y las facturas', () => {
    render(<AccountPage />);
    expect(screen.getByTestId('account-finance-pointer')).toHaveAttribute('href', '/dashboard/finanzas');
  });

  it('el menú lateral tiene una sección Finanzas con el resumen financiero y un único acceso a Facturación', () => {
    const finanzas = DASHBOARD_NAV_SECTIONS.find((s) => s.id === 'finanzas');
    expect(finanzas?.label).toBe('Finanzas');
    expect(finanzas?.items.map((i) => [i.label, i.href])).toEqual([
      ['Resumen financiero', '/dashboard/finanzas'],
      ['Facturación', '/dashboard/finanzas/facturacion'],
    ]);
  });

  it('títulos de las rutas nuevas', () => {
    expect(getDashboardPageTitle('/dashboard/finanzas')).toBe('Resumen financiero');
    expect(getDashboardPageTitle('/dashboard/finanzas/facturacion')).toBe('Facturación');
    expect(getDashboardPageTitle('/dashboard/finanzas/creditos')).toBe('Créditos y premios');
    expect(getDashboardPageTitle('/dashboard/configuracion/cobro')).toBe('Cuenta de cobro');
  });

  it('las rutas antiguas redirigen a las nuevas (enlaces, marcadores y avisos ya enviados)', () => {
    for (const [Page, target] of [
      [OldPayments, '/dashboard/finanzas'],
      [OldStripe, '/dashboard/configuracion/cobro'],
      [OldHistory, '/dashboard/finanzas?vista=historial'],
      [FinanzasHistorial, '/dashboard/finanzas?vista=historial'],
      [OldFacturacion, '/dashboard/finanzas/facturacion?tab=comisiones'],
      [OldFacturas, '/dashboard/finanzas/facturacion?tab=ventas'],
      [OldFacturasOrigen, '/dashboard/finanzas/facturacion?tab=comisiones'],
    ] as const) {
      redirectMock.mockClear();
      (Page as () => unknown)();
      expect(redirectMock).toHaveBeenCalledWith(target);
    }
  });
});

describe('Configuraciones incluye la cuenta de cobro', () => {
  it('lista «Cuenta de cobro» junto a notificaciones y envíos', async () => {
    const { default: ConfiguracionPage } = await import('@/app/dashboard/configuracion/page');
    render(<ConfiguracionPage />);
    const hrefs = Array.from(document.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/dashboard/configuracion/notificaciones', '/dashboard/configuracion/cobro', '/dashboard/configuracion/envios']));
  });
});
