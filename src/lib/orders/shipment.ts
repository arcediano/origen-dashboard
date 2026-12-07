/**
 * Prueba de envío: al marcar un pedido como «enviado» se indica el transportista y el nº de seguimiento (con «Reparto
 * propio» no hay seguimiento). Refleja la validación del backend para avisar antes de enviar.
 */

export const OWN_DELIVERY = 'Reparto propio';

export const CARRIER_OPTIONS = ['Correos', 'SEUR', 'MRW', 'GLS', 'DHL', 'UPS', 'Nacex', OWN_DELIVERY, 'Otro'] as const;

export interface ShipmentInput {
  /** Valor del selector (puede ser «Otro»). */
  carrierChoice: string;
  /** Transportista escrito a mano cuando se elige «Otro». */
  otherCarrier: string;
  trackingNumber: string;
}

export type ShipmentCheck =
  | { ok: true; carrier: string; trackingNumber?: string }
  | { ok: false; errors: { carrier?: string; trackingNumber?: string } };

export function checkShipment(input: ShipmentInput): ShipmentCheck {
  const carrier = (input.carrierChoice === 'Otro' ? input.otherCarrier : input.carrierChoice).trim();
  const errors: { carrier?: string; trackingNumber?: string } = {};
  if (carrier.length < 2) errors.carrier = `Indica el transportista (o «${OWN_DELIVERY}» si lo entregas tú)`;
  if (carrier.toLowerCase() === OWN_DELIVERY.toLowerCase()) {
    return Object.keys(errors).length ? { ok: false, errors } : { ok: true, carrier: OWN_DELIVERY };
  }
  const tracking = input.trackingNumber.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9-]{5,40}$/.test(tracking)) {
    errors.trackingNumber = 'Indica el número de seguimiento (5 a 40 letras, números o guiones)';
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, carrier, trackingNumber: tracking };
}
