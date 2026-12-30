import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ saveActivity: vi.fn(), declareRegistration: vi.fn() }));
vi.mock('@/lib/api/onboarding', () => ({ saveActivity: api.saveActivity, declareRegistration: api.declareRegistration }));

vi.mock('@arcediano/ux-library', async (orig) => (await import('../../../helpers/native-select-mock')).withNativeSelect(await orig<Record<string, unknown>>()));

import { ActivitySection } from '@/app/dashboard/profile/verification/ActivitySection';
import { RegistrationsPanel } from '@/app/dashboard/profile/verification/RegistrationsPanel';
import { buildVerificationSteps } from '@/app/dashboard/profile/verification/verification-utils';
import { selectableTypes, validateActivity } from '@/app/dashboard/profile/verification/activity-utils';
import type { ActivityView, RegistrationRequirementView, RequirementView, SellerVerificationView } from '@/lib/api/onboarding';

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

  it('ganadería: pide qué vende y envía la elección', async () => {
    const next = { status: 'IDENTITY_PENDING' } as SellerVerificationView;
    api.saveActivity.mockReset().mockResolvedValue(next);
    render(<ActivitySection activity={emptyActivity()} status="IDENTITY_PENDING" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByLabelText(/Crío animales/));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    expect(screen.getByRole('alert')).toHaveTextContent('qué vendes de tu ganadería');
    expect(api.saveActivity).not.toHaveBeenCalled();
    await userEvent.click(screen.getByLabelText(/Carne, lácteos o huevos envasados o transformados/));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    await waitFor(() =>
      expect(api.saveActivity).toHaveBeenCalledWith({ activities: ['GANADERIA'], premises: null, livestockProducts: 'PROCESSED', beekeepingPackaging: null, usesAnimalOrigin: null }),
    );
  });

  it('guarda la actividad con dónde elabora y muestra el resumen', async () => {
    const next = { status: 'IDENTITY_PENDING' } as SellerVerificationView;
    api.saveActivity.mockResolvedValue(next);
    const onSaved = vi.fn();
    render(<ActivitySection activity={emptyActivity()} status="IDENTITY_PENDING" onSaved={onSaved} />);
    await userEvent.click(screen.getByLabelText(/Elaboro o transformo alimentos/));
    await userEvent.click(screen.getByLabelText(/En mi vivienda/));
    await userEvent.click(screen.getByLabelText(/No, solo ingredientes vegetales/));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    await waitFor(() =>
      expect(api.saveActivity).toHaveBeenCalledWith({ activities: ['ELABORACION'], premises: 'HOME', livestockProducts: null, beekeepingPackaging: null, usesAnimalOrigin: false }),
    );
    expect(onSaved).toHaveBeenCalledWith(next);
  });

  it('apicultura sin elaboración: pide dónde envasa y envía la elección', async () => {
    api.saveActivity.mockReset().mockResolvedValue({ status: 'IDENTITY_PENDING' } as SellerVerificationView);
    render(<ActivitySection activity={emptyActivity()} status="IDENTITY_PENDING" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByLabelText(/Tengo colmenas/));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    expect(screen.getByRole('alert')).toHaveTextContent('dónde envasas la miel');
    expect(api.saveActivity).not.toHaveBeenCalled();
    await userEvent.click(screen.getByLabelText(/En mi explotación/));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    await waitFor(() =>
      expect(api.saveActivity).toHaveBeenCalledWith({ activities: ['APICULTURA'], premises: null, livestockProducts: null, beekeepingPackaging: 'OWN_FARM', usesAnimalOrigin: null }),
    );
  });

  it('elaboración: pide si usa origen animal y envía la elección', async () => {
    api.saveActivity.mockReset().mockResolvedValue({ status: 'IDENTITY_PENDING' } as SellerVerificationView);
    render(<ActivitySection activity={emptyActivity()} status="IDENTITY_PENDING" onSaved={vi.fn()} />);
    await userEvent.click(screen.getByLabelText(/Elaboro o transformo alimentos/));
    await userEvent.click(screen.getByLabelText(/En mi obrador/));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    expect(screen.getByRole('alert')).toHaveTextContent('carne, lácteos o huevos');
    await userEvent.click(screen.getByLabelText(/Sí, uso carne, lácteos o huevos/));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    await waitFor(() =>
      expect(api.saveActivity).toHaveBeenCalledWith({ activities: ['ELABORACION'], premises: 'OWN', livestockProducts: null, beekeepingPackaging: null, usesAnimalOrigin: true }),
    );
  });

  it('con actividad declarada muestra el resumen y los avisos, y avisa al cambiarla', async () => {
    const activity = emptyActivity({
      profile: { activities: ['ELABORACION'], premises: 'HOME', declaredAt: '2026-12-11' },
      notices: ['Los alimentos elaborados en una vivienda solo pueden repartirse a domicilio dentro de tu zona.'],
    });
    render(<ActivitySection activity={activity} status="VERIFIED" onSaved={vi.fn()} />);
    expect(screen.getByTestId('activity-summary')).toHaveTextContent('Elaboración — en mi vivienda');
    expect(screen.getByRole('list', { name: 'Avisos sobre tu actividad' })).toHaveTextContent('repartirse a domicilio');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar actividad' }));
    expect(screen.getByRole('note')).toHaveTextContent('podrías dejar de poder vender');
  });

  it('ya no ofrece vender productos de otros, vender a empresas ni elaborar por terceros; sí la cosmética natural', async () => {
    api.saveActivity.mockResolvedValue({ status: 'IDENTITY_PENDING' } as SellerVerificationView);
    render(<ActivitySection activity={emptyActivity()} status="IDENTITY_PENDING" onSaved={vi.fn()} />);
    expect(screen.queryByLabelText(/elaborados por otros/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/tiendas, restaurantes/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Elaboro o transformo alimentos/));
    expect(screen.queryByLabelText(/otra empresa para mí/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Elaboro cosmética natural/));
    await userEvent.click(screen.getByLabelText(/En mi obrador/));
    await userEvent.click(screen.getByLabelText(/No, solo ingredientes vegetales/));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }));
    await waitFor(() =>
      expect(api.saveActivity).toHaveBeenCalledWith({ activities: ['ELABORACION', 'COSMETICA'], premises: 'OWN', livestockProducts: null, beekeepingPackaging: null, usesAnimalOrigin: false }),
    );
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
    await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(screen.getByRole('note')).toHaveTextContent('dejarás de poder vender');
  });
});

describe('utilidades y pasos', () => {
  it('validateActivity y selectableTypes', () => {
    expect(validateActivity({ activities: [], premises: null })).toMatch(/al menos una/);
    expect(validateActivity({ activities: ['ELABORACION'], premises: null })).toMatch(/dónde/);
    expect(validateActivity({ activities: ['CULTIVO'], premises: null })).toBeNull();
    expect(validateActivity({ activities: ['GANADERIA'], premises: null })).toMatch(/qué vendes/);
    expect(validateActivity({ activities: ['GANADERIA'], premises: null, livestockProducts: 'PROCESSED', beekeepingPackaging: null, usesAnimalOrigin: null })).toBeNull();
    const req = { ...regaReq, acceptedTypes: ['MINORISTA_AUTONOMICO', 'REGISTRO_AUTONOMICO'] } as RegistrationRequirementView;
    expect(selectableTypes(req, [])).toEqual(['MINORISTA_AUTONOMICO']);
    expect(selectableTypes(req, [{ type: 'REGISTRO_AUTONOMICO' } as never])).toEqual(['MINORISTA_AUTONOMICO', 'REGISTRO_AUTONOMICO']);
  });

  it('los pasos obligatorios son solo los necesarios y en orden: actividad, registro, censal, declaración y cobros', () => {
    const base = { status: 'IDENTITY_PENDING' as const, taxIdStatus: 'NIF_VALID' as const };
    const none = buildVerificationSteps(base, emptyActivity(), 'NOT_CONNECTED');
    expect(none.map((s) => s.key)).toEqual(['activity', 'censal', 'declaration', 'payments']);
    expect(none.find((s) => s.key === 'activity')?.action?.href).toBe('#activity');
    const censalReq = { kind: 'DOCUMENT', code: 'DOC_CENSAL', mandatory: true, title: 'c', description: '', legalBasis: '', whereToGet: [], documentType: 'CENSAL_AEAT', status: 'MISSING', verified: false } as RequirementView;
    const withProfile = buildVerificationSteps(
      base,
      emptyActivity({
        profile: { activities: ['CULTIVO'], premises: null, declaredAt: '2026-12-11' },
        requirements: [regaReq, censalReq],
      }),
      'NOT_CONNECTED',
    );
    expect(withProfile.map((s) => s.key)).toEqual(['activity', 'registrations', 'censal', 'declaration', 'payments']);
    expect(withProfile.find((s) => s.key === 'activity')?.state).toBe('done');
    expect(withProfile.find((s) => s.key === 'registrations')?.state).toBe('todo');
    expect(withProfile.find((s) => s.key === 'censal')?.state).toBe('todo');
    // Jamás se pide el NIF/CIF ni el DNI como paso.
    expect(withProfile.some((s) => /DNI|NIF|CIF/.test(s.title))).toBe(false);
  });

  it('lo ya aportado y pendiente de revisión cuenta como «en revisión», no como tarea del productor', () => {
    const base = { status: 'IDENTITY_PENDING' as const, taxIdStatus: 'NIF_VALID' as const, declaration: { accepted: true } as never };
    const steps = buildVerificationSteps(
      base,
      emptyActivity({
        profile: { activities: ['CULTIVO'], premises: null, declaredAt: '2026-12-11' },
        requirements: [
          { ...regaReq, status: 'PENDING' },
          { kind: 'DOCUMENT', code: 'DOC_CENSAL', mandatory: true, title: 'c', description: '', legalBasis: '', whereToGet: [], documentType: 'CENSAL_AEAT', status: 'PENDING', verified: false },
        ],
      }),
      'PENDING_VERIFICATION',
    );
    expect(steps.map((s) => s.state)).toEqual(['done', 'waiting', 'waiting', 'done', 'waiting']);
    expect(steps.every((s) => !s.action)).toBe(true);
  });

  it('un NIF/CIF inválido solo aparece como paso para corregirlo', () => {
    const steps = buildVerificationSteps({ status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_INVALID' }, emptyActivity());
    expect(steps[0]).toMatchObject({ key: 'fiscal', state: 'error' });
    expect(steps[0].action?.href).toBe('/dashboard/profile/business');
  });
});
