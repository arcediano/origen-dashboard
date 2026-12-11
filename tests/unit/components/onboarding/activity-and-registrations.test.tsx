import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ saveActivity: vi.fn(), declareRegistration: vi.fn() }));
vi.mock('@/lib/api/onboarding', () => ({ saveActivity: api.saveActivity, declareRegistration: api.declareRegistration }));

import { ActivitySection } from '@/app/dashboard/profile/verification/ActivitySection';
import { RegistrationsPanel } from '@/app/dashboard/profile/verification/RegistrationsPanel';
import { activityItem } from '@/components/features/onboarding/components/OnboardingDone';
import { buildVerificationSteps } from '@/app/dashboard/profile/verification/verification-utils';
import { selectableTypes, validateActivity } from '@/app/dashboard/profile/verification/activity-utils';
import type { ActivityView, RegistrationRequirementView, SellerVerificationView } from '@/lib/api/onboarding';

const emptyActivity = (over: Partial<ActivityView> = {}): ActivityView => ({
  profile: null, requirements: [], notices: [], localDeliveryOnly: false, missingRegistrations: [], registrations: [], ...over,
});

const regaReq: RegistrationRequirementView = {
  kind: 'REGISTRATION', code: 'REG_REGA', mandatory: true, title: 'Registro de tu explotación apícola (REGA)',
  description: 'Las colmenas se inscriben en el REGA.', acceptedTypes: ['REGA'], legalBasis: 'Real Decreto 209/2002',
  whereToGet: [{ label: 'Buscador REGA', url: 'https://www.mapa.gob.es/sitran' }], status: 'MISSING', verified: false,
};

describe('Tu actividad (formulario)', () => {
  beforeEach(() => api.saveActivity.mockReset());

  it('exige al menos una actividad y, si elabora, dónde', async () => {
    render(<ActivitySection activity={emptyActivity()} status="IDENTITY_PENDING" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    expect(screen.getByRole('alert')).toHaveTextContent('al menos una actividad');
    await userEvent.click(screen.getByLabelText(/Elaboro o transformo alimentos/));
    expect(screen.getByText('¿Dónde elaboras?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    expect(screen.getByRole('alert')).toHaveTextContent('dónde elaboras');
    expect(api.saveActivity).not.toHaveBeenCalled();
  });

  it('guarda la actividad con dónde elabora y si vende a empresas, y muestra el resumen', async () => {
    const next = { status: 'IDENTITY_PENDING' } as SellerVerificationView;
    api.saveActivity.mockResolvedValue(next);
    const onSaved = vi.fn();
    render(<ActivitySection activity={emptyActivity()} status="IDENTITY_PENDING" onSaved={onSaved} />);
    await userEvent.click(screen.getByLabelText(/Elaboro o transformo alimentos/));
    await userEvent.click(screen.getByLabelText(/En mi vivienda/));
    await userEvent.click(screen.getByLabelText(/También vendo a tiendas/));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    await waitFor(() =>
      expect(api.saveActivity).toHaveBeenCalledWith({ activities: ['ELABORACION'], premises: 'HOME', sellsToBusinesses: true }),
    );
    expect(onSaved).toHaveBeenCalledWith(next);
  });

  it('con actividad declarada muestra el resumen y los avisos, y avisa al cambiarla', async () => {
    const activity = emptyActivity({
      profile: { activities: ['ELABORACION'], premises: 'HOME', sellsToBusinesses: false, declaredAt: '2026-12-11' },
      notices: ['Los alimentos elaborados en una vivienda solo pueden repartirse a domicilio dentro de tu zona.'],
    });
    render(<ActivitySection activity={activity} status="VERIFIED" onSaved={vi.fn()} />);
    expect(screen.getByTestId('activity-summary')).toHaveTextContent('Elaboración — en mi vivienda');
    expect(screen.getByRole('list', { name: 'Avisos sobre tu actividad' })).toHaveTextContent('repartirse a domicilio');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar actividad' }));
    expect(screen.getByRole('note')).toHaveTextContent('podrías dejar de poder vender');
  });

  it('un productor ya verificado sin actividad recibe el aviso de revisión antes de declararla', () => {
    render(<ActivitySection activity={emptyActivity()} status="VERIFIED" onSaved={vi.fn()} />);
    expect(screen.getByRole('note')).toHaveTextContent('ya estás verificado');
  });
});

describe('Registros de tu actividad', () => {
  beforeEach(() => api.declareRegistration.mockReset());

  it('muestra el requisito con su base legal y dónde conseguirlo, y envía el registro', async () => {
    const next = { status: 'FOOD_PENDING' } as SellerVerificationView;
    api.declareRegistration.mockResolvedValue(next);
    const onSaved = vi.fn();
    render(<RegistrationsPanel activity={emptyActivity({ requirements: [regaReq] })} onSaved={onSaved} />);
    const card = screen.getByTestId('registration-requirement-REG_REGA');
    expect(card).toHaveTextContent('Real Decreto 209/2002');
    expect(within(card).getByRole('link', { name: /Buscador REGA/ })).toHaveAttribute('href', 'https://www.mapa.gob.es/sitran');
    await userEvent.type(within(card).getByLabelText(/Número de registro/), 'ES300130000123');
    await userEvent.click(within(card).getByRole('button', { name: 'Enviar registro' }));
    await waitFor(() => expect(api.declareRegistration).toHaveBeenCalledWith({ type: 'REGA', number: 'ES300130000123' }));
    expect(onSaved).toHaveBeenCalledWith(next);
  });

  it('con varios tipos aceptados deja elegir (sin ofrecer el valor histórico) y valida el número', async () => {
    const minorista: RegistrationRequirementView = {
      ...regaReq, code: 'REG_MINORISTA', title: 'Registro autonómico de comercio minorista',
      acceptedTypes: ['MINORISTA_AUTONOMICO', 'REGISTRO_AUTONOMICO', 'RGSEAA'],
    };
    render(<RegistrationsPanel activity={emptyActivity({ requirements: [minorista] })} onSaved={vi.fn()} />);
    const select = screen.getByLabelText('Tipo de registro');
    expect(within(select).queryByText(/Registro sanitario autonómico/)).not.toBeInTheDocument();
    expect(within(select).getAllByRole('option')).toHaveLength(2);
    await userEvent.type(screen.getByLabelText(/Número de registro/), '12');
    await userEvent.tab();
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el número');
    expect(api.declareRegistration).not.toHaveBeenCalled();
  });

  it('un registro rechazado muestra el motivo y permite reenviarlo; uno verificado avisa al cambiarlo', async () => {
    const rejected: RegistrationRequirementView = { ...regaReq, status: 'REJECTED' };
    const { unmount } = render(
      <RegistrationsPanel
        activity={emptyActivity({ requirements: [rejected], registrations: [{ id: 'r', type: 'REGA', number: 'ES1', note: null, status: 'REJECTED', reason: 'No figura en el REGA', verifiedAt: null, createdAt: '2026-12-11' }] })}
        onSaved={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('No figura en el REGA');
    expect(screen.getByLabelText(/Número de registro/)).toBeInTheDocument();
    unmount();
    const verified: RegistrationRequirementView = { ...regaReq, status: 'VERIFIED', verified: true };
    render(
      <RegistrationsPanel
        activity={emptyActivity({ requirements: [verified], registrations: [{ id: 'r', type: 'REGA', number: 'ES300130000123', note: null, status: 'VERIFIED', reason: null, verifiedAt: '2026-12-11', createdAt: '2026-12-11' }] })}
        onSaved={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar registro' }));
    expect(screen.getByRole('note')).toHaveTextContent('dejarás de poder vender');
  });
});

describe('utilidades y pasos', () => {
  it('validateActivity y selectableTypes', () => {
    expect(validateActivity({ activities: [], premises: null, sellsToBusinesses: false })).toMatch(/al menos una/);
    expect(validateActivity({ activities: ['ELABORACION'], premises: null, sellsToBusinesses: false })).toMatch(/dónde/);
    expect(validateActivity({ activities: ['CULTIVO'], premises: null, sellsToBusinesses: false })).toBeNull();
    const req = { ...regaReq, acceptedTypes: ['MINORISTA_AUTONOMICO', 'REGISTRO_AUTONOMICO'] } as RegistrationRequirementView;
    expect(selectableTypes(req, [])).toEqual(['MINORISTA_AUTONOMICO']);
    expect(selectableTypes(req, [{ type: 'REGISTRO_AUTONOMICO' } as never])).toEqual(['MINORISTA_AUTONOMICO', 'REGISTRO_AUTONOMICO']);
  });

  it('sin actividad el primer paso pendiente es indicarla; con actividad aparece el certificado censal', () => {
    const base = { status: 'IDENTITY_PENDING' as const, taxIdStatus: 'NIF_VALID' as const };
    const none = buildVerificationSteps(base, 'VERIFIED', emptyActivity());
    expect(none.map((s) => s.key)).toEqual(['fiscal', 'activity', 'document', 'food', 'review']);
    expect(none.find((s) => s.key === 'activity')?.action?.href).toBe('#activity');
    const withProfile = buildVerificationSteps(
      base, 'VERIFIED',
      emptyActivity({
        profile: { activities: ['CULTIVO'], premises: null, sellsToBusinesses: false, declaredAt: '2026-12-11' },
        requirements: [{ kind: 'DOCUMENT', code: 'DOC_CENSAL', mandatory: true, title: 'c', description: '', legalBasis: '', whereToGet: [], documentType: 'CENSAL_AEAT', status: 'MISSING', verified: false }],
      }),
    );
    expect(withProfile.map((s) => s.key)).toEqual(['fiscal', 'activity', 'document', 'censal', 'food', 'review']);
    expect(withProfile.find((s) => s.key === 'censal')?.state).toBe('todo');
  });

  it('la lista de «qué falta» pide la actividad solo si el backend la ofrece y aún no está declarada', () => {
    expect(activityItem(undefined)).toBeNull();
    expect(activityItem({ status: 'IDENTITY_PENDING' } as SellerVerificationView)).toBeNull();
    const pending = activityItem({ activity: emptyActivity() } as SellerVerificationView);
    expect(pending?.href).toBe('/dashboard/profile/verification#activity');
    expect(activityItem({ activity: emptyActivity({ profile: { activities: ['CULTIVO'], premises: null, sellsToBusinesses: false, declaredAt: '' } }) } as SellerVerificationView)).toBeNull();
  });
});
