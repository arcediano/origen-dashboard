import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResponsiveSheet } from '@/components/shared/responsive-sheet';

let mobile = false;
vi.mock('@arcediano/ux-library', async (orig) => ({
  ...(await orig<typeof import('@arcediano/ux-library')>()),
  useIsMobile: () => mobile,
}));

describe('ResponsiveSheet', () => {
  beforeEach(() => {
    mobile = false;
  });

  it('en escritorio se muestra como modal centrado y amplio con su título y contenido', () => {
    render(
      <ResponsiveSheet open onOpenChange={() => {}} title="Actualizar estado">
        <p>Contenido</p>
      </ResponsiveSheet>,
    );
    expect(screen.getByTestId('responsive-sheet-dialog')).toBeInTheDocument();
    expect(screen.getByText('Actualizar estado')).toBeInTheDocument();
    expect(screen.getByText('Contenido')).toBeInTheDocument();
  });

  it('en móvil sube como hoja inferior (sin el modal de escritorio)', () => {
    mobile = true;
    render(
      <ResponsiveSheet open onOpenChange={() => {}} title="Actualizar estado">
        <p>Contenido</p>
      </ResponsiveSheet>,
    );
    expect(screen.queryByTestId('responsive-sheet-dialog')).toBeNull();
    expect(screen.getByText('Actualizar estado')).toBeInTheDocument();
    expect(screen.getByText('Contenido')).toBeInTheDocument();
  });

  it('cerrado no pinta nada', () => {
    render(
      <ResponsiveSheet open={false} onOpenChange={() => {}} title="Oculto">
        <p>Contenido</p>
      </ResponsiveSheet>,
    );
    expect(screen.queryByText('Contenido')).toBeNull();
  });
});
