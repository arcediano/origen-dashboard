import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({
  getProducerProfile: vi.fn(),
  updateProducerProfile: vi.fn(),
  getMyReadiness: vi.fn(),
  push: vi.fn(),
}));
vi.mock('@/lib/api/producers', () => ({ getProducerProfile: api.getProducerProfile, updateProducerProfile: api.updateProducerProfile }));
vi.mock('@/lib/api/onboarding', () => ({ getMyReadiness: api.getMyReadiness }));
vi.mock('@/lib/api/media', () => ({ uploadFile: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: api.push }), usePathname: () => '/dashboard/profile/business' }));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/app/dashboard/components/PageHeader', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock('@/app/dashboard/profile/components/ProfileAiReviewButton', () => ({ ProfileAiReviewButton: () => null }));
vi.mock('@/app/dashboard/profile/components/ProfileImageManager', () => ({ ProfileImageManager: () => null }));
vi.mock('@/components/shared/mobile/HideBottomTabBar', () => ({ HideBottomTabBar: () => null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { firstName: 'Ana', lastName: 'López', phone: '600' } }) }));
vi.mock('@/contexts/ReadinessContext', () => ({ useReadiness: () => ({ readiness: null, isLoading: false }) }));

import BusinessInfoPage from '@/app/dashboard/profile/business/page';

const ok = { passed: true };
const readiness = (blockers: string[] = []) => ({
  canSubmitProducts: blockers.length === 0,
  producerStatus: 'ACTIVE',
  profileChecks: { taxId: ok, businessName: ok, entityType: ok, categories: ok, location: ok, logo: ok, deliveryOption: ok, stripeConnected: ok },
  documentChecks: {},
  payment: {},
  blockers,
});

const profile = {
  fiscal: { businessName: 'Quesos', legalName: 'Quesos SL', taxId: 'B1', categories: ['ganadero'], entityType: 'sl', businessPhone: '600' },
  location: { street: 'Calle Mayor', streetNumber: '1', city: 'Santillana', province: 'Cantabria', postalCode: '39330', foundedYear: 1998, teamSize: '3-5' },
  story: { businessName: 'Quesos del Valle', tagline: 'Queso artesano', description: null, values: [] },
  visual: { logoUrl: null, bannerUrl: null, logoKey: null, bannerKey: null },
};

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, '', '/dashboard/profile/business');
  api.getProducerProfile.mockResolvedValue({ success: true, data: profile });
  api.getMyReadiness.mockResolvedValue(readiness());
});

async function open(tab?: string) {
  if (tab) window.history.replaceState(null, '', `/dashboard/profile/business?tab=${tab}`);
  render(<BusinessInfoPage />);
  await screen.findByText('Identidad del negocio');
}

describe('Perfil · pasos de «Tu negocio»', () => {
  it('muestra un solo paso con su cabecera y «Guardar y continuar», sin modo edición', async () => {
    await open();
    expect(screen.getByTestId('profile-step-header')).toHaveTextContent(/Paso 2 de 5/);
    expect(screen.getByTestId('profile-step-header')).toHaveTextContent('Tu negocio');
    expect(screen.queryByRole('button', { name: /Editar información del negocio/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Guardar y continuar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Atrás' })).toBeInTheDocument();
    expect(screen.getByText('Identidad del negocio').closest('.hidden')).toBeNull();
    expect(screen.getByText('Dirección productiva').closest('.hidden')).not.toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('el parámetro «tab» abre el paso correspondiente (enlaces de avisos antiguos)', async () => {
    await open('direcciones');
    expect(screen.getByTestId('profile-step-header')).toHaveTextContent('Dónde estás');
    expect(screen.getByText('Dirección productiva').closest('.hidden')).toBeNull();
    expect(screen.getByText('Identidad del negocio').closest('.hidden')).not.toBeNull();
  });

  it('«Atrás» desde el primer paso de negocio lleva a «Tú»', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(api.push).toHaveBeenCalledWith('/dashboard/profile/personal');
  });

  it('las categorías (paso «Tu tienda») se muestran con su nombre, no con su identificador', async () => {
    await open('tienda');
    expect(screen.getAllByText('Productor Ganadero').length).toBeGreaterThan(0);
    expect(screen.queryByText('ganadero')).toBeNull();
  });

  it('los campos van en una columna en móvil y se reparten desde «sm»', async () => {
    await open();
    const grid = screen.getByLabelText('Razón social').closest('.grid');
    expect(grid?.className).toContain('grid-cols-1');
    expect(grid?.className).toContain('sm:grid-cols-2');
  });

  it('el asistente de IA solo aparece en «Tu tienda» y va plegado si el perfil ya tiene contenido', async () => {
    await open();
    expect(screen.queryByTestId('ai-assistant-details')).toBeNull();
    window.history.replaceState(null, '', '/dashboard/profile/business?tab=tienda');
    document.body.innerHTML = '';
    await open('tienda');
    const details = screen.getByTestId('ai-assistant-details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
  });

  it('con errores del paso no guarda y avisa; sin ellos guarda y pasa al siguiente paso', async () => {
    api.updateProducerProfile.mockResolvedValue({ success: true, data: profile });
    await open();

    fireEvent.change(screen.getByLabelText(/Nombre comercial/), { target: { value: 'ab' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y continuar' }));
    expect(await screen.findByText(/Hay campos con errores/)).toBeInTheDocument();
    expect(api.updateProducerProfile).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Nombre comercial/), { target: { value: 'Quesos del Valle' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y continuar' }));
    await waitFor(() => expect(api.updateProducerProfile).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId('profile-step-header')).toHaveTextContent('Dónde estás'));
    expect(screen.getByText('Dirección productiva').closest('.hidden')).toBeNull();
  });

  it('un dato pendiente de otro paso (el eslogan) no impide continuar desde «Tu negocio»', async () => {
    api.updateProducerProfile.mockResolvedValue({ success: true, data: profile });
    api.getProducerProfile.mockResolvedValue({ success: true, data: { ...profile, story: { ...profile.story, tagline: '' } } });
    await open();
    fireEvent.change(screen.getByLabelText(/Nombre comercial/), { target: { value: 'Quesos del Valle 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y continuar' }));
    await waitFor(() => expect(api.updateProducerProfile).toHaveBeenCalledTimes(1));
  });

  it('en «Tu tienda» el eslogan sí es obligatorio, y al guardar se pasa a Documentación', async () => {
    api.updateProducerProfile.mockResolvedValue({ success: true, data: profile });
    api.getProducerProfile.mockResolvedValue({ success: true, data: { ...profile, story: { ...profile.story, tagline: '' } } });
    await open('tienda');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y continuar' }));
    expect(await screen.findByText(/Hay campos con errores/)).toBeInTheDocument();
    expect(api.updateProducerProfile).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Eslogan/), { target: { value: 'Queso artesano de Cantabria' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y continuar' }));
    await waitFor(() => expect(api.push).toHaveBeenCalledWith('/dashboard/profile/verification'));
  });

  it('si el perfil no carga, lo dice', async () => {
    api.getProducerProfile.mockRejectedValue(new Error('boom'));
    render(<BusinessInfoPage />);
    expect(await screen.findByText('boom')).toBeInTheDocument();
  });
});
