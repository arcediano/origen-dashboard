import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Review } from '@/types/review';
import { ReviewFlagDialog } from '@/app/dashboard/reviews/components/ReviewFlagDialog';

const review = {
  id: 'r1',
  type: 'product',
  targetId: 'p1',
  targetName: 'Queso nata de Cantabria',
  authorId: 'u1',
  authorName: 'Alberto Arcediano',
  rating: 3,
  title: 'Experiencia grata',
  content: 'Un gran queso de intenso sabor',
  status: 'approved',
  helpful: 1,
  notHelpful: 0,
  createdAt: new Date('2026-12-04T10:00:00Z'),
  updatedAt: new Date('2026-12-04T10:00:00Z'),
  verifiedPurchase: true,
} as Review;

const onConfirm = vi.fn();
const onClose = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  onConfirm.mockResolvedValue(true);
});

const setup = () => render(<ReviewFlagDialog review={review} onClose={onClose} onConfirm={onConfirm} />);

describe('ReviewFlagDialog', () => {
  it('no envía nada hasta confirmar: motivo → pantalla de confirmación → envío', async () => {
    setup();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();

    fireEvent.click(screen.getByLabelText(/Spam/));
    fireEvent.change(screen.getByLabelText(/Cuéntanos qué sucede/), { target: { value: 'Enlaces a otra tienda' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('¿Confirmas el reporte?')).toBeInTheDocument();
    expect(screen.getByText('Enlaces a otra tienda')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirmar reporte/ }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('r1', 'spam', 'Enlaces a otra tienda'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('con motivo "Otro" exige describir qué sucede', () => {
    setup();
    fireEvent.click(screen.getByLabelText(/Otro motivo/));
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Cuéntanos qué sucede/), { target: { value: 'Menciona datos personales' } });
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled();
  });

  it('si el envío falla se queda abierto en la confirmación para reintentar', async () => {
    onConfirm.mockResolvedValue(false);
    setup();
    fireEvent.click(screen.getByLabelText(/Reseña falsa/));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar reporte/ }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('r1', 'fake', undefined));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('¿Confirmas el reporte?')).toBeInTheDocument();
  });

  it('"Volver" regresa al paso del motivo sin perder lo elegido', () => {
    setup();
    fireEvent.click(screen.getByLabelText(/Spam/));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled();
  });
});
