import { describe, expect, it } from 'vitest';
import { buildVerificationSteps, getVerificationSummary } from './verification-utils';

describe('getVerificationSummary', () => {
  it('marca VERIFIED como éxito y REJECTED como peligro', () => {
    expect(getVerificationSummary('VERIFIED').tone).toBe('success');
    expect(getVerificationSummary('REJECTED').tone).toBe('danger');
    expect(getVerificationSummary('IDENTITY_PENDING').tone).toBe('warning');
  });

  it('distingue «te faltan pasos» de «lo estamos revisando» cuando el estado sigue pendiente', () => {
    expect(getVerificationSummary('IDENTITY_PENDING', false).title).toMatch(/faltan/);
    expect(getVerificationSummary('IDENTITY_PENDING', true).title).toMatch(/revisando/);
  });
});

describe('buildVerificationSteps', () => {
  it('sin actividad ni nada aportado: actividad, censal y declaración pendientes', () => {
    const steps = buildVerificationSteps({ status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID' });
    expect(steps.map((s) => [s.key, s.state])).toEqual([
      ['activity', 'todo'],
      ['censal', 'todo'],
      ['declaration', 'todo'],
    ]);
    expect(steps[1].action?.href).toBe('#censal');
    expect(steps[2].action?.href).toBe('#declaration');
  });

  it('el pago solo es un paso si se conoce su estado, y se resuelve en Cobros', () => {
    const steps = buildVerificationSteps({ status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID' }, undefined, 'ACTION_REQUIRED');
    const pay = steps.find((s) => s.key === 'payments');
    expect(pay?.state).toBe('error');
    expect(pay?.action?.href).toBe('/dashboard/settings/payout-account');
  });

  it('marca error si el NIF es inválido, con enlace a corregirlo', () => {
    const steps = buildVerificationSteps({ status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_INVALID' });
    expect(steps[0].state).toBe('error');
    expect(steps[0].action?.href).toBe('/dashboard/profile/business');
  });
});
