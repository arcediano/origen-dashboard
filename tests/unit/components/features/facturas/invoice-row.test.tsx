import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InvoiceRow } from '@/app/dashboard/finances/billing/sales/InvoiceRow';
import type { InvoiceListItem } from '@/lib/api/orders';

const base: InvoiceListItem = {
  orderId: 'o1',
  orderNumber: 'ORG-2026-00109',
  invoiceNumber: 'INV-ORG-2026-00109',
  status: 'issued',
  issuedAt: '2026-12-09T10:00:00Z',
  hasPdf: true,
  total: 2,
};

describe('InvoiceRow — reembolsos y rectificativas', () => {
  it('sin reembolso no muestra marca ni rectificativas', () => {
    render(<InvoiceRow invoice={base} onOpenOrder={vi.fn()} onDownload={vi.fn()} />);
    expect(screen.queryByTestId('invoice-refunded')).toBeNull();
    expect(screen.queryByTestId('credit-note-list')).toBeNull();
  });

  it('con reembolso marca «Reembolsada» y lista la rectificativa con su descarga', () => {
    const onDownloadCreditNote = vi.fn();
    render(
      <InvoiceRow
        invoice={{
          ...base,
          refundedAmountCents: 200,
          creditNotes: [{ creditNoteNumber: 'INV-ORG-2026-00109-R1', amountCents: -200, issuedAt: '2026-12-09T13:31:00Z', hasPdf: true }],
        }}
        onOpenOrder={vi.fn()}
        onDownload={vi.fn()}
        onDownloadCreditNote={onDownloadCreditNote}
      />,
    );
    expect(screen.getByTestId('invoice-refunded')).toHaveTextContent('Reembolsada');
    const row = screen.getByTestId('credit-note-row');
    expect(row).toHaveTextContent('Rectificativa INV-ORG-2026-00109-R1');
    expect(row).toHaveTextContent('-2,00');
    fireEvent.click(screen.getByRole('button', { name: 'Descargar rectificativa INV-ORG-2026-00109-R1' }));
    expect(onDownloadCreditNote).toHaveBeenCalledWith('o1', 'INV-ORG-2026-00109-R1');
  });

  it('reembolsada sin rectificativa generada lo explica', () => {
    render(<InvoiceRow invoice={{ ...base, refundedAmountCents: 200, creditNotes: [] }} onOpenOrder={vi.fn()} onDownload={vi.fn()} />);
    expect(screen.getByTestId('credit-note-list')).toHaveTextContent('La rectificativa aún no está disponible');
  });
});
