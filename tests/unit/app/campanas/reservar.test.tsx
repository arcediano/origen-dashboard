import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({
  placements: vi.fn(),
  territories: vi.fn(),
  quote: vi.fn(),
  availability: vi.fn(),
  products: vi.fn(),
  categories: vi.fn(),
  profile: vi.fn(),
  upload: vi.fn(),
  aiGenerate: vi.fn(),
}));

vi.mock('next/link', () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
vi.mock('@/lib/api/ad-reservations', () => ({
  fetchAdPlacements: api.placements,
  fetchMyTerritories: api.territories,
  quoteReservation: api.quote,
  fetchAdAvailability: api.availability,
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
  generateAdBanner: api.aiGenerate,
  getAiCreditCards: vi.fn().mockResolvedValue({ defaultId: null, methods: [] }),
  getAiAssistQuota: vi.fn().mockResolvedValue({ enabled: true, used: 1, total: 5 }),
}));
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({ AddCreditsModal: () => null }));
vi.mock('@/app/dashboard/account/publicidad/reservar/components/ReservationPayment', () => ({
  ReservationPayment: ({ totalCents }: { totalCents: number }) => <div data-testid="payment-step">{totalCents}</div>,
}));

import ReservarPuntoPage from '@/app/dashboard/account/publicidad/reservar/page';
import { addDays, firstBookableDay } from '@/lib/ad-reservation-flow';

const FIRST = firstBookableDay();
/** 30 días desde mañana; el cuarto está completo. */
const availabilityData = (fullAt = 3) => ({
  placement: 'catalog-hero-banner',
  capacity: 1,
  dailyRate: 15,
  firstBookableDay: FIRST,
  days: Array.from({ length: 30 }, (_, i) => ({ date: addDays(FIRST, i), taken: i === fullAt ? 1 : 0, free: i === fullAt ? 0 : 1 })),
});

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
    api.products.mockResolvedValue({ status: 200, data: { items: [{ slug: 'queso-curado', name: 'Queso curado', categoryId: 'c1', fullDescription: 'Curado en cueva', mainImage: { url: 'https://cdn/q.jpg' }, gallery: [{ url: 'https://cdn/q2.jpg' }] }] } });
    api.categories.mockResolvedValue([{ id: 'c1', name: 'Quesos', slug: 'quesos' }]);
    api.profile.mockResolvedValue({ data: { story: { businessName: 'Quesería Peña', tagline: 'Desde 1920' }, fiscal: null, visual: { logoUrl: null, bannerUrl: 'https://cdn/b.jpg', galleryImages: [{ key: 'k', url: 'https://cdn/g.jpg' }] } } });
    api.territories.mockResolvedValue({ status: 200, data: [{ slug: 'val-daran', name: "Val d'Aran" }] });
    api.quote.mockResolvedValue({ status: 200, data: { placement: 'catalog-hero-banner', days: 3, dailyRate: 15, totalCents: 4050, discountPercent: 10, capacity: 1, fullDays: [], available: true } });
    api.availability.mockResolvedValue({ status: 200, data: availabilityData() });
  });

  /** Pulsa un día navegando de mes como haría un usuario (el calendario abre en el mes del primer día contratable). */
  const pick = async (date: string) => {
    for (let i = 0; i < 8 && !screen.queryByTestId(`day-${date}`); i += 1) {
      await userEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    }
    for (let i = 0; i < 8 && !screen.queryByTestId(`day-${date}`); i += 1) {
      await userEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    }
    await userEvent.click(screen.getByTestId(`day-${date}`));
  };

  const goToDates = async () => {
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('placement-catalog-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(await screen.findByTestId('target-producer'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    return screen.findByTestId('availability-calendar');
  };

  it('ofrece los puntos activos y reservables, también el de zona, y no los apagados', async () => {
    render(<ReservarPuntoPage />);
    expect(await screen.findByTestId('placement-catalog-hero-banner')).toHaveTextContent('15,00');
    expect(screen.getByTestId('placement-territory-hero-banner')).toBeInTheDocument();
    expect(screen.queryByText('Apagado')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });

  it('cada punto muestra un esquema rotulado de su página, con el hueco del banner y dónde cae; solo el precio desde (los días van en el paso 3)', async () => {
    render(<ReservarPuntoPage />);
    const card = await screen.findByTestId('placement-catalog-hero-banner');
    expect(card.querySelector('[data-testid="example-slot"]')).not.toBeNull();
    expect(card.querySelector('[data-testid="example-page"]')).toHaveTextContent('Tienda · todos los productos');
    expect(card).toHaveTextContent('arriba del todo, sobre el listado');
    expect(screen.getByTestId('placement-territory-hero-banner').querySelector('[data-testid="example-page"]')).toHaveTextContent('Página de una zona');
    expect(card.querySelector('img')).toBeNull();
    expect(card).toHaveTextContent(/Desde\s*15,00/);
    expect(card).toHaveTextContent('los días se eligen en el paso 3');
    expect(screen.queryByTestId('price-catalog-hero-banner-3')).not.toBeInTheDocument();
  });

  it('recorre punto → destino → calendario y calcula el presupuesto al elegir un tramo de días', async () => {
    await goToDates();
    expect(api.availability).toHaveBeenCalledWith(expect.objectContaining({ placement: 'catalog-hero-banner', start: FIRST }));
    // Sin días elegidos no se puede seguir ni se ha pedido presupuesto.
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    expect(screen.getByTestId('range-summary')).toHaveTextContent('Todavía no has elegido el día de inicio');
    expect(api.quote).not.toHaveBeenCalled();

    await pick(FIRST); // pack de 3 días por defecto: un solo clic ocupa FIRST..FIRST+2
    expect(await screen.findByTestId('quote')).toHaveTextContent('40,50');
    expect(screen.getByTestId('quote')).toHaveTextContent('-10 %');
    expect(api.quote).toHaveBeenCalledWith(expect.objectContaining({ placement: 'catalog-hero-banner', start: FIRST, end: addDays(FIRST, 2) }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled());
  });

  it('ofrece packs de 1, 3 y 5 días con mejor precio por día y recoloca el inicio al cambiar de pack', async () => {
    await goToDates();
    expect(screen.getByTestId('pack-1')).toHaveTextContent('15,00');
    expect(screen.getByTestId('pack-3')).toHaveTextContent('40,50');
    expect(screen.getByTestId('pack-3')).toHaveTextContent('-10 %');
    expect(screen.getByTestId('pack-5')).toHaveTextContent('60,00');
    expect(screen.getByTestId('pack-5')).toHaveTextContent('-20 %');
    expect(screen.getByTestId('pack-3')).toHaveAttribute('aria-checked', 'true');
    await pick(FIRST);
    await userEvent.click(screen.getByTestId('pack-1'));
    await waitFor(() => expect(api.quote).toHaveBeenLastCalledWith(expect.objectContaining({ start: FIRST, end: FIRST })));
    // El día FIRST+3 está completo: un pack de 5 desde FIRST ya no cabe y se vacía la selección con aviso.
    await userEvent.click(screen.getByTestId('pack-5'));
    expect(await screen.findByText(/hay días ocupados/)).toBeInTheDocument();
    expect(screen.getByTestId('range-summary')).toHaveTextContent('Todavía no has elegido');
  });

  it('los días completos no se pueden pulsar y un tramo no cruza días ocupados', async () => {
    await goToDates();
    for (let i = 0; i < 8 && !screen.queryByTestId(`day-${addDays(FIRST, 3)}`); i += 1) await userEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    const full = screen.getByTestId(`day-${addDays(FIRST, 3)}`);
    expect(full).toBeDisabled();
    expect(full).toHaveAttribute('data-state', 'full');
    await userEvent.click(screen.getByTestId('pack-5'));
    await pick(FIRST);
    expect(await screen.findByText(/hay días ocupados/)).toBeInTheDocument();
    expect(api.quote).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });

  it('si el servidor dice que el tramo ya no está libre, avisa y no deja continuar', async () => {
    api.quote.mockResolvedValue({ status: 200, data: { placement: 'catalog-hero-banner', days: 3, dailyRate: 15, totalCents: 4050, discountPercent: 10, capacity: 1, fullDays: [addDays(FIRST, 1)], available: false } });
    await goToDates();
    await pick(FIRST);
    expect(await screen.findByText(/ya están ocupados/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled());
  });

  it('un error al cargar el calendario se muestra y no deja continuar', async () => {
    api.availability.mockResolvedValue({ status: 500, error: 'Calendario no disponible' });
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('placement-catalog-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(await screen.findByTestId('target-producer'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('Calendario no disponible')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });

  it('un punto de zona pide elegir zona (de las que produce) antes de seguir', async () => {
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('placement-territory-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(await screen.findByTestId('target-producer'));
    expect(await screen.findByTestId('territory-select')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    expect(api.territories).toHaveBeenCalled();
  });

  it('sin zonas donde produce, el punto de zona avisa de que no está disponible para él', async () => {
    api.territories.mockResolvedValue({ status: 200, data: [] });
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('placement-territory-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(await screen.findByTestId('target-producer'));
    expect(await screen.findByText(/No produces en ninguna de las zonas/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });

  it('el banner parte de una foto del perfil y se genera con una sola llamada de IA (1 crédito)', async () => {
    api.upload.mockResolvedValue({ url: 'https://cdn/banner-ia.jpg' });
    api.aiGenerate.mockResolvedValue({
      image: new File(['x'], 'banner.jpg', { type: 'image/jpeg' }),
      proposals: [{ headline: 'Queso de cueva', tagline: 'Curado con paciencia', ctaText: 'Probar' }],
      charged: true,
    });
    await goToDates();
    await pick(FIRST);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    const generate = await screen.findByTestId('ai-generate');
    expect(generate).toBeDisabled(); // sin foto de partida no se puede generar
    const photos = screen.getAllByTestId('source-image');
    expect(photos.length).toBe(2); // banner y galería del perfil
    await userEvent.click(photos[1]);
    await userEvent.click(generate);

    await waitFor(() => expect(api.aiGenerate).toHaveBeenCalledTimes(1));
    expect(api.aiGenerate).toHaveBeenCalledWith(expect.objectContaining({ source: { url: 'https://cdn/g.jpg' }, targetType: 'PRODUCER', name: 'Quesería Peña', format: 'WIDE' }));
    expect(await screen.findByDisplayValue('Queso de cueva')).toBeInTheDocument();
    expect(await screen.findByText(/Banner y textos listos/)).toBeInTheDocument();
  });
});
