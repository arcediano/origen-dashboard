import { describe, expect, it } from 'vitest';
import { checkShipment } from '@/lib/orders/shipment';

const input = (over: Partial<Parameters<typeof checkShipment>[0]> = {}) => ({
  carrierChoice: '',
  otherCarrier: '',
  trackingNumber: '',
  ...over,
});

describe('checkShipment', () => {
  it('sin transportista no es válido', () => {
    const r = checkShipment(input());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.carrier).toMatch(/transportista/);
  });

  it('con transportista exige un seguimiento válido y lo normaliza', () => {
    expect(checkShipment(input({ carrierChoice: 'SEUR' })).ok).toBe(false);
    expect(checkShipment(input({ carrierChoice: 'SEUR', trackingNumber: 'ab1' })).ok).toBe(false);
    expect(checkShipment(input({ carrierChoice: 'SEUR', trackingNumber: ' pq 1234 5678 ' }))).toEqual({
      ok: true,
      carrier: 'SEUR',
      trackingNumber: 'PQ12345678',
    });
  });

  it('«Otro» usa el transportista escrito', () => {
    expect(checkShipment(input({ carrierChoice: 'Otro', otherCarrier: '' })).ok).toBe(false);
    expect(checkShipment(input({ carrierChoice: 'Otro', otherCarrier: 'Mi mensajero', trackingNumber: 'MM-12345' }))).toMatchObject({
      ok: true,
      carrier: 'Mi mensajero',
    });
  });

  it('el reparto propio no pide seguimiento', () => {
    expect(checkShipment(input({ carrierChoice: 'Reparto propio' }))).toEqual({ ok: true, carrier: 'Reparto propio' });
  });
});
