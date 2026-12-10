import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const api = vi.hoisted(() => ({ campaigns: vi.fn(), report: vi.fn(), invoices: vi.fn(), del: vi.fn() }));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/lib/api/campaigns', () => ({ fetchMyCampaigns: api.campaigns, fetchCampaignReport: api.report, deleteCampaign: api.del }));
vi.mock('@/lib/api/orders', () => ({ fetchSellerAdInvoices: api.invoices, adInvoiceDownloadPath: (k: string, id: string) => `/dl/${k}/${id}` }));
vi.mock('@/app/dashboard/components/PageHeader', () => ({ PageHeader: ({ title, actions }: { title: string; actions?: React.ReactNode }) => <header><h1>{title}</h1>{actions}</header> }));
vi.mock('@/hooks/useDelayedLoading', () => ({ useDelayedLoading: () => false }));
const readinessState = vi.hoisted(() => ({ readiness: null as unknown }));
vi.mock('@/contexts/ReadinessContext', () => ({ useReadiness: () => ({ readiness: readinessState.readiness, isLoading: false, refetch: vi.fn() }) }));
vi.mock('@/app/dashboard/account/publicidad/components/CampanasFilters', () => ({ CampanasFilters: () => <div data-testid="filters" /> }));

import PublicidadPage from '@/app/dashboard/account/publicidad/page';
import { addDays, madridToday } from '@/lib/ad-reservation-flow';

const TODAY = madridToday();
const iso = (n: number) => `${addDays(TODAY, n)}T00:00:00.000Z`;

const campaign = (id: string, over: Record<string, unknown> = {}) => ({
  id, type: 'CPD', status: 'ACTIVE', productSlug: 'queso', placement: 'catalog-hero-banner', headline: 'Queso curado de cueva', tagline: null, ctaText: null,
  startsAt: iso(-1), endsAt: iso(5), cpcBid: null, dailyBudget: null, remainingBudget: null, pricePerDay: 15,
  producerCode: null, categorySlug: null, targetType: 'PRODUCT', paymentStatus: 'PAID', amountPaidCents: 10500, createdAt: '', updatedAt: '', ...over,
});

describe('Publicidad (Mi cuenta)', () => {
  beforeEach(() => {
    readinessState.readiness = null;
    Object.values(api).forEach((m) => m.mockReset());
    api.report.mockResolvedValue({ status: 200, data: { days: 30, totals: { impressions: 1200, clicks: 36, ctr: 0.03 }, series: [], campaigns: [] } });
    api.invoices.mockResolvedValue({ status: 200, data: { items: [], total: 0, page: 1, limit: 10 } });
    api.campaigns.mockResolvedValue({
      status: 200,
      data: { data: [campaign('1', { status: 'PENDING_REVIEW' }), campaign('2'), campaign('3', { type: 'CPC', pricePerDay: null, cpcBid: 0.4, dailyBudget: 10, remainingBudget: 6.4, placement: 'catalog-inline', paymentStatus: 'UNPAID', startsAt: null, endsAt: null }), campaign('4', { startsAt: iso(3), endsAt: iso(4) }), campaign('5', { startsAt: iso(-20), endsAt: iso(-10) })], total: 5 },
    });
  });

  it('cabecera con la acción principal hacia el asistente de reserva (dentro de Mi cuenta)', async () => {
    render(<PublicidadPage />);
    expect(await screen.findByRole('heading', { name: 'Campañas y rendimiento', level: 1 })).toBeInTheDocument();
    expect(screen.getByTestId('reserve-cta').closest('a')).toHaveAttribute('href', '/dashboard/account/publicidad/reservar');
  });

  it('distingue activa (se ve ahora) de programada (aprobada, aún no visible) y manda las vencidas al historial', async () => {
    render(<PublicidadPage />);
    const summary = await screen.findByTestId('campaign-summary');
    expect(summary).toHaveTextContent('2 activas');
    expect(summary).toHaveTextContent('1 programada');
    expect(summary).toHaveTextContent('1 en revisión');
    expect(summary).toHaveTextContent('1 en el historial');
    expect(screen.getByRole('heading', { name: 'Mis campañas' }).closest('section')).toContainElement(summary);
    expect(screen.getByTestId('campaign-performance')).not.toContainElement(summary);
    const rows = await screen.findAllByTestId('campaign-card');
    // La finalizada no ocupa la lista principal.
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveTextContent('En revisión');
    expect(rows[1]).toHaveTextContent('Activa');
    expect(rows[1]).toHaveTextContent('Por días · Cabecera del catálogo');
    expect(rows[2]).toHaveTextContent('Por clic · Dentro de tienda');
    expect(rows[2]).toHaveTextContent('Restante hoy 6,40 €');
    expect(rows[3]).toHaveTextContent('Programada');
    expect(rows[3]).toHaveTextContent('Se publicará el');
  });

  it('el botón de reservar está una vez en la cabecera (desde sm) y otra a ancho completo bajo ella en móvil, nunca apretando el título', async () => {
    render(<PublicidadPage />);
    await screen.findAllByTestId('campaign-card');
    const desktop = screen.getByTestId('reserve-cta');
    const mobile = screen.getByTestId('reserve-cta-mobile');
    expect(desktop.closest('a')).toHaveClass('hidden', 'sm:block');
    expect(mobile.closest('a')).toHaveClass('block', 'sm:hidden');
    expect(mobile.closest('a')).toHaveAttribute('href', '/dashboard/account/publicidad/reservar');
  });

  it('las facturas de publicidad no se listan aquí: enlazan a Finanzas → Facturación → Comisiones y servicios', async () => {
    render(<PublicidadPage />);
    expect(await screen.findByTestId('ad-invoices-link')).toHaveAttribute('href', '/dashboard/finanzas/facturacion?tab=comisiones');
    expect(api.invoices).not.toHaveBeenCalled();
  });

  it('avisa de que la publicidad está en pausa si el perfil no es visible', async () => {
    readinessState.readiness = { canSubmitProducts: false, blockers: ['DOCUMENT_MISSING:CIF'], payment: {} };
    render(<PublicidadPage />);
    const alert = await screen.findByTestId('ads-not-visible-alert');
    expect(alert).toHaveTextContent('Tu publicidad está en pausa');
    expect(alert).toHaveTextContent('Tus 2 campañas de publicidad activas tampoco se muestran');
  });

  it('no muestra el aviso de pausa si el perfil es visible', async () => {
    readinessState.readiness = { canSubmitProducts: true, blockers: [], payment: {} };
    render(<PublicidadPage />);
    await screen.findAllByTestId('campaign-card');
    expect(screen.queryByTestId('ads-not-visible-alert')).not.toBeInTheDocument();
  });

  it('sin campañas explica cómo empezar', async () => {
    api.campaigns.mockResolvedValue({ status: 200, data: { data: [], total: 0 } });
    render(<PublicidadPage />);
    expect(await screen.findByTitle('Sin campañas')).toBeInTheDocument();
    expect(await screen.findByText('Aún no tienes campañas')).toBeInTheDocument();
  });
});
