import { describe, expect, it } from 'vitest';
import { buildVerificationSteps, getVerificationSummary, splitVerificationSteps } from './verification-utils';
import type { ActivityView } from '@/lib/api/onboarding';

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

describe('coherencia con los requisitos nuevos', () => {
  const view = (profile: Record<string, unknown> | null, requirements: unknown[] = []): ActivityView =>
    ({ profile: profile && { declaredAt: '2026-01-01', premises: null, ...profile }, requirements, notices: [], localDeliveryOnly: false, missingRegistrations: [], registrations: [] }) as unknown as ActivityView;

  it('perfil anterior sin el dato nuevo: el paso de actividad vuelve a pendiente con «Completar»', () => {
    const steps = buildVerificationSteps({ status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID' }, view({ activities: ['GANADERIA'] }));
    const a = steps.find((x) => x.key === 'activity')!;
    expect(a.state).toBe('todo');
    expect(a.action?.label).toBe('Completar');
    expect(a.optional).toBeUndefined();
  });

  it('el mismo caso en un productor ya habilitado es opcional: no cuenta como paso obligatorio', () => {
    const steps = buildVerificationSteps({ status: 'VERIFIED', taxIdStatus: 'NIF_VERIFIED' }, view({ activities: ['APICULTURA'] }));
    const a = steps.find((x) => x.key === 'activity')!;
    expect(a.state).toBe('todo');
    expect(a.optional).toBe(true);
  });

  it('perfil completo: actividad hecha', () => {
    const steps = buildVerificationSteps(
      { status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID' },
      view({ activities: ['GANADERIA'], livestockProducts: 'PRIMARY' }),
    );
    expect(steps.find((x) => x.key === 'activity')!.state).toBe('done');
  });

  it('el establecimiento autorizado no obligatorio sale como paso opcional y no se destaca antes que los obligatorios', () => {
    const req = { kind: 'REGISTRATION', code: 'REG_ESTABLECIMIENTO_AUTORIZADO', mandatory: false, status: 'MISSING' };
    const steps = buildVerificationSteps(
      { status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID' },
      view({ activities: ['GANADERIA'], livestockProducts: 'PROCESSED' }, [req]),
    );
    const opt = steps.find((x) => x.optional);
    expect(opt?.title).toBe('Para vender carnes y lácteos');
    expect(opt?.state).toBe('todo');
    expect(splitVerificationSteps(steps).next?.optional).toBeUndefined();
  });
});
