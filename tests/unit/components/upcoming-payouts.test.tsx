import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

import { UpcomingPayouts } from '@/app/dashboard/account/payments/UpcomingPayouts';

const soon = new Date(Date.now() + 3 * 86400000).toISOString();
const later = new Date(Date.now() + 9 * 86400000).toISOString();
const item = (o: object) => ({ orderId: 'o1', orderNumber: 'ORG-1', deliveredAt: null, transferScheduledAt: soon, disputeDeadlineAt: null, netAmount: 42.5, ...o });

describe('UpcomingPayouts', () => {
  it('sin cobros pendientes lo dice y explica cuándo aparecerán', () => {
    render(<UpcomingPayouts payouts={[]} total={0} onSeeHistory={() => {}} />);
    expect(document.querySelector('[title="No tienes cobros pendientes"]')).not.toBeNull();
  });

  it('una fila por pedido con importe y fecha; el primero se marca como «Próximo» y abre el pedido', () => {
    render(<UpcomingPayouts payouts={[item({}), item({ orderId: 'o2', orderNumber: 'ORG-2', transferScheduledAt: later, netAmount: 10 })]} total={2} onSeeHistory={() => {}} />);
    expect(screen.getByText('Pedido ORG-1')).toBeInTheDocument();
    expect(screen.getByText('42,50 €')).toBeInTheDocument();
    expect(screen.getByText('Próximo')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Pedido ORG-2'));
    expect(push).toHaveBeenCalledWith('/dashboard/orders/o2');
  });

  it('un cobro retenido explica el motivo y no figura como próximo', () => {
    render(<UpcomingPayouts payouts={[item({ payoutFreeze: { frozen: true, reasonLabel: 'Disputa abierta' } })]} total={1} onSeeHistory={() => {}} />);
    expect(screen.getByText(/Retenido · Disputa abierta/)).toBeInTheDocument();
    expect(screen.getByText('Congelado')).toBeInTheDocument();
    expect(screen.queryByText('Próximo')).toBeNull();
  });

  it('si hay más cobros que filas, enlaza al historial', () => {
    const onSeeHistory = vi.fn();
    render(<UpcomingPayouts payouts={[item({})]} total={4} onSeeHistory={onSeeHistory} />);
    expect(screen.getByText(/y 3 cobros más programados/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /ver todo el historial/ }));
    expect(onSeeHistory).toHaveBeenCalled();
  });
});
