import { describe, it, expect } from 'vitest';
import { buildVisibilityAlert, getBlockerAction, mapBlockerToText } from '@/lib/readiness-blockers';

describe('mapBlockerToText — documentos', () => {
  it('un CIF pendiente de validación se explica como tal', () => {
    expect(mapBlockerToText('DOCUMENT_PENDING:CIF')).toMatch(/pendiente de validación/);
  });
});

describe('mapBlockerToText — estado de pago de Stripe', () => {
  it('sin estado de pago mantiene el texto de conectar la cuenta', () => {
    expect(mapBlockerToText('STRIPE_NOT_CONNECTED')).toMatch(/Conecta tu cuenta de pagos/);
  });

  it('con la cuenta en validación explica que Stripe la está validando (no «pausada»)', () => {
    const text = mapBlockerToText('STRIPE_NOT_CONNECTED', 'PENDING_VERIFICATION');
    expect(text).toMatch(/Stripe está validando/);
    expect(text).not.toMatch(/pausad|Conecta/i);
  });

  it('distingue información pendiente y restricción real', () => {
    expect(mapBlockerToText('STRIPE_NOT_CONNECTED', 'ACTION_REQUIRED')).toMatch(/más información/);
    expect(mapBlockerToText('STRIPE_NOT_CONNECTED', 'RESTRICTED')).toMatch(/restringido/);
  });

  it('el estado de pago no afecta a otros bloqueos', () => {
    expect(mapBlockerToText('MISSING_LOGO', 'PENDING_VERIFICATION')).toBe('Sube el logo de tu negocio');
  });
});

describe('buildVisibilityAlert', () => {
  const base = { canSubmitProducts: false, payment: { status: 'NOT_STARTED' } };

  it('no hay alerta si el perfil es visible o aún no hay informe', () => {
    expect(buildVisibilityAlert({ ...base, canSubmitProducts: true, blockers: [] })).toBeNull();
    expect(buildVisibilityAlert(null)).toBeNull();
    expect(buildVisibilityAlert(undefined)).toBeNull();
  });

  it('con datos que faltan, avisa de que no es visible, lista los motivos y lleva al perfil comercial', () => {
    const alert = buildVisibilityAlert({ ...base, blockers: ['MISSING_LOGO', 'MISSING_DELIVERY_OPTION'] });
    expect(alert).toMatchObject({
      id: 'profile-not-visible',
      type: 'error',
      title: 'Tu perfil no es visible para los compradores',
      dismissible: false,
      action: { href: '/dashboard/profile/business' },
    });
    expect(alert!.description).toContain('Sube el logo de tu negocio');
    expect(alert!.description).toContain('Añade al menos un método de envío activo');
  });

  it('si solo falta Stripe, lleva a los cobros y usa el texto del estado real de la cuenta', () => {
    const alert = buildVisibilityAlert({
      canSubmitProducts: false,
      blockers: ['STRIPE_NOT_CONNECTED'],
      payment: { status: 'PENDING_VERIFICATION' },
    });
    expect(alert!.action).toEqual({ label: 'Revisar cobros', href: '/dashboard/settings/payout-account' });
    expect(alert!.description).toContain('Stripe está validando tu cuenta de cobro');
  });

  it('si el motivo es la revisión del equipo, avisa sin enlace (no depende del productor)', () => {
    const alert = buildVisibilityAlert({ ...base, blockers: ['STATUS_NOT_ACTIVE:PENDING_VERIFICATION'] });
    expect(alert!.type).toBe('warning');
    expect(alert!.action).toBeUndefined();
    expect(alert!.description).toContain('pendiente de revisión por nuestro equipo');
  });

  it('muestra como mucho 3 motivos e indica cuántos más hay', () => {
    const alert = buildVisibilityAlert({
      ...base,
      blockers: ['MISSING_LOGO', 'MISSING_TAX_ID', 'MISSING_LOCATION', 'MISSING_CATEGORIES', 'MISSING_ENTITY_TYPE'],
    });
    expect(alert!.description).toContain('y 2 más');
    expect(alert!.description).not.toContain('Tipo de entidad requerido');
  });
});

describe('getBlockerAction — dónde se resuelve cada motivo', () => {
  it('los datos del negocio llevan a su pestaña de Mi negocio', () => {
    expect(getBlockerAction('MISSING_TAX_ID')).toMatchObject({ tab: 'datos' });
    expect(getBlockerAction('MISSING_LOCATION')).toMatchObject({ tab: 'direcciones' });
    expect(getBlockerAction('MISSING_TAGLINE')).toMatchObject({ tab: 'tienda' });
  });

  it('envíos, pagos y documentación tienen su ruta', () => {
    expect(getBlockerAction('MISSING_DELIVERY_OPTION')?.href).toBe('/dashboard/settings/shipping');
    expect(getBlockerAction('MISSING_RETURN_ADDRESS')?.href).toBe('/dashboard/profile/business?tab=addresses');
    expect(getBlockerAction('STRIPE_PAYOUTS_DISABLED')?.href).toBe('/dashboard/settings/payout-account');
    expect(getBlockerAction('DOCUMENT_MISSING:CIF')?.href).toContain('/dashboard/profile/verification');
    expect(getBlockerAction('VERIFICATION_NOT_COMPLETE:FOOD_PENDING')?.href).toBe('/dashboard/profile/verification');
  });

  it('lo que depende del equipo no ofrece acción', () => {
    expect(getBlockerAction('STATUS_NOT_ACTIVE:PENDING_VERIFICATION')).toBeNull();
    expect(getBlockerAction('VERIFICATION_NOT_COMPLETE:REJECTED')).toBeNull();
  });

  it('el bloqueo de transferencias a banco tiene texto propio', () => {
    expect(mapBlockerToText('STRIPE_PAYOUTS_DISABLED')).toMatch(/transferir tus ventas a tu banco/);
  });
});
