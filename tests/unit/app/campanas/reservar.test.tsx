import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';

const api = vi.hoisted(() => ({
  placements: vi.fn(),
  territories: vi.fn(),
  quote: vi.fn(),
  availability: vi.fn(),
  products: vi.fn(),
  categories: vi.fn(),
  profile: vi.fn(),
  review: vi.fn(),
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
vi.mock('@/lib/api/ai-assist', () => ({
  AiAssistError: class extends Error {
    constructor(m: string, public code: string | null) {
      super(m);
    }
  },
  reviewAdBannerText: api.review,
}));
vi.mock('@/app/dashboard/account/publicidad/reservar/components/ReservationPayment', () => ({
  ReservationPayment: ({ totalCents }: { totalCents: number }) => <div data-testid="payment-step">{totalCents}</div>,
}));

const { MockTrigger } = vi.hoisted(() => ({ MockTrigger: (_: { 'data-testid'?: string; className?: string; children?: unknown }) => null }));
// El Select de Radix no se maneja bien en jsdom: aquí es un <select> nativo con las mismas props.
vi.mock('@arcediano/ux-library', async (orig) => {
  const actual = await orig<Record<string, unknown>>();
  return {
    ...actual,
    Select: ({ value, onValueChange, children }: { value?: string; onValueChange?: (v: string) => void; children: React.ReactNode }) => {
      const trigger = React.Children.toArray(children).find((c) => React.isValidElement(c) && c.type === MockTrigger) as React.ReactElement<{ 'data-testid'?: string }> | undefined;
      return (
        <select role="combobox" data-testid={trigger?.props['data-testid']} value={value ?? ''} onChange={(e) => onValueChange?.(e.target.value)}>
          <option value="" />
          {children}
        </select>
      );
    },
    SelectTrigger: MockTrigger,
    SelectValue: () => null,
    SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => <option value={value}>{children}</option>,
  };
});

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
    api.profile.mockResolvedValue({ data: { story: { businessName: 'Quesería Peña', tagline: 'Desde 1920' }, location: { city: 'Albarracín' }, fiscal: null, visual: { logoUrl: 'https://cdn/logo.png', bannerUrl: 'https://cdn/b.jpg', galleryImages: [{ key: 'k', url: 'https://cdn/g.jpg' }] } } });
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
    await userEvent.click(await screen.findByTestId('objective-store'));
    await userEvent.click(await screen.findByTestId('placement-catalog-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    return screen.findByTestId('availability-calendar');
  };

  it('un producto de una subcategoría se anuncia sobre su categoría principal, y se avisa de que se ve en todas sus subcategorías', async () => {
    api.placements.mockResolvedValue({ status: 200, data: [placement({ key: 'category-hero-banner', label: 'Cabecera de categoría', scope: 'CATEGORY' })] });
    api.categories.mockResolvedValue([
      { id: 'c0', name: 'Panadería y Pastelería', slug: 'panaderia-pasteleria' },
      { id: 'c1', name: 'Pan artesano', slug: 'pan-artesano', parentId: 'c0' },
    ]);
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('objective-product'));
    await userEvent.click(await screen.findByTestId('placement-category-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.selectOptions(await screen.findByRole('combobox'), 'queso-curado');
    expect(await screen.findByTestId('ad-category-scope')).toHaveTextContent('Panadería y Pastelería');
    expect(screen.getByTestId('ad-category-scope')).toHaveTextContent('todas sus subcategorías');
  });

  it('con pago en créditos: textos y packs en créditos, sin euros ni descuentos', async () => {
    api.placements.mockResolvedValue({
      status: 200,
      data: [placement({ payWithCredits: true, dailyPriceCredits: 4 })],
    });
    api.quote.mockResolvedValue({ status: 200, data: { placement: 'catalog-hero-banner', days: 3, payWithCredits: true, dailyPriceCredits: 4, totalCredits: 12, dailyRate: 15, totalCents: 0, discountPercent: 10, capacity: 1, fullDays: [], available: true } });
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('objective-store'));
    const card = await screen.findByTestId('placement-catalog-hero-banner');
    expect(card).toHaveTextContent('4 créditos');
    expect(card).not.toHaveTextContent('15,00');
    expect(screen.getByText(/resérvalo con tus créditos/)).toBeInTheDocument();
    expect(screen.queryByText(/paga con tarjeta en 5 pasos/)).not.toBeInTheDocument();
    expect(screen.getByTestId('reservation-guarantees')).toHaveTextContent('te devolvemos los créditos');
    await userEvent.click(card);
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await screen.findByTestId('availability-calendar');
    expect(screen.getByTestId('pack-3')).toHaveTextContent('12 créditos');
    expect(screen.getByTestId('pack-3')).not.toHaveTextContent('%');
  });

  it('empieza por el objetivo: sin elegirlo no se ofrece ningún punto y se explica el modelo de cobro al elegirlo', async () => {
    render(<ReservarPuntoPage />);
    expect(await screen.findByTestId('objective-hint')).toBeInTheDocument();
    expect(screen.queryByTestId('placement-catalog-hero-banner')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    await userEvent.click(screen.getByTestId('objective-store'));
    expect(screen.getByTestId('billing-terms')).toHaveTextContent('no garantizamos un número de impresiones');
    expect(screen.getByTestId('placement-catalog-hero-banner')).toHaveTextContent('Pago por días');
    expect(screen.queryByTestId('cpc-notice')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId('objective-product'));
    expect(screen.getByTestId('cpc-notice')).toHaveTextContent('Aún no está disponible para contratar');
  });

  it('cada objetivo solo ofrece los puntos que admiten ese destino', async () => {
    api.placements.mockResolvedValue({
      status: 200,
      data: [placement({ allowsProducer: false }), placement({ key: 'territory-hero-banner', label: 'Cabecera de zona', allowsProduct: false, sortOrder: 2 })],
    });
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('objective-product'));
    expect(screen.getByTestId('placement-catalog-hero-banner')).toBeInTheDocument();
    expect(screen.queryByTestId('placement-territory-hero-banner')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId('objective-store'));
    expect(screen.queryByTestId('placement-catalog-hero-banner')).not.toBeInTheDocument();
    expect(screen.getByTestId('placement-territory-hero-banner')).toBeInTheDocument();
  });

  it('ofrece los puntos activos y reservables, también el de zona, y no los apagados', async () => {
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('objective-store'));
    expect(await screen.findByTestId('placement-catalog-hero-banner')).toHaveTextContent('15,00');
    expect(screen.getByTestId('placement-territory-hero-banner')).toBeInTheDocument();
    expect(screen.queryByText('Apagado')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });

  it('cada punto muestra un esquema rotulado de su página, con el hueco del banner y dónde cae; solo el precio desde (los días van en el paso 3)', async () => {
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('objective-store'));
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
    await userEvent.click(await screen.findByTestId('objective-store'));
    await userEvent.click(await screen.findByTestId('placement-catalog-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('Calendario no disponible')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });

  it('un punto de zona pide elegir zona (de las que produce) antes de seguir', async () => {
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('objective-store'));
    await userEvent.click(await screen.findByTestId('placement-territory-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByTestId('territory-select')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    expect(api.territories).toHaveBeenCalled();
  });

  it('sin zonas donde produce, el punto de zona avisa de que no está disponible para él', async () => {
    api.territories.mockResolvedValue({ status: 200, data: [] });
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('objective-store'));
    await userEvent.click(await screen.findByTestId('placement-territory-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText(/No produces en ninguna de las zonas/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });

  /** Llega al paso del banner (perfil, punto del catálogo, un día elegido). */
  const goToBanner = async () => {
    await goToDates();
    await pick(FIRST);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    return screen.findByTestId('banner-headline');
  };

  const fillTexts = async (headline: string, tagline = 'Curado con paciencia', cta = 'Probar') => {
    for (const [id, value] of [['banner-headline', headline], ['banner-tagline', tagline], ['banner-cta', cta]] as const) {
      await userEvent.clear(screen.getByTestId(id));
      await userEvent.type(screen.getByTestId(id), value);
    }
  };

  it('el banner usa la foto entera elegida con el estilo único de Origen; los textos los escribe el productor, sin IA ni subir fotos', async () => {
    await goToBanner();
    // Ni asistente de IA ni créditos ni subida de fotos: la foto sale del catálogo/perfil y los textos se escriben a mano.
    expect(screen.queryByTestId('ai-generate')).not.toBeInTheDocument();
    expect(screen.queryByTestId('attempts-info')).not.toBeInTheDocument();
    expect(screen.queryByTestId('banner-file')).not.toBeInTheDocument();
    expect(screen.queryByText(/crédito/i)).not.toBeInTheDocument();
    // Punto de partida: nombre del negocio y su lema (se pueden cambiar).
    expect(screen.getByTestId('banner-headline')).toHaveValue('Quesería Peña');
    expect(screen.getByTestId('banner-tagline')).toHaveValue('Desde 1920');
    const photos = screen.getAllByTestId('source-image');
    expect(photos.length).toBe(2); // banner y galería del perfil
    await userEvent.click(photos[1]);
    expect(screen.getByTestId('ad-banner-preview')).toHaveAttribute('data-layout', 'SPLIT');
    expect(screen.getByTestId('ad-banner-preview').querySelector('img')).toHaveAttribute('src', 'https://cdn/g.jpg');
    expect(screen.queryByTestId('themes')).not.toBeInTheDocument(); // un solo estilo para todos los anuncios
  });

  it('al promocionar un producto la foto es SIEMPRE la suya: no se elige ni se sube otra, y el titular parte del nombre del producto', async () => {
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('objective-product'));
    await userEvent.click(await screen.findByTestId('placement-catalog-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.selectOptions(await screen.findByRole('combobox'), 'queso-curado');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await screen.findByTestId('availability-calendar');
    await pick(FIRST);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByTestId('banner-headline')).toHaveValue('Queso curado');
    expect(screen.getByTestId('product-photo').querySelector('img')).toHaveAttribute('src', 'https://cdn/q.jpg');
    expect(screen.queryAllByTestId('source-image')).toHaveLength(0);
    expect(screen.queryByTestId('banner-file')).not.toBeInTheDocument();
    expect(screen.getByTestId('ad-banner-preview').querySelector('img')).toHaveAttribute('src', 'https://cdn/q.jpg');
    expect(screen.getByTestId('banner-cta')).toHaveValue('Descubrir');
    expect(screen.getByRole('button', { name: 'Continuar al pago' })).toBeEnabled();
  });

  it('un producto sin foto avisa y no deja continuar', async () => {
    api.products.mockResolvedValue({ status: 200, data: { items: [{ slug: 'sin-foto', name: 'Sin foto', categoryId: 'c1', gallery: [] }] } });
    render(<ReservarPuntoPage />);
    await userEvent.click(await screen.findByTestId('objective-product'));
    await userEvent.click(await screen.findByTestId('placement-catalog-hero-banner'));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.selectOptions(await screen.findByRole('combobox'), 'sin-foto');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await screen.findByTestId('availability-calendar');
    await pick(FIRST);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByTestId('product-no-photo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar al pago' })).toBeDisabled();
  });

  it('el botón del banner ofrece sugerencias de un toque', async () => {
    await goToBanner();
    await userEvent.click(screen.getByRole('button', { name: 'Ver mis productos' }));
    expect(screen.getByTestId('banner-cta')).toHaveValue('Ver mis productos');
  });

  it('el banner de un perfil lleva su logo real, nombre, ciudad y «Verificado»; el logo no es una foto elegible y el botón es «Conocer al productor»', async () => {
    await goToBanner();
    const photos = screen.getAllByTestId('source-image');
    expect(photos.length).toBe(2); // banner y galería: el logo va aparte
    expect(photos.some((p) => p.querySelector('img')?.getAttribute('src') === 'https://cdn/logo.png')).toBe(false);
    const lockup = screen.getAllByTestId('preview-producer-lockup')[0]; // escritorio y móvil pintan el suyo
    expect(lockup).toHaveTextContent('Quesería Peña');
    expect(lockup).toHaveTextContent('Albarracín');
    expect(lockup.querySelector('img')).toHaveAttribute('src', 'https://cdn/logo.png');
    expect(screen.getByTestId('banner-cta')).toHaveValue('Conocer al productor');
    expect(screen.getByTestId('ad-banner-preview')).toHaveTextContent('Verificado');
  });

  const threeProducts = () =>
    api.products.mockResolvedValue({
      status: 200,
      data: {
        items: [
          { slug: 'a', name: 'Queso A', categoryId: 'c1', basePrice: 10, sales: 5, mainImage: { url: 'https://cdn/a.jpg' }, gallery: [] },
          { slug: 'b', name: 'Queso B', categoryId: 'c1', basePrice: 12, sales: 50, mainImage: { url: 'https://cdn/b.jpg' }, gallery: [] },
          { slug: 'c', name: 'Queso C', categoryId: 'c1', basePrice: 9, sales: 20, mainImage: { url: 'https://cdn/c.jpg' }, gallery: [] },
          { slug: 'd', name: 'Queso D', categoryId: 'c1', basePrice: 8, sales: 1, mainImage: { url: 'https://cdn/d.jpg' }, gallery: [] },
          { slug: 'e', name: 'Sin foto', categoryId: 'c1', basePrice: 8, sales: 999, gallery: [] },
        ],
      },
    });

  it('perfil con productos: collage de sus 3 más vendidos con foto por defecto (se puede cambiar a una foto)', async () => {
    threeProducts();
    await goToBanner();
    expect(screen.getByTestId('showcase-collage')).toHaveAttribute('aria-checked', 'true');
    const imgs = [...screen.getByTestId('showcase-products').querySelectorAll('img')].map((i) => i.getAttribute('src'));
    expect(imgs).toEqual(['https://cdn/b.jpg', 'https://cdn/c.jpg', 'https://cdn/a.jpg']); // por ventas, sin el que no tiene foto
    expect(screen.getAllByTestId('preview-collage').length).toBeGreaterThan(0);
    expect(screen.queryAllByTestId('source-image')).toHaveLength(0); // con collage no se elige foto
    await userEvent.click(screen.getByTestId('showcase-photo'));
    expect(screen.getByTestId('showcase-photo')).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByTestId('preview-collage')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('source-image').length).toBe(2);
  });

  it('con menos de 2 productos con foto el collage no está disponible', async () => {
    await goToBanner(); // el mock por defecto solo tiene 1 producto
    expect(screen.getByTestId('showcase-collage')).toBeDisabled();
    expect(screen.getByTestId('showcase-photo')).toHaveAttribute('aria-checked', 'true');
  });

  it('antes de pagar se revisan los textos: lo no permitido bloquea y no deja continuar', async () => {
    api.review.mockResolvedValue({ corrected: { headline: 'x', tagline: '', ctaText: '' }, changedFields: [], blocked: true, issues: [{ field: 'headline', type: 'inappropriate', message: 'Contiene lenguaje ofensivo.' }], aiChecked: true });
    await goToBanner();
    await userEvent.click(screen.getAllByTestId('source-image')[0]);
    await fillTexts('Texto malo');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));
    expect(await screen.findByTestId('text-block')).toHaveTextContent('Contiene lenguaje ofensivo');
    expect(screen.queryByTestId('payment-step')).not.toBeInTheDocument();
  });

  it('las erratas se proponen corregidas: se pueden aceptar o dejar como están', async () => {
    api.review.mockResolvedValue({ corrected: { headline: 'Queso curado', tagline: 'Hecho a mano', ctaText: 'Probar' }, changedFields: ['headline'], blocked: false, issues: [{ field: 'headline', type: 'spelling', message: 'Hemos corregido la ortografía.' }], aiChecked: true });
    await goToBanner();
    await userEvent.click(screen.getAllByTestId('source-image')[0]);
    await fillTexts('Queso curao', 'Hecho a mano');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));
    expect(await screen.findByTestId('spell-fix')).toHaveTextContent('Queso curao');
    await userEvent.click(screen.getByTestId('apply-spell-fix'));
    expect(await screen.findByTestId('payment-step')).toBeInTheDocument();
  });

  it('sin errores en los textos pasa directo al pago', async () => {
    api.review.mockResolvedValue({ corrected: { headline: 'Queso curado', tagline: 'Hecho a mano', ctaText: 'Probar' }, changedFields: [], blocked: false, issues: [], aiChecked: true });
    await goToBanner();
    await userEvent.click(screen.getAllByTestId('source-image')[0]);
    await fillTexts('Queso curado', 'Hecho a mano');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));
    expect(await screen.findByTestId('payment-step')).toBeInTheDocument();
    expect(api.review).toHaveBeenCalledWith(expect.objectContaining({ headline: 'Queso curado' }));
  });
});
