import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
const fetchSellerDebts = vi.fn();
vi.mock('@/lib/api/orders', () => ({ fetchSellerDebts: () => fetchSellerDebts() }));

import { DebtsSection } from '@/app/dashboard/account/payments/DebtsSection';

const base = {
  orderId: 'o1',
  reason: '',
  createdAt: '2026-11-25T10:00:00Z',
  resolvedAt: null,
  concept: null,
  disputeId: null,
  chargedAt: null,
  chargeFailedAt: null,
};

describe('DebtsSection', () => {
  beforeEach(() => fetchSellerDebts.mockReset());

  it('no muestra nada si el productor no tiene deudas', async () => {
    fetchSellerDebts.mockResolvedValue({ data: [], status: 200 });
    const { container } = render(<DebtsSection />);
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });

  it('un contracargo perdido muestra el pedido, el importe y avisa de que aún no se cobra', async () => {
    fetchSellerDebts.mockResolvedValue({
      status: 200,
      data: [{ ...base, id: 'd1', orderNumber: 'ORG-2026-00071', kind: 'CHARGEBACK_LOST', status: 'PENDING_REVIEW', amount: 85.48, remaining: 85.48 }],
    });
    render(<DebtsSection />);
    expect(await screen.findByText(/Contracargo perdido · Pedido ORG-2026-00071/)).toBeInTheDocument();
    expect(screen.getByText('85,48 €')).toBeInTheDocument();
    expect(screen.getByText('Lo gestionaremos contigo')).toBeInTheDocument();
    expect(screen.getByText(/No se te cobra nada\s+todavía/)).toBeInTheDocument();
  });

  it('una deuda confirmada se cobra del saldo de Stripe y muestra el concepto con disputa y pedido', async () => {
    fetchSellerDebts.mockResolvedValue({
      status: 200,
      data: [
        {
          ...base,
          id: 'd2',
          orderNumber: 'ORG-2026-00064',
          kind: 'REVERSAL_FAILED',
          status: 'OPEN',
          amount: 58,
          remaining: 38,
          concept: 'Disputa dp_9 · Pedido ORG-2026-00064 · Reembolso sin saldo en tu cuenta',
        },
      ],
    });
    render(<DebtsSection />);
    expect(await screen.findByText('38,00 €')).toBeInTheDocument();
    expect(screen.getByText('Disputa dp_9 · Pedido ORG-2026-00064 · Reembolso sin saldo en tu cuenta')).toBeInTheDocument();
    expect(screen.getByText('Cobro en curso')).toBeInTheDocument();
    expect(screen.getByText(/se cobran directamente del saldo de tu cuenta de Stripe/)).toBeInTheDocument();
  });

  it('si el cobro falló la deuda se muestra vencida', async () => {
    fetchSellerDebts.mockResolvedValue({
      status: 200,
      data: [
        { ...base, id: 'd3', orderNumber: 'ORG-1', kind: 'STRIPE_FEE', status: 'OPEN', amount: 1, remaining: 1, chargeFailedAt: '2026-11-26T10:00:00Z' },
      ],
    });
    render(<DebtsSection />);
    expect(await screen.findByText('Vencida: no hay saldo en tu cuenta de Stripe')).toBeInTheDocument();
  });

  it('cada tarjeta explica de dónde viene la deuda (tasa de Stripe por un fallo en el pedido)', async () => {
    fetchSellerDebts.mockResolvedValue({
      status: 200,
      data: [{ ...base, id: 'd9', orderNumber: 'ORG-2026-00106', kind: 'STRIPE_FEE', status: 'OPEN', amount: 0.28, remaining: 0.28 }],
    });
    render(<DebtsSection />);
    expect(await screen.findByText(/tasa de Stripe de una disputa del pedido ORG-2026-00106/)).toBeInTheDocument();
    expect(screen.getByText(/a favor del comprador por un fallo/)).toBeInTheDocument();
  });
});
