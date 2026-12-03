import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ getCreditsWallet: vi.fn() }));
const res = vi.hoisted(() => ({ createReservation: vi.fn(), confirmReservation: vi.fn() }));
vi.mock('@/lib/api/ai-assist', () => api);
vi.mock('@/lib/api/ad-reservations', () => res);
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({
  AddCreditsModal: ({ open }: { open: boolean }) => (open ? <div>modal-creditos</div> : null),
}));

import { CreditsReservationPayment } from '@/app/dashboard/account/publicidad/reservar/components/CreditsReservationPayment';

const input: any = { placement: 'homepage-promo-banner', start: '2026-12-10', end: '2026-12-12', targetType: 'PRODUCER' };

describe('CreditsReservationPayment', () => {
  beforeEach(() => { api.getCreditsWallet.mockReset(); res.createReservation.mockReset(); res.confirmReservation.mockReset(); });

  it('con saldo suficiente reserva y confirma sin tarjeta', async () => {
    api.getCreditsWallet.mockResolvedValue({ balance: 20, source: 'ledger' });
    res.createReservation.mockResolvedValue({ data: { campaignId: 'c1', status: 'succeeded' } });
    res.confirmReservation.mockResolvedValue({ data: { id: 'c1' } });
    const onPaid = vi.fn();
    render(<CreditsReservationPayment input={input} totalCredits={12} onPaid={onPaid} onBack={() => {}} />);
    await screen.findByText(/20 créditos/);
    fireEvent.click(screen.getByRole('button', { name: /Reservar por 12 créditos/ }));
    await waitFor(() => expect(onPaid).toHaveBeenCalledWith({ id: 'c1' }));
    expect(res.createReservation).toHaveBeenCalledWith(input);
  });

  it('sin saldo suficiente avisa de lo que falta, bloquea y ofrece comprar', async () => {
    api.getCreditsWallet.mockResolvedValue({ balance: 5, source: 'ledger' });
    render(<CreditsReservationPayment input={input} totalCredits={12} onPaid={() => {}} onBack={() => {}} />);
    expect(await screen.findByText(/faltan 7 créditos/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reservar por 12 créditos/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Añadir créditos/ }));
    expect(screen.getByText('modal-creditos')).toBeInTheDocument();
  });

  it('muestra el error del servidor si la reserva falla', async () => {
    api.getCreditsWallet.mockResolvedValue({ balance: 20, source: 'ledger' });
    res.createReservation.mockResolvedValue({ error: 'Estos días ya no están libres' });
    render(<CreditsReservationPayment input={input} totalCredits={12} onPaid={() => {}} onBack={() => {}} />);
    await screen.findByText(/20 créditos/);
    fireEvent.click(screen.getByRole('button', { name: /Reservar por/ }));
    expect(await screen.findByText(/ya no están libres/)).toBeInTheDocument();
  });
});
