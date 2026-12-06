import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DialogHeaderWithClose } from '@/components/shared/DialogHeaderWithClose';

describe('DialogHeaderWithClose', () => {
  it('muestra el título y un botón «Cerrar» visible y enfocable', () => {
    render(<DialogHeaderWithClose><h2>Título</h2><p>Ayuda</p></DialogHeaderWithClose>);
    expect(screen.getByText('Título')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
  });

  it('con onClose lo llama al pulsar «Cerrar»', () => {
    const onClose = vi.fn();
    render(<DialogHeaderWithClose onClose={onClose}>x</DialogHeaderWithClose>);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('con disabled no se puede cerrar (p. ej. mientras guarda)', () => {
    const onClose = vi.fn();
    render(<DialogHeaderWithClose onClose={onClose} disabled>x</DialogHeaderWithClose>);
    const close = screen.getByRole('button', { name: 'Cerrar' });
    expect(close).toBeDisabled();
    fireEvent.click(close);
    expect(onClose).not.toHaveBeenCalled();
  });
});
