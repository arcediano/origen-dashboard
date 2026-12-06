import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
import { DebtsSection, debtCause } from '@/app/dashboard/account/payments/DebtsSection';
import type { SellerDebtEntry } from '@/lib/api/orders';

const base = { orderId: 'o1', reason: '', createdAt: '2026-11-25T10:00:00Z', resolvedAt: null };
const debt = (o: Partial<SellerDebtEntry>): SellerDebtEntry =>
  ({ ...base, id: 'd1', orderNumber: 'ORG-2026-00071', kind: 'CHARGEBACK_LOST', status: 'PENDING_REVIEW', amount: 85.48, remaining: 85.48, ...o }) as SellerDebtEntry;

describe('DebtsSection', () => {
  it('sin deudas dice claramente que no hay nada pendiente', () => {
    render(<DebtsSection entries={[]} />);
    expect(document.querySelector('[title="No tienes deudas ni contracargos"]')).not.toBeNull();
  });

  it('un contracargo perdido va en «Lo gestionaremos contigo»: pedido, importe y aviso de que no se descuenta solo', () => {
    render(<DebtsSection entries={[debt({})]} />);
    const group = screen.getByTestId('debts-pending');
    expect(within(group).getByText('Lo gestionaremos contigo')).toBeInTheDocument();
    expect(within(group).getByText('Contracargo perdido')).toBeInTheDocument();
    expect(within(group).getByText(/Pedido ORG-2026-00071/)).toBeInTheDocument();
    expect(within(group).getAllByText('85,48 €').length).toBeGreaterThan(0);
    expect(within(group).getByText(/No se te descuenta nada automáticamente/)).toBeInTheDocument();
    expect(screen.queryByTestId('debts-open')).toBeNull();
  });

  it('una deuda confirmada va en «Se descuenta de tus próximos cobros» y muestra lo que queda, no el original', () => {
    render(<DebtsSection entries={[debt({ id: 'd2', orderNumber: 'ORG-2026-00064', kind: 'REVERSAL_FAILED', status: 'OPEN', amount: 58, remaining: 38 })]} />);
    const group = screen.getByTestId('debts-open');
    expect(within(group).getByText('Se descuenta de tus próximos cobros')).toBeInTheDocument();
    expect(within(group).getAllByText('38,00 €').length).toBeGreaterThan(0);
    expect(within(group).getByText(/No se te hace ningún cargo en el banco/)).toBeInTheDocument();
    expect(screen.queryByTestId('debts-pending')).toBeNull();
  });

  it('cada deuda explica de dónde viene y, al pulsarla, abre el pedido', () => {
    render(<DebtsSection entries={[debt({ id: 'd3', orderId: 'ea9a', orderNumber: 'ORG-2026-00106', kind: 'STRIPE_FEE', status: 'OPEN', amount: 0.28, remaining: 0.28 })]} />);
    expect(screen.getByText(/tasa de Stripe de una disputa del pedido ORG-2026-00106/)).toBeInTheDocument();
    expect(screen.getByText(/a favor del comprador por un fallo/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /del pedido ORG-2026-00106/ }));
    expect(push).toHaveBeenCalledWith('/dashboard/orders/ea9a');
  });

  it('las ya resueltas quedan aparte, sin mezclarse con lo pendiente', () => {
    render(<DebtsSection entries={[debt({ id: 'd4', status: 'SETTLED', remaining: 0, resolvedAt: '2026-11-30T10:00:00Z' }), debt({ id: 'd5', status: 'WAIVED', remaining: 0 })]} />);
    const resolved = screen.getByTestId('debts-resolved');
    expect(within(resolved).getAllByTestId('seller-debt-resolved')).toHaveLength(2);
    expect(within(resolved).getByText(/Saldada el/)).toBeInTheDocument();
    expect(within(resolved).getByText('Condonada')).toBeInTheDocument();
    expect(screen.queryByTestId('debts-open')).toBeNull();
    expect(screen.queryByTestId('debts-pending')).toBeNull();
  });

  it('describe cada origen de deuda', () => {
    expect(debtCause({ kind: 'REVERSAL_FAILED', orderNumber: 'ORG-2' })).toMatch(/devolución del pedido ORG-2/);
    expect(debtCause({ kind: 'CHARGEBACK_LOST', orderNumber: 'ORG-3' })).toMatch(/contracargo perdido del pedido ORG-3/);
    expect(debtCause({ kind: 'MANUAL', orderNumber: null })).toMatch(/anterior/);
  });
});
