import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/app/dashboard/components/PageHeader', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

import AccountPage from '@/app/dashboard/account/page';
import { DASHBOARD_NAV_SECTIONS } from '@/constants/sidebar';

describe('Mi cuenta · Publicidad', () => {
  it('el menú de Mi cuenta tiene la sección Publicidad', () => {
    render(<AccountPage />);
    const link = screen.getByRole('link', { name: /Publicidad/ });
    expect(link).toHaveAttribute('href', '/dashboard/account/publicidad');
  });

  it('Campañas ya no está en el menú lateral (vive dentro de Mi cuenta)', () => {
    const hrefs = DASHBOARD_NAV_SECTIONS.flatMap((s) => s.items).flatMap((i) => (i.submenu ? i.submenu.map((x) => x.href) : [i.href]));
    expect(hrefs).not.toContain('/dashboard/campanas');
  });
});
