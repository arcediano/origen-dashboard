import { describe, it, expect } from 'vitest';
import { AI_CREDIT_COST, creditsLabel, splitVatIncluded, whatCreditsCover } from '@/lib/ai-assist/credit-costs';

describe('credit-costs', () => {
  it('pesos por acción: foto 1, perfil 2, producto 3', () => {
    expect(AI_CREDIT_COST).toEqual({ PRODUCT: 3, PROFILE_REVIEW: 2, PHOTO: 1 });
  });

  it('creditsLabel concuerda en singular/plural', () => {
    expect(creditsLabel(1)).toBe('1 crédito');
    expect(creditsLabel(3)).toBe('3 créditos');
  });

  it('whatCreditsCover dice qué se puede hacer con N créditos', () => {
    expect(whatCreditsCover(1)).toBe('1 foto');
    expect(whatCreditsCover(2)).toBe('2 fotos');
    expect(whatCreditsCover(3)).toBe('1 producto o 3 fotos');
    expect(whatCreditsCover(10)).toBe('3 productos o 10 fotos');
  });

  it('splitVatIncluded separa base e IVA del 21 % sin perder céntimos', () => {
    const { baseCents, vatCents } = splitVatIncluded(450);
    expect(baseCents).toBe(372);
    expect(vatCents).toBe(78);
    expect(baseCents + vatCents).toBe(450);
    expect(splitVatIncluded(0)).toEqual({ baseCents: 0, vatCents: 0 });
  });
});
