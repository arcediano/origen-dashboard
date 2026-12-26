import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { User, FileBadge } from 'lucide-react';
import { ProfileSectionList } from '@/app/dashboard/profile/components/ProfileSectionList';

describe('ProfileSectionList', () => {
  it('muestra cada sección con su enlace y su estado', () => {
    render(
      <ProfileSectionList
        sections={[
          { href: '/p', icon: User, title: 'Información personal', description: 'd', done: true, doneLabel: 'Completo', pendingLabel: 'Pendiente' },
          { href: '/v', icon: FileBadge, title: 'Documentación y verificación', description: 'd', done: false, doneLabel: 'Al día', pendingLabel: 'Pendiente' },
        ]}
      />,
    );
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.getByText('Completo')).toBeTruthy();
    expect(screen.getByText('Pendiente')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Documentación y verificación/ }).getAttribute('href')).toBe('/v');
  });
});
