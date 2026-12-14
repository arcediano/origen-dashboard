import { describe, it, expect } from 'vitest';
import { buildStep1Body } from '@/lib/api/onboarding';
import { hydrateOnboardingForm } from '@/lib/onboarding/hydrate';
import { INITIAL_FORM_DATA } from '@/lib/onboarding/types';

const base = { ...INITIAL_FORM_DATA.step1, street: 'Calle Mayor', streetNumber: '5', city: 'Sevilla', province: 'Sevilla', postalCode: '41001', categories: ['agricola'] };

describe('dirección de devoluciones en el paso 1', () => {
  it('misma que producción: se envía completa con el nombre del paquete', () => {
    const body = buildStep1Body({ ...base, returnContactName: ' Ana Pérez ', returnPhone: '600111222' });
    expect(body.returnAddress).toMatchObject({ street: 'Calle Mayor', postalCode: '41001', contactName: 'Ana Pérez', phone: '600111222' });
  });
  it('otra dirección: manda la indicada', () => {
    const body = buildStep1Body({
      ...base, returnContactName: 'Ana', returnAddressSameAsProduction: false,
      returnAddress: { street: 'Polígono 3', streetNumber: 'N2', city: 'Dos Hermanas', province: 'Sevilla', postalCode: '41700' },
    });
    expect(body.returnAddress).toMatchObject({ street: 'Polígono 3', city: 'Dos Hermanas', contactName: 'Ana' });
  });
  it('sin nombre de contacto no se envía (otras pantallas que reutilizan saveStep1 no la tocan)', () => {
    expect(buildStep1Body({ ...base, returnContactName: '' })).not.toHaveProperty('returnAddress');
  });
  it('al rehidratar, una devolución igual a producción se marca como «misma»; si difiere, se enseña aparte', () => {
    const loc = { street: 'Calle Mayor', streetNumber: '5', city: 'Sevilla', province: 'Sevilla', postalCode: '41001' };
    const same = hydrateOnboardingForm({ location: { ...loc, returnAddress: { ...loc, contactName: 'Ana', phone: null } } } as never, INITIAL_FORM_DATA);
    expect(same.step1.returnAddressSameAsProduction).toBe(true);
    expect(same.step1.returnContactName).toBe('Ana');
    const diff = hydrateOnboardingForm({ location: { ...loc, returnAddress: { ...loc, street: 'Polígono 3', contactName: 'Ana' } } } as never, INITIAL_FORM_DATA);
    expect(diff.step1.returnAddressSameAsProduction).toBe(false);
    expect(diff.step1.returnAddress?.street).toBe('Polígono 3');
  });
});
