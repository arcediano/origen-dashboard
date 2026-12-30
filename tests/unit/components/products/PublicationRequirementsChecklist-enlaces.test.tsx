/** El aviso de error al publicar lleva un enlace explícito «Ir a <paso>» por cada requisito pendiente. */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PublicationRequirementsChecklist } from '@/app/dashboard/products/components/PublicationRequirementsChecklist';

const status = {
  canPublish: false,
  missing: [{ id: 'storage', stepId: 'nutritional', message: 'Indica las condiciones de conservación' }],
} as never;

describe('PublicationRequirementsChecklist — enlaces explícitos', () => {
  it('con explicitLinks muestra «Ir a Alimentaria» y salta al paso', () => {
    const onJump = vi.fn();
    render(<PublicationRequirementsChecklist publicationStatus={status} clientMissing={[]} onJumpToStep={onJump} explicitLinks title="Pendiente para publicar" />);
    expect(screen.getByText('Pendiente para publicar')).toBeTruthy();
    fireEvent.click(screen.getByText(/Ir a Alimentaria/));
    expect(onJump).toHaveBeenCalledWith('nutritional');
  });
  it('sin explicitLinks no añade el enlace', () => {
    render(<PublicationRequirementsChecklist publicationStatus={status} clientMissing={[]} onJumpToStep={vi.fn()} />);
    expect(screen.queryByText(/Ir a Alimentaria/)).toBeNull();
  });
  it('muestra la restricción del servidor con enlace a Verificación, aunque no falte ningún campo', () => {
    const blocked = { canPublish: false, missing: [], restriction: 'Para vender carne y lácteos verifica tu establecimiento autorizado.' } as never;
    render(<PublicationRequirementsChecklist publicationStatus={blocked} clientMissing={[]} />);
    expect(screen.getByText(/verifica tu establecimiento autorizado/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Ir a Verificación/ }).getAttribute('href')).toBe('/dashboard/profile/verification');
    expect(screen.getByText(/1 pendiente\)/)).toBeTruthy();
  });
});
