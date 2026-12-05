import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { quotaMock, packageMock, refineMock, dims } = vi.hoisted(() => ({
  quotaMock: vi.fn(),
  packageMock: vi.fn(),
  refineMock: vi.fn(),
  dims: vi.fn(),
}));

vi.mock('@/lib/api/ai-assist', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/ai-assist')>();
  return { ...actual, getAiAssistQuota: quotaMock, draftProfilePackage: packageMock, refineProfileText: refineMock };
});
vi.mock('@/lib/validations/image-quality', async (orig) => ({
  ...(await orig<typeof import('@/lib/validations/image-quality')>()),
  getImageDimensions: (...a: unknown[]) => dims(...a),
}));
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({
  AddCreditsModal: ({ open }: { open: boolean }) => (open ? <div data-testid="add-credits-modal" /> : null),
}));

import { ProfilePackageWizard } from '@/app/dashboard/profile/components/ProfilePackageWizard';

const photo = () => new File([new Uint8Array(10)], 'tienda.jpg', { type: 'image/jpeg' });
const RESULT = {
  suggestions: [
    { field: 'tagline', suggested: 'Miel de mi pueblo', reason: 'de tus respuestas', current: '' },
    { field: 'description', suggested: 'Somos una familia de apicultores.', reason: 'de tu historia', current: '' },
  ],
  banner: { imageBase64: 'QUJD', mediaType: 'image/jpeg' as const, adjusted: true },
};

function setup(onSave = vi.fn().mockResolvedValue(undefined)) {
  render(<ProfilePackageWizard open onOpenChange={vi.fn()} onSave={onSave} />);
  return onSave;
}

const VALID_TEXT = 'Elaboramos miel de azahar en nuestras colmenas de Sevilla';

async function toPhotoStep(text = VALID_TEXT) {
  await userEvent.type(screen.getByLabelText('¿Qué elaboras o cultivas?'), text);
  await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
}

async function fillForm() {
  await toPhotoStep();
  await userEvent.upload(screen.getByLabelText('Subir la foto de cabecera'), photo());
}

describe('ProfilePackageWizard · crear el perfil con IA (foto de cabecera + textos, un paquete)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    quotaMock.mockResolvedValue({ enabled: true, used: 1, total: 5 });
    dims.mockResolvedValue({ width: 2400, height: 900 });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    vi.stubGlobal('fetch', vi.fn(async () => ({ blob: async () => new Blob(['abc'], { type: 'image/jpeg' }) })));
  });

  it('va por pasos: primero el negocio (con ejemplos), luego la foto obligatoria; el paquete cuesta 2 créditos y no se crea sin respuesta y foto válida', async () => {
    setup();
    expect(screen.getByText('Paso 1 de 2')).toBeInTheDocument();
    expect(screen.getByTestId('answer-examples')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    await toPhotoStep();
    expect(screen.getByText('Paso 2 de 2')).toBeInTheDocument();
    const create = screen.getByRole('button', { name: 'Crear mi perfil (2 créditos)' });
    expect(screen.getByText('Obligatoria')).toBeInTheDocument();
    expect(screen.getByText(/La foto tiene que ser horizontal/)).toBeInTheDocument();
    expect(create).toBeDisabled(); // falta la foto
    await userEvent.upload(screen.getByLabelText('Subir la foto de cabecera'), photo());
    await waitFor(() => expect(create).toBeEnabled());
    expect(await screen.findByText(/Foto válida \(2400×900 px\)/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('package-credits')).toHaveTextContent('Te quedan 4 créditos'));
    await userEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByText('Paso 1 de 2')).toBeInTheDocument();
  });

  it('una descripción insuficiente o inapropiada no pasa al paso de la foto: no llama al backend ni gasta créditos', async () => {
    setup();
    await userEvent.type(screen.getByLabelText('¿Qué elaboras o cultivas?'), 'Miel');
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText(/Necesitamos algo más de información/)).toBeInTheDocument();
    expect(screen.getByText('Paso 1 de 2')).toBeInTheDocument();
    expect(packageMock).not.toHaveBeenCalled();
  });

  it('una foto apaisada grande no panorámica se acepta y avisa de que el asistente la ajustará sin coste extra', async () => {
    dims.mockResolvedValue({ width: 3000, height: 2000 });
    setup();
    await toPhotoStep();
    await userEvent.upload(screen.getByLabelText('Subir la foto de cabecera'), photo());
    expect(await screen.findByText(/no tiene las proporciones de una cabecera \(3000×2000 px\)/)).toBeInTheDocument();
    expect(screen.getByText(/el asistente la ajustará al crear tu perfil/i)).toBeInTheDocument();
  });

  it('una foto vertical se rechaza (no se vería bien en panorámica) y no deja crear el perfil', async () => {
    dims.mockResolvedValue({ width: 900, height: 1400 });
    setup();
    await toPhotoStep();
    await userEvent.upload(screen.getByLabelText('Subir la foto de cabecera'), photo());
    expect(await screen.findByRole('alert')).toHaveTextContent('no es lo bastante horizontal');
    expect(screen.getByRole('button', { name: 'Crear mi perfil (2 créditos)' })).toBeDisabled();
  });

  it('una foto demasiado pequeña da error claro y no deja crear el perfil', async () => {
    dims.mockResolvedValue({ width: 500, height: 400 });
    setup();
    await toPhotoStep();
    await userEvent.upload(screen.getByLabelText('Subir la foto de cabecera'), photo());
    expect(await screen.findByRole('alert')).toHaveTextContent('demasiado pequeña');
    expect(screen.getByRole('button', { name: 'Crear mi perfil (2 créditos)' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Elegir otra foto' })).toBeInTheDocument();
  });

  it('envía respuestas y foto en UNA llamada, enseña foto + textos editables y guarda sin pasar por «Editar»', async () => {
    packageMock.mockResolvedValue(RESULT);
    const onSave = setup();
    await fillForm();
    await userEvent.click(await screen.findByRole('button', { name: 'Crear mi perfil (2 créditos)' }));
    await waitFor(() => expect(packageMock).toHaveBeenCalledTimes(1));
    expect(packageMock).toHaveBeenCalledWith(expect.objectContaining({ answers: { whatYouDo: VALID_TEXT }, banner: expect.any(File) }));

    expect(await screen.findByText('Tu perfil está listo para revisar')).toBeInTheDocument();
    expect(screen.getByText('Ajustada por el asistente')).toBeInTheDocument();
    expect(screen.getByAltText('Tu foto de cabecera')).toBeInTheDocument();
    expect(screen.getByTestId('review-summary')).toHaveTextContent('la foto de cabecera y 2 textos');
    expect(screen.getByTestId('review-tagline-preview')).toHaveTextContent('Miel de mi pueblo');

    // editar un texto y quitar el otro
    const tagline = screen.getByLabelText('Eslogan', { selector: 'textarea' });
    await userEvent.clear(tagline);
    await userEvent.type(tagline, 'Miel de azahar de Sevilla');
    const descSection = screen.getByLabelText('Historia', { selector: 'section' });
    await userEvent.click(within(descSection).getByRole('checkbox', { name: 'Usar' }));

    await userEvent.click(screen.getByRole('button', { name: 'Guardar mi perfil' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const pkg = onSave.mock.calls[0][0];
    expect(pkg.fields).toEqual({ tagline: 'Miel de azahar de Sevilla' }); // la historia desmarcada no se guarda
    expect(pkg.banner).toBeInstanceOf(File);
    expect(await screen.findByText('¡Perfil guardado!')).toBeInTheDocument();
  });

  describe('no perder un perfil ya pagado sin guardar', () => {
    async function toReview(onOpenChange = vi.fn()) {
      packageMock.mockResolvedValue(RESULT);
      render(<ProfilePackageWizard open onOpenChange={onOpenChange} onSave={vi.fn().mockResolvedValue(undefined)} />);
      await fillForm();
      await userEvent.click(await screen.findByRole('button', { name: 'Crear mi perfil (2 créditos)' }));
      await screen.findByText('Tu perfil está listo para revisar');
      return onOpenChange;
    }

    it('«Descartar» no tira el paquete a la primera: avisa de que se pierde y de que no se devuelven los créditos', async () => {
      const onOpenChange = await toReview();
      await userEvent.click(screen.getByRole('button', { name: 'Descartar' }));
      const confirm = screen.getByTestId('package-discard-confirm');
      expect(confirm).toHaveTextContent(/ya está creado y pagado/);
      expect(confirm).toHaveTextContent(/no se devuelven los créditos/);
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('«Seguir revisando» conserva todo; «Salir sin guardar» cierra', async () => {
      const onOpenChange = await toReview();
      await userEvent.click(screen.getByRole('button', { name: 'Descartar' }));
      await userEvent.click(screen.getByRole('button', { name: 'Seguir revisando' }));
      expect(screen.queryByTestId('package-discard-confirm')).toBeNull();
      expect(screen.getByAltText('Tu foto de cabecera')).toBeInTheDocument();
      expect(onOpenChange).not.toHaveBeenCalled();

      await userEvent.click(screen.getByRole('button', { name: 'Descartar' }));
      await userEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('en la revisión, recargar la página pide confirmación al navegador', async () => {
      const add = vi.spyOn(window, 'addEventListener');
      await toReview();
      expect(add.mock.calls.some(([type]) => type === 'beforeunload')).toBe(true);
      add.mockRestore();
    });

    it('antes de crearlo (formulario) se cierra sin preguntar: aún no se ha gastado nada', async () => {
      const onOpenChange = vi.fn();
      render(<ProfilePackageWizard open onOpenChange={onOpenChange} onSave={vi.fn()} />);
      await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it('mientras guarda y mientras prepara se ven spinners (nunca una pantalla muda)', async () => {
    let resolveSave: () => void = () => undefined;
    const onSave = vi.fn(() => new Promise<void>((r) => { resolveSave = r; }));
    let resolvePkg: (v: typeof RESULT) => void = () => undefined;
    packageMock.mockReturnValue(new Promise((r) => { resolvePkg = r; }));
    setup(onSave);
    await fillForm();
    await userEvent.click(await screen.findByRole('button', { name: 'Crear mi perfil (2 créditos)' }));
    expect(await screen.findByTestId('package-loading')).toHaveTextContent('Creando tu perfil');
    resolvePkg(RESULT);
    await screen.findByText('Tu perfil está listo para revisar');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar mi perfil' }));
    expect(await screen.findByTestId('package-saving')).toHaveTextContent('Guardando tu perfil');
    resolveSave();
    expect(await screen.findByText('¡Perfil guardado!')).toBeInTheDocument();
  });

  it('si guardar falla vuelve a la revisión con el error y se puede reintentar sin pagar de nuevo', async () => {
    packageMock.mockResolvedValue(RESULT);
    const onSave = vi.fn().mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValueOnce(undefined);
    setup(onSave);
    await fillForm();
    await userEvent.click(await screen.findByRole('button', { name: 'Crear mi perfil (2 créditos)' }));
    await screen.findByText('Tu perfil está listo para revisar');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar mi perfil' }));
    expect(await screen.findByText('Sin conexión')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar mi perfil' }));
    expect(await screen.findByText('¡Perfil guardado!')).toBeInTheDocument();
    expect(packageMock).toHaveBeenCalledTimes(1);
  });

  it('si el asistente no entrega todo, lo dice, no cobra y deja volver a intentarlo', async () => {
    packageMock.mockResolvedValue({ suggestions: [], banner: null });
    setup();
    await fillForm();
    await userEvent.click(await screen.findByRole('button', { name: 'Crear mi perfil (2 créditos)' }));
    expect(await screen.findByText(/No se ha gastado ningún crédito/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear mi perfil (2 créditos)' })).toBeEnabled();
  });

  it('sin créditos suficientes abre la compra y no llama a la IA', async () => {
    quotaMock.mockResolvedValue({ enabled: true, used: 4, total: 5 });
    setup();
    await fillForm();
    await waitFor(() => expect(screen.getByTestId('package-credits')).toHaveTextContent('Te queda 1 crédito'));
    await userEvent.click(screen.getByRole('button', { name: 'Crear mi perfil (2 créditos)' }));
    expect(await screen.findByTestId('add-credits-modal')).toBeInTheDocument();
    expect(packageMock).not.toHaveBeenCalled();
  });

  it('retoca un texto con los ajustes rápidos (gratis) y deja el resultado editable', async () => {
    packageMock.mockResolvedValue(RESULT);
    refineMock.mockResolvedValue('Miel de mi pueblo, más corta');
    setup();
    await fillForm();
    await userEvent.click(await screen.findByRole('button', { name: 'Crear mi perfil (2 créditos)' }));
    await screen.findByText('Tu perfil está listo para revisar');
    const tagSection = screen.getByLabelText('Eslogan', { selector: 'section' });
    await userEvent.click(within(tagSection).getByRole('button', { name: 'Más corto' }));
    await waitFor(() => expect(screen.getByLabelText('Eslogan', { selector: 'textarea' })).toHaveValue('Miel de mi pueblo, más corta'));
    expect(refineMock).toHaveBeenCalledWith('tagline', 'Miel de mi pueblo', 'SHORTER');
  });
});
