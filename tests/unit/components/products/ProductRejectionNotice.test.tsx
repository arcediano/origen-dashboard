import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProductRejectionNotice } from '@/app/dashboard/products/components/ProductRejectionNotice';
import { mapApiProductToProduct } from '@/lib/api/products-mapper';

describe('ProductRejectionNotice', () => {
  it('muestra el motivo completo y la fecha', () => {
    const reason = 'La foto no muestra el producto completo. '.repeat(6).trim();
    render(<ProductRejectionNotice reason={reason} rejectedAt="2026-12-18T08:00:00Z" />);
    expect(screen.getByTestId('product-rejection-notice').textContent).toContain(reason);
    expect(screen.getByText(/Origen ha rechazado este producto · 18 de diciembre/)).toBeTruthy();
  });
  it('sin motivo no pinta nada', () => {
    const { container } = render(<ProductRejectionNotice reason={null} />);
    expect(container.firstChild).toBeNull();
  });
  it('el mapeador trae el motivo del backend (y null si no viene)', () => {
    const base = { id: 'p1', name: 'Agua' } as Parameters<typeof mapApiProductToProduct>[0];
    expect(mapApiProductToProduct({ ...base, rejectionReason: 'Falta la foto', rejectedAt: '2026-12-18T08:00:00Z' }).rejectionReason).toBe('Falta la foto');
    expect(mapApiProductToProduct(base).rejectionReason).toBeNull();
  });
});
