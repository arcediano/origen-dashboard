import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ declare: vi.fn(), verification: vi.fn() }));
vi.mock('@/lib/api/onboarding', () => ({ declareFoodRegistry: api.declare, getMyVerification: api.verification }));
vi.mock('@/lib/api/producers', () => ({ getProducerProfile: vi.fn().mockResolvedValue({ data: null }) }));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));

import { FoodRegistryForm, describeSubmission, lastSubmissionDate } from '@/app/dashboard/profile/verification/FoodRegistryForm';
import { OnboardingDone, foodRegistryItem } from '@/components/features/onboarding/components/OnboardingDone';
import { buildPublishChecklist } from '@/lib/onboarding/publish-checklist';

import type { SellerVerificationView } from '@/lib/api/onboarding';

const view = (food: Record<string, unknown>): SellerVerificationView => ({
  status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID', statusReason: null, verifiedAt: null,
  foodRegistry: { status: 'NOT_PROVIDED', type: null, number: null, note: null, reason: null, ...food } as SellerVerificationView['foodRegistry'], timeline: [],
} as SellerVerificationView);

describe('Registro sanitario (formulario)', () => {
  beforeEach(() => { api.declare.mockReset(); });

  it('sin enviar: deja claro que es obligatorio para vender y valida con mensajes asociados al campo', async () => {
    render(<FoodRegistryForm current={view({}).foodRegistry} onSaved={vi.fn()} />);
    expect(screen.getByText('Obligatorio para vender')).toBeInTheDocument();
    expect(screen.getByText(/no se mostrarán en la web/)).toBeInTheDocument();
    const field = screen.getByLabelText(/Número de registro/);
    await userEvent.type(field, '12');
    await userEvent.tab();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field.getAttribute('aria-describedby')).toContain('food-field-error');
    expect(screen.getByRole('alert')).toHaveTextContent('al menos 4 caracteres');
    expect(api.declare).not.toHaveBeenCalled();
  });

  it('tras enviar muestra lo enviado y permite corregirlo mientras está en revisión', async () => {
    const onSaved = vi.fn();
    const sent = view({ status: 'PENDING', type: 'RGSEAA', number: '12.012345/B' });
    api.declare.mockResolvedValue(sent);
    const { rerender } = render(<FoodRegistryForm current={view({}).foodRegistry} onSaved={onSaved} />);
    await userEvent.type(screen.getByLabelText(/Número de registro/), '12.012345/B');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar registro' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(sent));
    rerender(<FoodRegistryForm current={sent.foodRegistry} timeline={[{ id: '1', label: 'Registro sanitario', result: 'INFO', toStatus: null, reason: 'Declarado RGSEAA 12.012345/B', createdAt: '2026-12-03T10:00:00.000Z' }]} onSaved={onSaved} />);
    const summary = await screen.findByTestId('food-registry-summary');
    expect(summary).toHaveTextContent('Lo que has enviado');
    expect(summary).toHaveTextContent('12.012345/B');
    expect(summary).toHaveTextContent('En revisión');
    await userEvent.click(screen.getByRole('button', { name: 'Corregir datos' }));
    expect(screen.getByLabelText(/Número de registro/)).toHaveValue('12.012345/B');
  });

  it('cambiar un registro verificado avisa de que se deja de poder vender', async () => {
    render(<FoodRegistryForm current={view({ status: 'VERIFIED', type: 'REGA', number: 'ES1234567' }).foodRegistry} onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar registro' }));
    expect(screen.getByRole('note')).toHaveTextContent('dejarás de poder vender');
    expect(screen.getByRole('button', { name: 'Guardar y volver a verificar' })).toBeInTheDocument();
  });

  it('rechazado: enseña el motivo y ofrece reenviar', () => {
    render(<FoodRegistryForm current={view({ status: 'REJECTED', type: 'RGSEAA', number: '1234', reason: 'No consta en el registro' }).foodRegistry} onSaved={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('No consta en el registro');
    expect(screen.getByRole('button', { name: 'Corregir y reenviar' })).toBeInTheDocument();
  });

  it('describe lo enviado (exención vs número) y saca la fecha del último envío', () => {
    expect(describeSubmission(view({ type: 'EXEMPT', note: 'Fruta sin transformar' }).foodRegistry)).toMatchObject({ typeLabel: 'Estoy exento', detailLabel: 'Motivo de la exención', detail: 'Fruta sin transformar' });
    expect(lastSubmissionDate([
      { id: 'a', label: 'Registro sanitario', result: 'INFO', toStatus: null, reason: 'Declarado REGA 1', createdAt: '2026-12-01T10:00:00.000Z' },
      { id: 'b', label: 'Registro sanitario', result: 'OK', toStatus: null, reason: null, createdAt: '2026-12-05T10:00:00.000Z' },
      { id: 'c', label: 'Registro sanitario', result: 'INFO', toStatus: null, reason: 'Declarado REGA 2', createdAt: '2026-12-03T10:00:00.000Z' },
    ])).toBe('2026-12-03T10:00:00.000Z');
  });
});

describe('Fin del onboarding', () => {
  beforeEach(() => { api.verification.mockReset(); });
  const readiness = (blockers: string[]) => ({ canSubmitProducts: false, blockers } as never);

  it('avisa de que la tienda NO es visible y pide el registro sanitario aunque readiness no lo mencione todavía', async () => {
    api.verification.mockResolvedValue(view({}));
    render(<OnboardingDone readiness={readiness(['STRIPE_NOT_CONNECTED', 'VERIFICATION_NOT_COMPLETE:IDENTITY_PENDING'])} />);
    expect(await screen.findByTestId('not-visible-warning')).toHaveTextContent('no aparecerán en la web');
    expect(screen.getByText(/registro sanitario alimentario \(obligatorio para vender\)/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Indicar registro sanitario/ })).toHaveAttribute('href', '/dashboard/profile/verification#food-registry');
    expect(screen.getByRole('link', { name: /Ver mi verificación/ })).toHaveAttribute('href', '/dashboard/profile/verification');
  });

  it('no dice que todo está listo mientras se carga la verificación, ni duplica el registro si readiness ya lo pide', async () => {
    api.verification.mockResolvedValue(view({}));
    render(<OnboardingDone readiness={readiness(['VERIFICATION_NOT_COMPLETE:FOOD_PENDING'])} />);
    expect(screen.queryByText(/Tu tienda cumple todos los requisitos/)).not.toBeInTheDocument();
    await screen.findByTestId('not-visible-warning');
    // La primera lista es «Qué falta para vender»; la de «Cómo destacar en Productores» va después.
    const items = within(screen.getAllByRole('list')[0]).getAllByRole('listitem');
    expect(items.filter((li) => /registro sanitario/i.test(li.textContent ?? ''))).toHaveLength(1);
  });

  it('con todo en orden no muestra el aviso', async () => {
    api.verification.mockResolvedValue(view({ status: 'VERIFIED', type: 'RGSEAA', number: '1234' }));
    render(<OnboardingDone readiness={readiness([])} />);
    expect(await screen.findByText(/Tu tienda cumple todos los requisitos/)).toBeInTheDocument();
    expect(screen.queryByTestId('not-visible-warning')).not.toBeInTheDocument();
  });

  it('el enlace del bloqueo FOOD_PENDING va al formulario, no a «Mi negocio»', () => {
    expect(buildPublishChecklist(['VERIFICATION_NOT_COMPLETE:FOOD_PENDING'])[0]).toMatchObject({ href: '/dashboard/profile/verification#food-registry' });
    expect(foodRegistryItem(view({ status: 'PENDING', type: 'REGA', number: '123456' }) as never)).toBeNull();
  });
});
