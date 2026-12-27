import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const { updateMock } = vi.hoisted(() => ({ updateMock: vi.fn() }));
vi.mock('@/lib/api/products', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/products')>()),
  updateProduct: updateMock,
}));

import { PublicationBlockersList } from '@/app/dashboard/products/components/PublicationBlockersList';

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

  it('ya no ofrece atajo de conservación (no bloquea la publicación)', () => {
    render(<PublicationBlockersList product={{ id: 'p1', hasVariants: false, nutritionalInfo: { ingredients: ['sal'] } as never }} missing={missing} />);
    expect(screen.queryByRole('button', { name: /condiciones especiales/i })).toBeNull();
  });
});
