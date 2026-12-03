import { describe, expect, it } from 'vitest';
import { buildVerificationSteps, getVerificationSummary } from './verification-utils';

describe('getVerificationSummary', () => {
  it('marca VERIFIED como éxito y REJECTED como peligro', () => {
    expect(getVerificationSummary('VERIFIED').tone).toBe('success');
    expect(getVerificationSummary('REJECTED').tone).toBe('danger');
    expect(getVerificationSummary('IDENTITY_PENDING').tone).toBe('warning');
  });
});

describe('buildVerificationSteps', () => {
  it('pide subir el documento cuando no existe', () => {
    const steps = buildVerificationSteps({ status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID' }, 'MISSING');
    expect(steps[0].state).toBe('done');
    expect(steps[1].state).toBe('todo');
    expect(steps[1].action?.href).toBe('/dashboard/profile/certifications');
  });

  it('marca error si el NIF es inválido', () => {
    const steps = buildVerificationSteps({ status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_INVALID' }, 'PENDING');
    expect(steps[0].state).toBe('error');
    expect(steps[0].action?.href).toBe('/dashboard/profile/business');
  });

  it('todo completado cuando está verificado', () => {
    const steps = buildVerificationSteps(
      { status: 'VERIFIED', taxIdStatus: 'NIF_VERIFIED', foodRegistry: { status: 'VERIFIED', type: 'RGSEAA', number: 'X', note: null, reason: null } },
      'VERIFIED',
    );
    expect(steps.every((s) => s.state === 'done')).toBe(true);
  });

  it('el registro sanitario sin declarar pide indicarlo y rechazado muestra el motivo', () => {
    const none = buildVerificationSteps({ status: 'FOOD_PENDING', taxIdStatus: 'NIF_VERIFIED' }, 'VERIFIED');
    const food = none.find((s) => s.key === 'food');
    expect(food?.state).toBe('todo');
    expect(food?.action?.href).toBe('#food-registry');

    const rejected = buildVerificationSteps(
      { status: 'FOOD_PENDING', taxIdStatus: 'NIF_VERIFIED', foodRegistry: { status: 'REJECTED', type: 'RGSEAA', number: 'X', note: null, reason: 'No consta' } },
      'VERIFIED',
    ).find((s) => s.key === 'food');
    expect(rejected?.state).toBe('error');
    expect(rejected?.description).toContain('No consta');
  });
});
