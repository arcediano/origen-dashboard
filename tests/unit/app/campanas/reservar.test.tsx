import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  placements: vi.fn(),
  quote: vi.fn(),
  products: vi.fn(),
  categories: vi.fn(),
  profile: vi.fn(),
  upload: vi.fn(),
  aiImage: vi.fn(),
  aiCopy: vi.fn(),
}));

vi.mock('next/link', () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock('@/lib/api/ad-reservations', () => ({
  fetchAdPlacements: api.placements,
  quoteReservation: api.quote,
  createReservation: vi.fn(),
  confirmReservation: vi.fn(),
}));
vi.mock('@/lib/api/products', () => ({ fetchProducts: api.products }));
vi.mock('@/lib/api/categories', () => ({ fetchCategories: api.categories }));
vi.mock('@/lib/api/producers', () => ({ getProducerProfile: api.profile }));
vi.mock('@/lib/api/media', () => ({ uploadFile: api.upload }));
vi.mock('@/lib/api/ai-assist', () => ({
  AiAssistError: class extends Error {
    constructor(m: string, public code: string | null) {
      super(m);
    }
  },
  buildAdBannerWithAi: api.aiImage,
  proposeAdBannerCopy: api.aiCopy,
  getAiCreditCards: vi.fn().mockResolvedValue({ defaultId: null, methods: [] }),
  getAiAssistQuota: vi.fn().mockResolvedValue({ enabled: true, used: 1, total: 5 }),
}));
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({ AddCreditsModal: () => null }));
vi.mock('@/app/dashboard/campanas/reservar/components/ReservationPayment', () => ({
  ReservationPayment: ({ totalCents }: { totalCents: number }) => <div data-testid="payment-step">{totalCents}</div>,
}));

import ReservarPuntoPage from '@/app/dashboard/campanas/reservar/page';

const placement = (over: Record<string, unknown> = {}) => ({
  key: 'catalog-hero-banner',
  label: 'Cabecera del catálogo',
  description: 'Lo primero que ven al entrar en la tienda.',
  format: 'WIDE',
  surface: 'BOTH',
  scope: 'GLOBAL',
  allowsProduct: true,
  allowsProducer: true,
  capacity: 1,
  dailyRate: 15,
  isActive: true,
  sortOrder: 1,
  ...over,
});

describe('Reservar un punto de publicidad', () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.placements.mockResolvedValue({
      status: 200,
      data: [placement(), placement({ key: 'territory-hero-banner', label: 'Cabecera de zona', scope: 'TERRITORY', sortOrder: 2 }), placement({ key: 'off', label: 'Apagado', isActive: false })],
    });
    api.products.mockResolvedValue({ status: 200, data: { items: [{ slug: 'queso-curado', name: 'Queso curado', categoryId: 'c1', fullDescription: 'Curado en cueva', mainImage: { url: 'https://cdn/q.jpg' } }] } });
    api.categories.mockResolvedValue([{ id: 'c1', name: 'Quesos', slug: 'quesos' }]);
    api.profile.mockResolvedValue({ data: { story: { businessName: 'Quesería Peña', tagline: 'Desde 1920' }, fiscal: null } });
    api.quote.mockResolvedValue({ status: 200, data: { placement: 'catalog-hero-banner', days: 7, dailyRate: 15, totalCents: 10500, capacity: 1, fullDays: [], available: true } });
  });

  it('solo ofrece los puntos activos y reservables (sin los de zona ni los apagados)', async () => {
    render(<ReservarPuntoPage />);
    expect(await screen.findByTestId('placement-catalog-hero-banner')).toHaveTextContent('15,00');
    expect(screen.queryByTestId('placement-territory-hero-banner')).not.toBeInTheDocument();
    expect(screen.queryByText('Apagado')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });

  it('recorre punto → destino → fechas con el presupuesto calculado por el servidor', async () => {
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('placement-catalog-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    // Admite producto y perfil: hay que elegir uno antes de seguir.
    expect(await screen.findByTestId('target-producer')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    await userEvent.click(screen.getByTestId('target-producer'));
    expect(await screen.findByText('Quesería Peña')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByTestId('quote')).toHaveTextContent('105,00');
    expect(api.quote).toHaveBeenCalledWith(expect.objectContaining({ placement: 'catalog-hero-banner' }));
  });

  it('con días ocupados avisa y no deja continuar', async () => {
    api.quote.mockResolvedValue({ status: 200, data: { placement: 'catalog-hero-banner', days: 3, dailyRate: 15, totalCents: 4500, capacity: 1, fullDays: ['2099-01-02'], available: false } });
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('placement-catalog-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(await screen.findByTestId('target-producer'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText(/ya están ocupados/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled());
  });
});
