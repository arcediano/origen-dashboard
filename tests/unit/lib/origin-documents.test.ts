import { describe, it, expect } from 'vitest';
import {
  EMPTY_FILTERS,
  activeFilterCount,
  filterDocuments,
  fromAdInvoice,
  fromAiCreditInvoice,
  fromAiPurchase,
  fromCommissionInvoice,
  fromCreditNote,
  mergeAiCreditDocuments,
  periodLabel,
  sortDocuments,
} from '@/lib/invoices/origin-documents';

const docs = [
  fromCommissionInvoice({ id: 'c1', period: '2026-11', invoiceNumber: 'COM-1', status: 'issued', subtotal: 10, vatAmount: 2.1, total: 12.1, orderCount: 3, issuedAt: '2026-12-02T08:00:00Z' }),
  fromCreditNote({ id: 'n1', creditNoteNumber: 'RECT-1', period: '2026-12', orderNumber: 'ORD-9', originalInvoiceNumber: 'COM-1', originalPeriod: '2026-11', subtotal: -1, vatAmount: -0.21, total: -1.21, reason: null, issuedAt: '2026-12-05T08:00:00Z' }),
  fromAdInvoice({ id: 'a1', kind: 'invoice', number: 'PUB-1', issuedAt: '2026-11-10T08:00:00Z', description: 'Publicidad · Cabecera', periodLabel: '1 dic', subtotal: 86.78, vatAmount: 18.22, total: 105, originalNumber: null }, (k, id) => `/dl/${k}/${id}`),
  fromAiPurchase({ id: 'p1', credits: 50, amountCents: 1210, currency: 'eur', createdAt: '2026-10-01T08:00:00Z' }),
];

describe('origin-documents', () => {
  it('normaliza cada origen: descarga, tipo y compras de IA sin factura', () => {
    expect(docs[0]).toMatchObject({ type: 'commission', title: 'Comisión de noviembre 2026', downloadUrl: '/api/v1/orders/seller/commission-invoices/c1/download' });
    expect(docs[2].downloadUrl).toBe('/dl/invoice/a1');
    expect(docs[3]).toMatchObject({ type: 'ai-credits', number: null, downloadUrl: null, total: 12.1 });
  });

  it('una compra de IA con factura se descarga y no se duplica con la compra', () => {
    const inv = fromAiCreditInvoice({ id: 'i1', purchaseId: 'p1', number: 'IA-202610-ABCD1234', issuedAt: '2026-10-01T08:01:00Z', credits: 50, subtotal: 10, vatAmount: 2.1, total: 12.1 }, (id) => `/ai/${id}`);
    expect(inv).toMatchObject({ number: 'IA-202610-ABCD1234', downloadUrl: '/ai/i1' });
    const merged = mergeAiCreditDocuments([inv], [docs[3], fromAiPurchase({ id: 'p2', credits: 3, amountCents: 150, currency: 'eur', createdAt: '2026-10-02T08:00:00Z' })]);
    expect(merged.map((d) => d.key)).toEqual(['ai-p1', 'ai-p2']);
    expect(merged[0].downloadUrl).toBe('/ai/i1');
    expect(merged[1].downloadUrl).toBeNull();
  });

  it('una comisión en borrador no se puede descargar', () => {
    const d = fromCommissionInvoice({ id: 'c2', period: '2026-12', invoiceNumber: 'COM-2', status: 'draft', subtotal: 0, vatAmount: 0, total: 0, orderCount: 0, issuedAt: null });
    expect(d.downloadUrl).toBeNull();
  });

  it('periodLabel devuelve el texto original si no es AAAA-MM', () => {
    expect(periodLabel('2026-01')).toBe('enero 2026');
    expect(periodLabel('raro')).toBe('raro');
  });

  it('filtra por texto, tipo y fechas', () => {
    expect(filterDocuments(docs, { ...EMPTY_FILTERS, search: 'pub-1' })).toHaveLength(1);
    expect(filterDocuments(docs, { ...EMPTY_FILTERS, types: ['credit-note'] }).map((d) => d.number)).toEqual(['RECT-1']);
    expect(filterDocuments(docs, { ...EMPTY_FILTERS, dateFrom: '2026-11-01', dateTo: '2026-12-02' })).toHaveLength(2);
    expect(activeFilterCount({ ...EMPTY_FILTERS, types: ['commission'], dateFrom: '2026-11-01' })).toBe(2);
  });

  it('ordena por fecha e importe', () => {
    expect(sortDocuments(docs, 'newest')[0].number).toBe('RECT-1');
    expect(sortDocuments(docs, 'oldest')[0].number).toBeNull();
    expect(sortDocuments(docs, 'amount-desc')[0].number).toBe('PUB-1');
  });
});
