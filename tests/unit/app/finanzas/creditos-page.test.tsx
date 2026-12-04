import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ getCreditsWallet: vi.fn(), getRewardsProgress: vi.fn() }));
vi.mock('@/lib/api/ai-assist', () => api);
vi.mock('@arcediano/ux-library', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  PageError: ({ title, onRetry }: { title?: string; onRetry?: () => void }) => <button onClick={onRetry}>{title}</button>,
}));
vi.mock('@/hooks/useAiCredits', () => ({ notifyAiCreditsChanged: vi.fn() }));
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({
  AddCreditsModal: ({ open }: { open: boolean }) => (open ? <div data-testid="add-credits-modal" /> : null),
}));

import CreditosPage from '@/app/dashboard/finanzas/creditos/page';
import { RewardsPath } from '@/app/dashboard/finanzas/creditos/RewardsPath';
import { CreditMovements } from '@/app/dashboard/finanzas/creditos/CreditMovements';
import type { RewardsProgress } from '@/lib/ai-assist/ai-credits';

const progress: RewardsProgress = {
  enabled: true,
  netSalesCents: 31200,
  granted: [],
  next: { code: 'SALES_50000', thresholdCents: 50000, credits: 5, remainingCents: 18800 },
  firstSale: { credits: 2, reached: true },
  milestones: [
    { code: 'SALES_25000', thresholdCents: 25000, credits: 3, reached: true },
    { code: 'SALES_50000', thresholdCents: 50000, credits: 5, reached: false },
    { code: 'SALES_100000', thresholdCents: 100000, credits: 10, reached: false },
  ],
  recurring: { afterCents: 1000000, everyCents: 100000, credits: 5 },
  settleDays: 14,
};

describe('Página Créditos y Rewards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getCreditsWallet.mockResolvedValue({
      balance: 7,
      source: 'ledger',
      entries: [{ id: 'e1', type: 'REWARD', amount: 3, createdAt: '2026-12-02T10:00:00Z' }],
    });
    api.getRewardsProgress.mockResolvedValue(progress);
  });

  it('muestra el saldo, el dónut con el porcentaje, el camino de premios, cómo funciona y los movimientos', async () => {
    render(<CreditosPage />);
    expect(await screen.findByTestId('rewards-donut')).toBeInTheDocument();
    expect(screen.getByTestId('credits-balance')).toHaveTextContent('7');
    expect(screen.getByRole('img', { name: /62 % del camino/ })).toBeInTheDocument();
    expect(screen.getByTestId('rewards-path')).toBeInTheDocument();
    expect(screen.getByTestId('credits-how')).toHaveTextContent('14 días');
    expect(screen.getByTestId('credits-movements')).toHaveTextContent('Premio de Origen Rewards');
  });

  it('con Rewards apagado no enseña dónut ni camino, pero sí saldo, explicación y movimientos', async () => {
    api.getRewardsProgress.mockResolvedValue({ ...progress, enabled: false });
    render(<CreditosPage />);
    await waitFor(() => expect(screen.getByTestId('credits-balance')).toHaveTextContent('7'));
    expect(screen.queryByTestId('rewards-donut')).not.toBeInTheDocument();
    expect(screen.queryByTestId('rewards-path')).not.toBeInTheDocument();
    expect(screen.getByTestId('credits-how')).toBeInTheDocument();
  });

  it('si el backend aún no manda los hitos, se oculta solo el camino y el dónut sigue', async () => {
    api.getRewardsProgress.mockResolvedValue({ ...progress, firstSale: undefined, milestones: undefined });
    render(<CreditosPage />);
    expect(await screen.findByTestId('rewards-donut')).toBeInTheDocument();
    expect(screen.queryByTestId('rewards-path')).not.toBeInTheDocument();
  });

  it('si no se puede cargar el saldo, muestra el error con opción de reintentar', async () => {
    api.getCreditsWallet.mockResolvedValue(null);
    render(<CreditosPage />);
    const retry = await screen.findByRole('button', { name: /No hemos podido cargar tus créditos/ });
    expect(screen.queryByTestId('credits-balance')).not.toBeInTheDocument();
    // «Reintentar» vuelve a pedir los datos.
    api.getCreditsWallet.mockResolvedValue({ balance: 3, source: 'ledger', entries: [] });
    await userEvent.click(retry);
    expect(await screen.findByTestId('credits-balance')).toHaveTextContent('3');
  });

  it('«Comprar créditos» abre el modal de compra', async () => {
    render(<CreditosPage />);
    await screen.findByTestId('rewards-donut');
    await userEvent.click(screen.getByRole('button', { name: 'Comprar créditos' }));
    expect(screen.getByTestId('add-credits-modal')).toBeInTheDocument();
  });
});

describe('RewardsPath', () => {
  it('cada hito dice con texto si está conseguido, es el siguiente o falta (no solo con color)', () => {
    render(<RewardsPath progress={progress} />);
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveAccessibleName(/1.ª venta: 2 créditos, conseguido/);
    expect(items[2]).toHaveAccessibleName(/500\s€: 5 créditos, el siguiente/);
    expect(items[3]).toHaveAccessibleName(/1.000\s€: 10 créditos, por conseguir/);
    expect(screen.getByText(/Después: \+5 créditos por cada 1.000\s€ más de ventas/)).toBeInTheDocument();
  });
});

describe('CreditMovements', () => {
  it('sin movimientos explica cuándo aparecerán', () => {
    render(<CreditMovements entries={[]} />);
    expect(screen.getByText(/Aún no hay movimientos/)).toBeInTheDocument();
  });

  it('suma en verde con «+», resta con «−» y solo enseña los 10 más recientes', () => {
    const entries = Array.from({ length: 12 }, (_, i) => ({ id: `e${i}`, type: i === 0 ? 'AI_USAGE' : 'PURCHASE', amount: i === 0 ? -1 : 10, createdAt: '2026-12-01T10:00:00Z' }));
    render(<CreditMovements entries={entries} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    expect(screen.getByText('−1')).toBeInTheDocument();
    expect(screen.getAllByText('+10').length).toBeGreaterThan(0);
  });
});
