import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const state = vi.hoisted(() => ({ role: 'PRODUCER' as string, quota: vi.fn() }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { role: state.role } }) }));
vi.mock('@/lib/api/ai-assist', () => ({ getAiAssistQuota: () => state.quota() }));
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({
  AddCreditsModal: ({ open }: { open: boolean }) => (open ? <div data-testid="add-credits-modal" /> : null),
}));

import { AiCreditsChip } from '@/app/dashboard/components/header/AiCreditsChip';
import { notifyAiCreditsChanged } from '@/lib/ai-assist/credits-events';

describe('AiCreditsChip', () => {
  beforeEach(() => {
    state.role = 'PRODUCER';
    state.quota.mockReset();
    // Cada test parte sin saldo en caché.
    notifyAiCreditsChanged();
  });

  it('muestra el saldo restante y abre la recarga al pulsarlo', async () => {
    state.quota.mockResolvedValue({ enabled: true, used: 1, total: 5 });
    render(<AiCreditsChip />);
    const chip = await screen.findByTestId('ai-credits-chip');
    expect(chip).toHaveTextContent('4');
    // Se identifica como saldo de IA: «créditos IA» (o «IA» en pantallas estrechas) y no un icono de monedas.
    expect(chip).toHaveTextContent(/créditos IA/);
    expect(chip.className).toMatch(/pradera/); // tono verde suave integrado con la cabecera
    expect(chip).toHaveAccessibleName(/4 créditos del asistente de IA\. Añadir créditos/);
    await userEvent.click(chip);
    expect(screen.getByTestId('add-credits-modal')).toBeInTheDocument();
  });

  it('con un solo crédito usa el singular', async () => {
    state.quota.mockResolvedValue({ enabled: true, used: 4, total: 5 });
    render(<AiCreditsChip />);
    expect(await screen.findByTestId('ai-credits-chip')).toHaveTextContent(/1\s*crédito IA/);
  });

  it('con poco saldo (<3) se destaca como aviso', async () => {
    state.quota.mockResolvedValue({ enabled: true, used: 4, total: 5 });
    render(<AiCreditsChip />);
    expect((await screen.findByTestId('ai-credits-chip')).className).toMatch(/mandarina/);
  });

  it('no se muestra si el asistente está desactivado', async () => {
    state.quota.mockResolvedValue({ enabled: false, used: 0, total: 0 });
    render(<AiCreditsChip />);
    await waitFor(() => expect(state.quota).toHaveBeenCalled());
    expect(screen.queryByTestId('ai-credits-chip')).toBeNull();
  });

  it('no se muestra a quien no es productor y ni siquiera pide el saldo', () => {
    state.role = 'CUSTOMER';
    state.quota.mockResolvedValue({ enabled: true, used: 0, total: 3 });
    render(<AiCreditsChip />);
    expect(screen.queryByTestId('ai-credits-chip')).toBeNull();
    expect(state.quota).not.toHaveBeenCalled();
  });

  it('se actualiza solo cuando alguien gasta o compra créditos', async () => {
    state.quota.mockResolvedValueOnce({ enabled: true, used: 1, total: 5 });
    render(<AiCreditsChip />);
    expect(await screen.findByTestId('ai-credits-chip')).toHaveTextContent('4');

    state.quota.mockResolvedValueOnce({ enabled: true, used: 3, total: 5 });
    act(() => notifyAiCreditsChanged());
    await waitFor(() => expect(screen.getByTestId('ai-credits-chip')).toHaveTextContent('2'));
  });
});
