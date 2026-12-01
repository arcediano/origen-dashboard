import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/app/dashboard/components/PageHeader', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

import AccountPage from '@/app/dashboard/account/page';
import { DASHBOARD_NAV_SECTIONS, getDashboardBreadcrumbs } from '@/constants/sidebar';

const marketing = () => DASHBOARD_NAV_SECTIONS.find((s) => s.label === 'Marketing')!;

describe('Publicidad en el menú', () => {
  it('el menú lateral la tiene dentro de Marketing, junto a Descuentos, con sus dos entradas', () => {
    const items = marketing().items;
    expect(items.map((i) => i.label)).toEqual(['Descuentos', 'Publicidad']);
    const pub = items.find((i) => i.id === 'publicidad')!;
    expect(pub.submenu?.map((x) => x.href)).toEqual([
      '/dashboard/account/publicidad',
      '/dashboard/account/publicidad/reservar',
    ]);
  });

  it('«Campañas y rendimiento» no se queda marcada al estar en «Reservar»', () => {
    const pub = marketing().items.find((i) => i.id === 'publicidad')!;
    const campanas = pub.submenu!.find((x) => x.id === 'publicidad-campanas')!;
    expect(campanas.matchPaths).toEqual(['/dashboard/account/publicidad']);
  });

  it('Mi cuenta ya no tiene la tarjeta de Publicidad', () => {
    render(<AccountPage />);
    expect(screen.queryByRole('link', { name: /Publicidad/ })).not.toBeInTheDocument();
  });

  it('las migas de Publicidad no pasan por «Cuenta»', () => {
    expect(getDashboardBreadcrumbs('/dashboard/account/publicidad/reservar').map((c) => c.label)).toEqual(['Inicio', 'Publicidad', 'Reservar']);
    expect(getDashboardBreadcrumbs('/dashboard/account/security').map((c) => c.label)).toContain('Cuenta');
  });
});
