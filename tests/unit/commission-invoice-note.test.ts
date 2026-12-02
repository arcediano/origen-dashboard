import { describe, expect, it } from 'vitest';
import { commissionInvoiceNote, invoiceDateFor } from '@/lib/invoices/commission-invoice-note';

const now = new Date('2026-12-02T14:00:00.000Z');

describe('commissionInvoiceNote', () => {
  it('con un pago pendiente el 11 dic: factura el 2 de enero', () => {
    const t = commissionInvoiceNote([{ transferScheduledAt: '2026-12-11T09:53:51.982Z' }], now);
    expect(t).toMatch(/11 dic/);
    expect(t).toMatch(/2 ene/);
  });

  it('usa el primer pago pendiente y salta los retenidos', () => {
    const t = commissionInvoiceNote(
      [
        { transferScheduledAt: '2026-12-05T09:00:00.000Z', frozen: true },
        { transferScheduledAt: '2026-12-20T09:00:00.000Z' },
        { transferScheduledAt: '2026-12-12T09:00:00.000Z' },
      ],
      now,
    );
    expect(t).toMatch(/12 dic/);
    expect(t).not.toMatch(/20 dic/);
  });

  it('sin pagos pendientes explica que aún no hay pago transferido', () => {
    expect(commissionInvoiceNote([], now)).toMatch(/Todavía no tienes ningún pago transferido/);
    expect(commissionInvoiceNote([{ transferScheduledAt: '2026-12-05T09:00:00.000Z', frozen: true }], now)).toMatch(/Todavía no/);
  });

  it('un pago ya vencido cuenta para el mes en curso', () => {
    const t = commissionInvoiceNote([{ transferScheduledAt: '2026-11-30T09:00:00.000Z' }], now);
    expect(t).toMatch(/2 ene/);
  });

  it('invoiceDateFor devuelve el día 2 del mes siguiente (cruzando año)', () => {
    expect(invoiceDateFor(new Date('2026-12-31T10:00:00.000Z')).toISOString()).toBe('2027-01-02T00:00:00.000Z');
    expect(invoiceDateFor(new Date('2026-03-10T10:00:00.000Z')).toISOString()).toBe('2026-04-02T00:00:00.000Z');
  });
});
