import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const search = vi.hoisted(() => ({ value: '' }));
const pushMock = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/dashboard/finances',
  useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
const profile = vi.hoisted(() => ({ payment: { stripeConnected: true, stripeAccountId: 'acct_1', hasDebt: false } as Record<string, unknown> }));
const readinessState = vi.hoisted(() => ({ requirementsDue: [] as string[] }));
vi.mock('@/lib/api/onboarding', () => ({ loadProducerProfile: async () => ({ data: { payment: profile.payment } }) }));
vi.mock('@/contexts/ReadinessContext', () => ({
  useReadiness: () => ({ readiness: { payment: { status: 'ACTION_REQUIRED', requirementsDue: readinessState.requirementsDue, deadline: null } }, isLoading: false, refetch: vi.fn() }),
}));
vi.mock('@/lib/api/orders', async (orig) => ({
  ...(await orig<typeof import('@/lib/api/orders')>()),
  fetchSellerPayouts: async () => ({
    data: {
      items: [{ orderId: 'o1', orderNumber: 'ORG-2026-00101', deliveredAt: null, transferScheduledAt: '2026-12-11T09:00:00Z', disputeDeadlineAt: null, netAmount: 1.71 }],
      total: 1, page: 1, limit: 50, payoutRetentionDays: 14, disputeWindowDays: 14, returnWindowDays: 14,
    },
  }),
  fetchSellerDebts: async () => [],
  fetchSellerOrderStats: async () => ({ data: { totalRevenue: 1250, delivered: 12 }, status: 200 }),
  fetchSellerPayoutHistory: async () => ({
    data: {
      items: [
        { orderId: 'o0', orderNumber: 'ORG-2026-00090', createdAt: '2026-11-01T09:00:00Z', netAmount: 100, status: 'executed', transferScheduledAt: null, transferExecutedAt: '2026-11-20T09:00:00Z', transferReversedAt: null, refundedAt: null, refundedAmount: null },
        { orderId: 'o1', orderNumber: 'ORG-2026-00101', createdAt: '2026-11-25T09:00:00Z', netAmount: 1.71, status: 'scheduled', transferScheduledAt: '2026-12-11T09:00:00Z', transferExecutedAt: null, transferReversedAt: null, refundedAt: null, refundedAmount: null },
      ],
      total: 2, page: 1, limit: 50,
    },
    status: 200,
  }),
}));
vi.mock('@/app/dashboard/finances/PayoutHistorySection', () => ({ PayoutHistorySection: () => <div data-testid="history-view">historial</div> }));

import PaymentsPage from '@/app/dashboard/finances/page';

describe('Finanzas › Cobros y pagos', () => {
  beforeEach(() => {
    search.value = '';
    pushMock.mockClear();
    profile.payment = { stripeConnected: true, stripeAccountId: 'acct_1', hasDebt: false };
    readinessState.requirementsDue = [];
  });

  it('vista por defecto: resumen con la cifra principal, accesos, un aviso de una línea y los próximos cobros', async () => {
    render(<PaymentsPage />);
    expect(await screen.findByText('Pendiente de cobrar')).toBeInTheDocument();
    expect(screen.getByTestId('finance-summary')).toBeInTheDocument();
    expect(screen.getByText('Deuda con Origen')).toBeInTheDocument();
    expect(screen.queryByText('Próximo cobro')).toBeNull(); // ya no hay una tercera cifra repetida
    expect(screen.getByTestId('payout-schedule-notice').textContent).toMatch(/Cobras 14 días naturales/);
    expect(screen.getByTestId('upcoming-payouts')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Facturación/ })).toHaveAttribute('href', '/dashboard/finances/billing');
    expect(screen.queryByRole('link', { name: /Facturas de venta/ })).toBeNull();
    expect(screen.queryByTestId('payments-links')).toBeNull();
    expect(screen.queryByTestId('history-view')).toBeNull();
  });

  it('primer nivel: ventas totales, ya cobrado y pendiente de cobrar, con los datos reales', async () => {
    render(<PaymentsPage />);
    await screen.findByText('Pendiente de cobrar');
    await waitFor(() => expect(screen.getByTestId('kpi-sales').textContent).toMatch(/1\.?250,00/));
    expect(screen.getByTestId('kpi-sales').textContent).toMatch(/12 pedidos entregados/);
    expect(screen.getByTestId('kpi-collected').textContent).toMatch(/100,00/);
    expect(screen.getByTestId('kpi-pending').textContent).toMatch(/1,71/);
  });

  it('segundo y tercer nivel: evolución de cobros y reparto del dinero por estado', async () => {
    render(<PaymentsPage />);
    await screen.findByText('Pendiente de cobrar');
    expect(screen.getByTestId('earnings-trend')).toBeInTheDocument();
    const breakdown = await screen.findByTestId('money-breakdown');
    await waitFor(() => expect(breakdown.textContent).toMatch(/Cobrado.*100,00/));
    expect(breakdown.textContent).toMatch(/Programado.*1,71/);
  });

  it('si falla el historial, las cifras de ventas y los próximos cobros siguen visibles', async () => {
    const orders = await import('@/lib/api/orders');
    vi.spyOn(orders, 'fetchSellerPayoutHistory').mockResolvedValueOnce({ error: 'fallo', status: 500 });
    render(<PaymentsPage />);
    await screen.findByText('Pendiente de cobrar');
    expect(screen.getByTestId('upcoming-payouts')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('kpi-collected').textContent).toMatch(/—/));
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
    expect(screen.getByRole('link', { name: /Cuenta de cobro/ })).toHaveAttribute('href', '/dashboard/settings/payout-account');
  });

  it('incluye un glosario plegable con los términos de dinero', async () => {
    render(<PaymentsPage />);
    await screen.findByText('Pendiente de cobrar');
    expect(screen.getByTestId('payout-glossary')).toBeInTheDocument();
  });

  it('alta de Stripe a medias: dice exactamente qué falta, en lenguaje llano', async () => {
    profile.payment = { stripeConnected: false, stripeAccountId: 'acct_1' };
    readinessState.requirementsDue = ['external_account', 'individual.verification.document'];
    render(<PaymentsPage />);
    const box = await screen.findByTestId('stripe-missing-requirements');
    expect(box.textContent).toMatch(/cuenta bancaria \(IBAN\)/);
    expect(box.textContent).toMatch(/documento de identidad/);
  });

  it('alta enviada y a la espera de Stripe: tranquiliza, no pide nada', async () => {
    profile.payment = { stripeConnected: false, stripeAccountId: 'acct_1' };
    render(<PaymentsPage />);
    expect((await screen.findByTestId('stripe-verifying')).textContent).toMatch(/Stripe los está verificando/);
    expect(screen.queryByTestId('stripe-missing-requirements')).toBeNull();
  });
});
