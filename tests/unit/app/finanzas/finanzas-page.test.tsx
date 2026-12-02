import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const search = vi.hoisted(() => ({ value: '' }));
const pushMock = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/dashboard/finanzas',
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/lib/api/onboarding', () => ({ loadProducerProfile: async () => ({ data: { payment: { stripeConnected: true, stripeAccountId: 'acct_1', hasDebt: false } } }) }));
vi.mock('@/lib/api/orders', async (orig) => ({
  ...(await orig<typeof import('@/lib/api/orders')>()),
  fetchSellerPayouts: async () => ({
    data: {
      items: [{ orderId: 'o1', orderNumber: 'ORG-2026-00101', deliveredAt: null, transferScheduledAt: '2026-12-11T09:00:00Z', disputeDeadlineAt: null, netAmount: 1.71 }],
      total: 1, page: 1, limit: 50, payoutRetentionDays: 14, disputeWindowDays: 14, returnWindowDays: 14,
    },
  }),
  fetchSellerDebts: async () => [],
}));
vi.mock('@/app/dashboard/finanzas/PayoutHistorySection', () => ({ PayoutHistorySection: () => <div data-testid="history-view">historial</div> }));

import PaymentsPage from '@/app/dashboard/finanzas/page';

describe('Finanzas › Cobros y pagos', () => {
  beforeEach(() => {
    search.value = '';
    pushMock.mockClear();
  });

  it('vista por defecto: dos cifras, un aviso de una línea y los próximos cobros; sin lista de enlaces', async () => {
    render(<PaymentsPage />);
    expect(await screen.findByText('Pendiente de cobrar')).toBeInTheDocument();
    expect(screen.getByText('Deuda con Origen')).toBeInTheDocument();
    expect(screen.queryByText('Próximo cobro')).toBeNull(); // ya no hay una tercera cifra repetida
    expect(screen.getByTestId('payout-schedule-notice').textContent).toMatch(/Cobras 14 días naturales/);
    expect(screen.getByTestId('upcoming-payouts')).toBeInTheDocument();
    expect(screen.queryByTestId('payments-links')).toBeNull();
    expect(screen.queryByTestId('history-view')).toBeNull();
  });

  it('el historial es una pestaña visible arriba, no un enlace escondido al final', async () => {
    render(<PaymentsPage />);
    await screen.findByText('Pendiente de cobrar');
    expect(screen.getByRole('button', { name: 'Historial' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Próximos cobros' })).toBeInTheDocument();
  });

  it('con ?vista=historial muestra el historial en esta misma pantalla', async () => {
    search.value = 'vista=historial';
    render(<PaymentsPage />);
    await waitFor(() => expect(screen.getByTestId('history-view')).toBeInTheDocument());
    expect(screen.queryByTestId('upcoming-payouts')).toBeNull();
  });

  it('enlaza a la cuenta de cobro (Stripe), que vive en Cuenta', async () => {
    render(<PaymentsPage />);
    await screen.findByText('Pendiente de cobrar');
    expect(screen.getByRole('link', { name: /Cuenta de cobro/ })).toHaveAttribute('href', '/dashboard/account/cobro');
  });
});
