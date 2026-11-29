import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fetchReport = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/campaigns', () => ({ fetchCampaignReport: fetchReport }));
// StatGrid anima su entrada y no pinta nada en jsdom: se sustituye por una lista plana con las mismas cifras.
vi.mock('@arcediano/ux-library', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@arcediano/ux-library')>()),
  StatGrid: ({ items }: { items: Array<{ label: string; value: string | number }> }) => (
    <ul data-testid="kpis">
      {items.map((i) => (
        <li key={i.label}>
          <span>{i.label}</span>
          <strong>{i.value}</strong>
        </li>
      ))}
    </ul>
  ),
}));

import { CampaignPerformance } from '@/app/dashboard/campanas/components/CampaignPerformance';

const report = (over: Record<string, unknown> = {}) => ({
  status: 200,
  data: {
    days: 30,
    totals: { impressions: 1200, clicks: 36, ctr: 0.03 },
    series: [
      { date: '2026-12-01', impressions: 400, clicks: 10 },
      { date: '2026-12-02', impressions: 800, clicks: 26 },
    ],
    campaigns: [
      { id: 'c1', type: 'CPD', status: 'ACTIVE', placement: 'catalog-hero-banner', headline: 'Queso de cueva', productSlug: 'queso', impressions: 1200, clicks: 36, ctr: 0.03, impressionsEstimated: false },
      { id: 'c2', type: 'CPC', status: 'ACTIVE', placement: 'catalog-inline', headline: 'Miel', productSlug: 'miel', impressions: 500, clicks: 5, ctr: 0.01, impressionsEstimated: true },
    ],
    ...over,
  },
});

const labels = { 'catalog-hero-banner': 'Cabecera del catálogo', 'catalog-inline': 'Dentro de tienda' };

describe('CampaignPerformance', () => {
  beforeEach(() => fetchReport.mockReset());

  it('muestra impresiones, clics y CTR del periodo y el rendimiento por campaña, marcando las estimadas', async () => {
    fetchReport.mockResolvedValue(report());
    render(<CampaignPerformance placementLabels={labels} />);
    expect(await screen.findByText('1200')).toBeInTheDocument();
    expect(screen.getByText('36')).toBeInTheDocument();
    expect(screen.getByText('3 %')).toBeInTheDocument();
    expect(fetchReport).toHaveBeenCalledWith(30);
    const list = screen.getByRole('list', { name: 'Rendimiento por campaña' });
    expect(list).toHaveTextContent('Queso de cueva');
    expect(list).toHaveTextContent('Cabecera del catálogo');
    expect(list).toHaveTextContent('500* imp.');
    expect(screen.getByText(/anterior a la medición real/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Impresiones diarias/ })).toBeInTheDocument();
  });

  it('cambiar de periodo vuelve a pedir el informe', async () => {
    fetchReport.mockResolvedValue(report());
    render(<CampaignPerformance placementLabels={labels} />);
    await screen.findByText('1200');
    await userEvent.click(screen.getByRole('button', { name: '7 días' }));
    await waitFor(() => expect(fetchReport).toHaveBeenLastCalledWith(7));
    expect(screen.getByRole('button', { name: '7 días' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('sin datos explica que aparecerán al publicarse', async () => {
    fetchReport.mockResolvedValue(report({ totals: { impressions: 0, clicks: 0, ctr: 0 }, series: [], campaigns: [] }));
    render(<CampaignPerformance placementLabels={labels} />);
    expect(await screen.findByText(/Todavía no hay datos/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Rendimiento por campaña' })).not.toBeInTheDocument();
  });

  it('un error de carga se muestra sin romper la pantalla', async () => {
    fetchReport.mockResolvedValue({ status: 500, error: 'Servicio no disponible' });
    render(<CampaignPerformance placementLabels={labels} />);
    expect(await screen.findByText('Servicio no disponible')).toBeInTheDocument();
  });
});
