import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const api = vi.hoisted(() => ({ getRewardsProgress: vi.fn() }));
vi.mock('@/lib/api/ai-assist', () => api);

import { RewardsProgressCard } from '@/app/dashboard/products/components/ai-onboarding/RewardsProgressCard';

const base = {
  enabled: true,
  netSalesCents: 12_000,
  granted: [{ code: 'FIRST_SALE', credits: 2, grantedAt: '2026-12-03T10:00:00Z' }],
  next: { code: 'SALES_25000', thresholdCents: 25_000, credits: 3, remainingCents: 13_000 },
};

describe('RewardsProgressCard', () => {
  beforeEach(() => api.getRewardsProgress.mockReset());

  it('no muestra nada si Rewards está apagado o no carga', async () => {
    api.getRewardsProgress.mockResolvedValue({ ...base, enabled: false });
    const { container } = render(<RewardsProgressCard />);
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });

  it('muestra ventas, lo que falta y lo ganado', async () => {
    api.getRewardsProgress.mockResolvedValue(base);
    render(<RewardsProgressCard />);
    expect(await screen.findByTestId('rewards-card')).toBeInTheDocument();
    expect(screen.getByText(/120\s?€/)).toBeInTheDocument();
    expect(screen.getByText(/130\s?€/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '48');
    expect(screen.getByText(/Ya has ganado 2 créditos/)).toBeInTheDocument();
  });
});
