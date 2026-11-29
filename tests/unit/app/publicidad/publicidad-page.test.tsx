import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const api = vi.hoisted(() => ({ campaigns: vi.fn(), report: vi.fn(), invoices: vi.fn(), del: vi.fn() }));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/lib/api/campaigns', () => ({ fetchMyCampaigns: api.campaigns, fetchCampaignReport: api.report, deleteCampaign: api.del }));
vi.mock('@/lib/api/orders', () => ({ fetchSellerAdInvoices: api.invoices, adInvoiceDownloadPath: (k: string, id: string) => `/dl/${k}/${id}` }));
vi.mock('@/hooks/useDelayedLoading', () => ({ useDelayedLoading: () => false }));
vi.mock('@/app/dashboard/account/publicidad/components/CampanasFilters', () => ({ CampanasFilters: () => <div data-testid="filters" /> }));

import PublicidadPage from '@/app/dashboard/account/publicidad/page';

const campaign = (id: string, over: Record<string, unknown> = {}) => ({
  id, type: 'CPD', status: 'ACTIVE', productSlug: 'queso', placement: 'catalog-hero-banner', headline: 'Queso curado de cueva', tagline: null, ctaText: null,
  startsAt: '2026-12-01T00:00:00.000Z', endsAt: '2026-12-07T00:00:00.000Z', cpcBid: null, dailyBudget: null, remainingBudget: null, pricePerDay: 15,
  producerCode: null, categorySlug: null, targetType: 'PRODUCT', paymentStatus: 'PAID', amountPaidCents: 10500, createdAt: '', updatedAt: '', ...over,
});

describe('Publicidad (Mi cuenta)', () => {
  beforeEach(() => {
    Object.values(api).forEach((m) => m.mockReset());
    api.report.mockResolvedValue({ status: 200, data: { days: 30, totals: { impressions: 1200, clicks: 36, ctr: 0.03 }, series: [], campaigns: [] } });
    api.invoices.mockResolvedValue({ status: 200, data: { items: [], total: 0, page: 1, limit: 10 } });
    api.campaigns.mockResolvedValue({
      status: 200,
      data: { data: [campaign('1', { status: 'PENDING_REVIEW' }), campaign('2'), campaign('3', { type: 'CPC', pricePerDay: null, cpcBid: 0.4, dailyBudget: 10, remainingBudget: 6.4, placement: 'catalog-inline', paymentStatus: 'UNPAID' })], total: 3 },
    });
  });

  it('cabecera con la acción principal hacia el asistente de reserva (dentro de Mi cuenta)', async () => {
    render(<PublicidadPage />);
    expect(await screen.findByRole('heading', { name: 'Publicidad', level: 1 })).toBeInTheDocument();
    expect(screen.getByTestId('reserve-cta').closest('a')).toHaveAttribute('href', '/dashboard/account/publicidad/reservar');
  });

  it('resume las campañas en una línea y las pinta compactas: fechas en una sola línea y estado', async () => {
    render(<PublicidadPage />);
    expect(await screen.findByText('2 activas · 1 en revisión · 3 en total')).toBeInTheDocument();
    const cards = await screen.findAllByTestId('campaign-card');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent('En revisión');
    expect(cards[0]).toHaveTextContent('1 dic 2026 – 7 dic 2026 · 7 días');
    expect(cards[0]).toHaveTextContent('15,00 € / día · Pagado 105,00 € (IVA incl.)');
    expect(cards[0]).toHaveTextContent('Por días · Cabecera del catálogo');
    expect(cards[2]).toHaveTextContent('Por clic · Dentro de tienda');
    expect(cards[2]).toHaveTextContent('Puja 0,40 € · Presupuesto 10,00 € / día');
    expect(cards[2]).toHaveTextContent('Restante hoy 6,40 €');
  });

  it('las facturas de publicidad se muestran aquí, no en Facturación', async () => {
    api.invoices.mockResolvedValue({
      status: 200,
      data: { items: [{ id: 'i1', kind: 'invoice', number: 'PUB-202612-1A2B3C4D', issuedAt: '2026-12-02T10:00:00Z', description: 'Publicidad · Cabecera', periodLabel: '1 dic', subtotal: 86.78, vatAmount: 18.22, total: 105, originalNumber: null }], total: 1, page: 1, limit: 10 },
    });
    render(<PublicidadPage />);
    expect(await screen.findByRole('heading', { name: 'Facturas de publicidad' })).toBeInTheDocument();
    expect(screen.getByText('PUB-202612-1A2B3C4D')).toBeInTheDocument();
  });

  it('sin campañas explica cómo empezar', async () => {
    api.campaigns.mockResolvedValue({ status: 200, data: { data: [], total: 0 } });
    render(<PublicidadPage />);
    expect(await screen.findByTitle('Sin campañas')).toBeInTheDocument();
    expect(await screen.findByText('Aún no tienes campañas')).toBeInTheDocument();
  });
});
