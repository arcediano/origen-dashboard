import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { render } from '../../../helpers/render';
import { UserMenu } from '@/app/dashboard/components/header/UserMenu';
import { DASHBOARD_NAV_SECTIONS } from '@/constants/sidebar';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
}));

vi.mock('@/lib/api/auth', () => ({
  logoutUser: vi.fn(async () => undefined),
}));

describe('UserMenu', () => {
  it('expone atributos aria del trigger y despliega opciones canónicas', () => {
    render(
      <UserMenu
        userName="María Martínez"
        userEmail="maria@origen.es"
        userInitials="MM"
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Abrir menú de usuario' });
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(trigger);

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Mi cuenta')).toBeDefined();
    expect(screen.getByText('Centro de ayuda')).toBeDefined();
  });

  it('usa redirecciones canónicas en links clave', () => {
    render(
      <UserMenu
        userName="María Martínez"
        userEmail="maria@origen.es"
        userInitials="MM"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de usuario' }));

    const accountLink = screen.getByText('Mi cuenta').closest('a');
    const helpLink = screen.getByText('Centro de ayuda').closest('a');

    expect(accountLink?.getAttribute('href')).toBe('/dashboard/account');
    expect(helpLink?.getAttribute('href')).toBe('/ayuda');
  });

  it('cierra el menú con Escape', () => {
    render(
      <UserMenu
        userName="María Martínez"
        userEmail="maria@origen.es"
        userInitials="MM"
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Abrir menú de usuario' });
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  describe('visibilidad en marketplace (readinessReport)', () => {
    it('muestra el motivo real y legible cuando hay un campo de perfil pendiente', () => {
      render(
        <UserMenu
          userName="María Martínez"
          userEmail="maria@origen.es"
          userInitials="MM"
          readinessReport={{
            canSubmitProducts: false,
            blockers: ['MISSING_DELIVERY_OPTION'],
            documentChecks: { CIF: 'MISSING', SEGURO_RC: 'MISSING', MANIPULADOR_ALIMENTOS: 'MISSING' },
          } as any}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de usuario' }));

      // No debe implicar que el motivo es "no tener productos" -- el
      // requisito real (opción de envío) no tiene nada que ver con productos.
      expect(screen.getByText('Perfil no visible en el marketplace')).toBeDefined();
      expect(screen.getByText(/Añade al menos un método de envío activo/)).toBeDefined();
      expect(screen.queryByText(/missing delivery option/i)).toBeNull();
    });

    it('muestra el motivo de estado del productor cuando es el único bloqueante (antes se ocultaba sin dar ninguna razón)', () => {
      render(
        <UserMenu
          userName="María Martínez"
          userEmail="maria@origen.es"
          userInitials="MM"
          readinessReport={{
            canSubmitProducts: false,
            blockers: ['STATUS_NOT_ACTIVE:PENDING_VERIFICATION'],
            documentChecks: { CIF: 'MISSING', SEGURO_RC: 'MISSING', MANIPULADOR_ALIMENTOS: 'MISSING' },
          } as any}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de usuario' }));

      expect(
        screen.getByText(/pendiente de revisión por nuestro equipo/),
      ).toBeDefined();
    });

    it('muestra el estado visible cuando canSubmitProducts es true', () => {
      render(
        <UserMenu
          userName="María Martínez"
          userEmail="maria@origen.es"
          userInitials="MM"
          readinessReport={{
            canSubmitProducts: true,
            blockers: [],
            documentChecks: { CIF: 'VERIFIED', SEGURO_RC: 'VERIFIED', MANIPULADOR_ALIMENTOS: 'VERIFIED' },
          } as any}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de usuario' }));

      expect(screen.getByText('Visible — productos publicados')).toBeDefined();
    });
  });

  it('el productor ve en el menú del avatar la sección Finanzas con las mismas entradas y orden que el menú lateral', () => {
    render(<UserMenu userName="Ana" userEmail="ana@origen.es" userInitials="AP" userType="producer" />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de usuario' }));

    const group = screen.getByTestId('user-menu-finance');
    expect(group.textContent).toMatch(/^Finanzas/);
    // En escritorio (lg+) la sección está en el menú lateral: el desplegable solo la muestra en móvil/tablet
    expect(group.className).toContain('lg:hidden');
    const links = Array.from(group.querySelectorAll('a')).map((a) => [a.textContent, a.getAttribute('href')]);
    const sidebar = DASHBOARD_NAV_SECTIONS.find((s) => s.id === 'finanzas')!.items.map((i) => [i.label, i.href]);
    expect(links).toEqual(sidebar);
    expect(links).toEqual([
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
    // «Mi cuenta» ya no promete «cobros»: la cuenta de cobro es solo la configuración de Stripe
    expect(screen.getByText('Seguridad, cuenta de cobro y perfil comercial')).toBeDefined();
  });

  it('un comprador no ve la sección Finanzas', () => {
    render(<UserMenu userName="Ana" userEmail="ana@origen.es" userInitials="AP" userType="customer" />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de usuario' }));
    expect(screen.queryByTestId('user-menu-finance')).toBeNull();
  });
});
