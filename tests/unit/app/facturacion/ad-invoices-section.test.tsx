import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fetchDocs = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/orders', () => ({
  fetchSellerAdInvoices: fetchDocs,
  adInvoiceDownloadPath: (kind: string, id: string) => `/dl/${kind}/${id}`,
}));

import { AdInvoicesSection } from '@/app/dashboard/account/publicidad/components/AdInvoicesSection';

const invoice = { id: 'i1', kind: 'invoice', number: 'PUB-202612-1A2B3C4D', issuedAt: '2026-12-02T10:00:00Z', description: 'Publicidad · Cabecera del catálogo', periodLabel: '1 dic 2026 – 7 dic 2026 (7 días)', subtotal: 86.78, vatAmount: 18.22, total: 105, originalNumber: null };
const creditNote = { id: 'n1', kind: 'credit-note', number: 'PUB-R-202612-1A2B3C4D', issuedAt: '2026-12-05T10:00:00Z', description: 'Banner no aprobado', periodLabel: '', subtotal: -86.78, vatAmount: -18.22, total: -105, originalNumber: 'PUB-202612-1A2B3C4D' };

describe('AdInvoicesSection', () => {
  beforeEach(() => fetchDocs.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it('lista factura y rectificativa con la base y el IVA desglosados', async () => {
    fetchDocs.mockResolvedValue({ status: 200, data: { items: [creditNote, invoice], total: 2, page: 1, limit: 10 } });
    render(<AdInvoicesSection />);
    const cards = await screen.findAllByTestId('ad-invoice-card');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('PUB-R-202612-1A2B3C4D');
    expect(cards[0]).toHaveTextContent('Rectifica PUB-202612-1A2B3C4D');
    expect(cards[0]).toHaveTextContent('-105,00 €');
    expect(cards[1]).toHaveTextContent('1 dic 2026 – 7 dic 2026 (7 días)');
    expect(cards[1]).toHaveTextContent('105,00 €');
    expect(cards[1]).toHaveTextContent('Base 86,78 € · IVA 18,22 €');
  });

  it('descargar abre el PDF del documento correcto (factura o rectificativa)', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    fetchDocs.mockResolvedValue({ status: 200, data: { items: [creditNote, invoice], total: 2, page: 1, limit: 10 } });
    render(<AdInvoicesSection />);
    await userEvent.click(await screen.findByRole('button', { name: /Descargar factura de publicidad PUB-202612-1A2B3C4D/ }));
    expect(open).toHaveBeenCalledWith('/dl/invoice/i1', '_blank');
    await userEvent.click(screen.getByRole('button', { name: /Descargar factura rectificativa PUB-R-/ }));
    expect(open).toHaveBeenCalledWith('/dl/credit-note/n1', '_blank');
  });

  it('sin facturas de publicidad (o con error) no ocupa espacio', async () => {
    fetchDocs.mockResolvedValue({ status: 200, data: { items: [], total: 0, page: 1, limit: 10 } });
    const { container, rerender } = render(<AdInvoicesSection />);
    await vi.waitFor(() => expect(fetchDocs).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
    fetchDocs.mockResolvedValue({ status: 500, error: 'caído' });
    rerender(<AdInvoicesSection key="otra" />);
    await vi.waitFor(() => expect(fetchDocs).toHaveBeenCalledTimes(2));
    expect(container).toBeEmptyDOMElement();
  });
});
