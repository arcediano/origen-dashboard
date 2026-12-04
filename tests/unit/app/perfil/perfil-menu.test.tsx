import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { firstName: 'Ana', lastName: 'Peña', email: 'ana@test.es' } }) }));
vi.mock('@/hooks/useLogout', () => ({ useLogout: () => ({ logout: vi.fn() }) }));
vi.mock('@/contexts/ReadinessContext', () => ({ useReadiness: () => ({ readiness: null }) }));

import PerfilPage from '@/app/dashboard/perfil/page';
import { DASHBOARD_NAV_SECTIONS, MOBILE_ROOT_TABS } from '@/constants/sidebar';

describe('Cuenta (pestaña móvil)', () => {
  it('da acceso a Marketing (descuentos y publicidad), que la barra inferior no incluye, con las mismas entradas que el menú lateral', () => {
    render(<PerfilPage />);
    expect(screen.getByRole('link', { name: /Campañas y rendimiento/ })).toHaveAttribute('href', '/dashboard/account/publicidad');
    expect(screen.getByRole('link', { name: /Reservar publicidad/ })).toHaveAttribute('href', '/dashboard/account/publicidad/reservar');
    expect(screen.getByRole('link', { name: /Oferta flash/ })).toHaveAttribute('href', '/dashboard/ofertas-flash');
    expect(screen.getByRole('link', { name: /Ofertas por cantidad/ })).toHaveAttribute('href', '/dashboard/ofertas-por-cantidad');
  });

  it('conserva los accesos que ya tenía', () => {
    render(<PerfilPage />);
    for (const href of ['/dashboard/account', '/dashboard/disputas', '/dashboard/configuracion', '/ayuda']) {
      expect(document.querySelector(`a[href="${href}"]`)).not.toBeNull();
    }
  });

  it('toda sección del menú lateral es alcanzable en móvil (barra inferior o pestaña Cuenta)', () => {
    render(<PerfilPage />);
    const tabs = new Set(MOBILE_ROOT_TABS.map((t) => t.href));
    const sidebarLinks = DASHBOARD_NAV_SECTIONS.flatMap((s) => s.items).flatMap((i) => (i.submenu ? i.submenu.map((x) => x.href) : [i.href])).filter(Boolean) as string[];
    const missing = sidebarLinks.filter((href) => !tabs.has(href) && !document.querySelector(`a[href="${href}"]`));
    expect(missing).toEqual([]);
  });

  it('agrupa el menú por las mismas secciones que el menú lateral: Cuenta, Mi tienda, Ventas, Marketing y Finanzas', () => {
    render(<PerfilPage />);
    const titles = Array.from(document.querySelectorAll('section[data-testid^="perfil-section-"] > h2')).map((h) => h.textContent);
    expect(titles).toEqual(['Cuenta', 'Mi tienda', 'Ventas', 'Marketing', 'Finanzas']);
  });

  it('Finanzas y Marketing llevan sus subsecciones, con los nombres y el orden del menú lateral', () => {
    render(<PerfilPage />);
    const links = (section: string) =>
      Array.from(document.querySelectorAll(`[data-testid="perfil-section-${section}"] a`)).map((a) => [a.querySelector('p')?.textContent, a.getAttribute('href')]);
    expect(links('finanzas')).toEqual([
<<<<<<< HEAD
      ['Resumen financiero', '/dashboard/finanzas'],
      ['Facturación', '/dashboard/finanzas/facturacion'],
=======
      ['Cobros y pagos', '/dashboard/finanzas'],
      ['Facturas de venta', '/dashboard/facturas'],
      ['Créditos y Rewards', '/dashboard/finanzas/creditos'],
      ['Facturas de Origen', '/dashboard/finanzas/facturas-origen'],
>>>>>>> b8483e954937465ed7f6f227d2004c62bee7a1d4
    ]);
    expect(links('rendimiento')).toEqual([
      ['Oferta flash', '/dashboard/ofertas-flash'],
      ['Ofertas por cantidad', '/dashboard/ofertas-por-cantidad'],
      ['Campañas y rendimiento', '/dashboard/account/publicidad'],
      ['Reservar publicidad', '/dashboard/account/publicidad/reservar'],
    ]);
    // Marketing se divide en sus dos submenús, como en el menú lateral
    const sub = Array.from(document.querySelectorAll('[data-testid="perfil-section-rendimiento"] p.bg-origen-crema\\/40')).map((p) => p.textContent);
    expect(sub).toEqual(['Descuentos', 'Publicidad']);
  });

  it('Disputas sigue en Ventas, el perfil en Mi tienda y las páginas de la barra inferior no se repiten', () => {
    render(<PerfilPage />);
    const hrefs = (section: string) => Array.from(document.querySelectorAll(`[data-testid="perfil-section-${section}"] a`)).map((a) => a.getAttribute('href'));
    expect(hrefs('ventas')).toEqual(['/dashboard/disputas']);
    expect(hrefs('tienda')).toEqual(['/dashboard/profile']);
  });
});
