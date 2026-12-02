/**
 * La tarjeta de pedido móvil muestra «cuándo cobras» solo cuando hay una fecha o un cobro útil.
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '../../helpers/render';
import { OrderCard } from '@/app/dashboard/orders/components/OrderCard';
import type { Order, PayoutOutlook } from '@/types/order';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/dashboard/orders',
}));

const baseOrder = (payoutOutlook?: PayoutOutlook): Order =>
  ({
    id: 'o1',
    orderNumber: 'ORG-2026-00200',
    customerName: 'Ana Pérez',
    total: 20,
    items: [{ id: 'i1', quantity: 1 }],
    status: 'delivered',
    payment: { status: 'paid' },
    shipping: { status: 'delivered' },
    timeline: [],
    createdAt: new Date('2026-12-01T10:00:00Z'),
    updatedAt: new Date('2026-12-01T10:00:00Z'),
    payoutOutlook,
  }) as unknown as Order;

describe('OrderCard · cobro del pedido', () => {
  it('muestra «Se pagará el 14 dic · 85,48 €» cuando el cobro está programado', () => {
    render(
      <OrderCard
        order={baseOrder({ state: 'scheduled', date: '2026-12-14T00:00:00Z', label: 'Se pagará el 14 dic · 85,48 €' })}
      />,
    );
    expect(screen.getByText('Se pagará el 14 dic · 85,48 €')).toBeInTheDocument();
  });

  it('no añade ruido en estados sin información útil (pedido sin pagar o esperando entrega)', () => {
    for (const state of ['not_applicable', 'waiting_delivery'] as const) {
      const { unmount } = render(<OrderCard order={baseOrder({ state, date: null, label: 'Texto interno' })} />);
      expect(screen.queryByText('Texto interno')).not.toBeInTheDocument();
      unmount();
    }
  });

  it('sin payoutOutlook (backend antiguo) la tarjeta se pinta igual', () => {
    render(<OrderCard order={baseOrder(undefined)} />);
    expect(screen.getByText('ORG-2026-00200')).toBeInTheDocument();
  });
});
