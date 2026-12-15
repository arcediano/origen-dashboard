import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({
  getProducerProfile: vi.fn(),
  updateProducerProfile: vi.fn(),
  getMyReadiness: vi.fn(),
}));
vi.mock('@/lib/api/producers', () => ({ getProducerProfile: api.getProducerProfile, updateProducerProfile: api.updateProducerProfile }));
vi.mock('@/lib/api/onboarding', () => ({ getMyReadiness: api.getMyReadiness }));
vi.mock('@/lib/api/media', () => ({ uploadFile: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/dashboard/profile/business' }));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/app/dashboard/components/PageHeader', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));
vi.mock('@/app/dashboard/profile/components/ProfileAiReviewButton', () => ({ ProfileAiReviewButton: () => null }));
vi.mock('@/app/dashboard/profile/components/ProfileImageManager', () => ({ ProfileImageManager: () => null }));
vi.mock('@/components/shared/mobile/HideBottomTabBar', () => ({ HideBottomTabBar: () => null }));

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
  api.getProducerProfile.mockResolvedValue({ success: true, data: profile });
  api.getMyReadiness.mockResolvedValue(readiness());
});

async function open() {
  render(<BusinessInfoPage />);
  await screen.findByText('Identidad del negocio');
}

describe('Mi negocio', () => {
  it('«Editar» está en la cabecera de la tienda y, al pulsarlo, aparece la barra de guardado', async () => {
    await open();
    const edit = screen.getByRole('button', { name: /Editar información del negocio/ });
    fireEvent.click(edit);
    expect(screen.queryByRole('button', { name: /Editar información del negocio/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Guardar cambios/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cancelar/ })).toBeInTheDocument();
  });

  it('las secciones son pestañas accesibles y cambiar de pestaña muestra su contenido', async () => {
    await open();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Datos y contacto', 'Direcciones', 'Tienda y galería']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Identidad del negocio').closest('.hidden')).toBeNull();
    expect(screen.getByText('Dirección productiva').closest('.hidden')).not.toBeNull();

    fireEvent.click(tabs[1]);
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Dirección productiva').closest('.hidden')).toBeNull();
    expect(screen.getByText('Identidad del negocio').closest('.hidden')).not.toBeNull();
  });

  it('las categorías se muestran con su nombre, no con su identificador', async () => {
    await open();
    expect(screen.getByText('Productor Ganadero')).toBeInTheDocument();
    expect(screen.queryByText('ganadero')).toBeNull();
  });

  it('el progreso es una barra con valor accesible', async () => {
    await open();
    const bar = screen.getByRole('progressbar', { name: /Completitud/ });
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
  });

  it('al editar, los campos van en una columna en móvil y se reparten desde «sm»; en lectura se compactan en dos columnas', async () => {
    await open();
    const readGrid = screen.getByLabelText('Razón social').closest('.grid');
    expect(readGrid?.className).toContain('grid-cols-2');
    fireEvent.click(screen.getByRole('button', { name: /Editar información del negocio/ }));
    const grid = screen.getByLabelText('Razón social').closest('.grid');
    expect(grid?.className).toContain('grid-cols-1');
    expect(grid?.className).toContain('sm:grid-cols-2');
  });

  it('el asistente de IA va plegado cuando el perfil ya tiene contenido y se puede abrir', async () => {
    await open();
    const details = screen.getByTestId('ai-assistant-details') as HTMLDetailsElement;
    expect(details.tagName).toBe('DETAILS');
    expect(details.open).toBe(false);
  });

  it('con errores no guarda y avisa; sin ellos guarda y vuelve a modo lectura', async () => {
    api.updateProducerProfile.mockResolvedValue({ success: true, data: profile });
    await open();
    fireEvent.click(screen.getByRole('button', { name: /Editar información del negocio/ }));

    fireEvent.change(screen.getByLabelText(/Nombre comercial/), { target: { value: 'ab' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/ }));
    expect(await screen.findByText(/Hay campos con errores/)).toBeInTheDocument();
    expect(api.updateProducerProfile).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Nombre comercial/), { target: { value: 'Quesos del Valle' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/ }));
    await waitFor(() => expect(api.updateProducerProfile).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Cambios guardados correctamente/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Editar información del negocio/ })).toBeInTheDocument();
  });

  it('muestra el aviso de perfil no listo con lo que falta, y el error de carga si el perfil no llega', async () => {
    api.getMyReadiness.mockResolvedValue(readiness(['MISSING_LOGO']));
    await open();
    expect(screen.getByText(/aún no es público/)).toBeInTheDocument();
    expect(screen.getByText('Sube el logo de tu negocio')).toBeInTheDocument();
  });

  it('cada motivo del aviso lleva su acción: cambia de pestaña si es de esta pantalla y enlaza si es de otra', async () => {
    api.getMyReadiness.mockResolvedValue(readiness(['MISSING_TAGLINE', 'MISSING_DELIVERY_OPTION', 'STRIPE_PAYOUTS_DISABLED']));
    await open();
    const alert = screen.getByTestId('profile-readiness-alert');
    expect(within(alert).getByText(/Te faltan 3 cosas/)).toBeInTheDocument();
    expect(within(alert).getByRole('link', { name: /Configurar envíos/ })).toHaveAttribute('href', '/dashboard/settings/shipping');
    expect(within(alert).getByRole('link', { name: /Ir a pagos/ })).toHaveAttribute('href', '/dashboard/settings/payout-account');
    fireEvent.click(within(alert).getByRole('button', { name: /Completar/ }));
    expect(screen.getByRole('tab', { name: 'Tienda y galería', selected: true })).toBeInTheDocument();
  });

  it('si el perfil no carga, lo dice', async () => {
    api.getProducerProfile.mockRejectedValue(new Error('boom'));
    render(<BusinessInfoPage />);
    expect(await screen.findByText('boom')).toBeInTheDocument();
  });
});
