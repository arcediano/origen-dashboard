import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { updateMock } = vi.hoisted(() => ({ updateMock: vi.fn() }));
vi.mock('@/lib/api/products', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/products')>()),
  updateProduct: updateMock,
}));

import { PublicationBlockersList } from '@/app/dashboard/products/components/PublicationBlockersList';
import { NO_SPECIAL_STORAGE } from '@/lib/products/storage';

const missing = [
  { id: 'ingredients', message: 'Indica los ingredientes', stepId: 'nutritional' },
  { id: 'storage', message: 'Indica las condiciones de conservación', stepId: 'nutritional' },
] as never;

describe('PublicationBlockersList', () => {
  beforeEach(() => vi.clearAllMocks());

  it('agrupa los pendientes del mismo paso con un solo enlace', () => {
    render(<PublicationBlockersList product={{ id: 'p1', hasVariants: false }} missing={missing} />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText('Indica los ingredientes')).toBeTruthy();
  });

  it('«sin condiciones especiales» guarda el texto estándar de conservación', async () => {
    updateMock.mockResolvedValue({ data: { id: 'p1' } });
    const onUpdated = vi.fn();
    render(
      <PublicationBlockersList
        product={{ id: 'p1', hasVariants: false, nutritionalInfo: { ingredients: ['sal'] } as never }}
        missing={missing}
        onProductUpdated={onUpdated}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /sin condiciones especiales/i }));
    await waitFor(() => expect(onUpdated).toHaveBeenCalled());
    expect(updateMock).toHaveBeenCalledWith('p1', {
      nutritionalInfo: expect.objectContaining({ ingredients: ['sal'], storageInstructions: NO_SPECIAL_STORAGE }),
    });
  });

  it('sin información nutricional no ofrece el atajo', () => {
    render(<PublicationBlockersList product={{ id: 'p1', hasVariants: false }} missing={missing} />);
    expect(screen.queryByRole('button', { name: /condiciones especiales/i })).toBeNull();
  });
});
