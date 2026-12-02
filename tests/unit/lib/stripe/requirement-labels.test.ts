import { describe, it, expect } from 'vitest';
import { describeStripeRequirements } from '@/lib/stripe/requirement-labels';

describe('describeStripeRequirements', () => {
  it('traduce los códigos habituales a frases claras', () => {
    expect(describeStripeRequirements(['external_account', 'individual.verification.document'])).toEqual([
      'La cuenta bancaria (IBAN) donde quieres recibir tus cobros',
      'Una foto del documento de identidad (DNI o pasaporte) del titular',
    ]);
  });

  it('no repite frases cuando varios códigos significan lo mismo', () => {
    const r = describeStripeRequirements(['individual.address.line1', 'individual.address.postal_code', 'company.address.city']);
    expect(r).toEqual(['La dirección del titular o del negocio']);
  });

  it('un código desconocido no se pierde: sale como «datos adicionales»', () => {
    expect(describeStripeRequirements(['algo.raro.nuevo'])).toEqual(['Datos adicionales que pide Stripe']);
  });

  it('sin requisitos devuelve lista vacía', () => {
    expect(describeStripeRequirements([])).toEqual([]);
  });
});
