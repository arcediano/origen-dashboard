import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { quotaMock, reviewMock, refineMock, genBannerMock } = vi.hoisted(() => ({
  genBannerMock: vi.fn(),
  quotaMock: vi.fn(),
  reviewMock: vi.fn(),
  refineMock: vi.fn(),
}));

vi.mock('@/lib/api/ai-assist', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/ai-assist')>();
  return { ...actual, getAiAssistQuota: quotaMock, reviewProfile: reviewMock, refineProfileText: refineMock, generateProfileBanner: genBannerMock };
});

// AddCreditsModal arrastra Stripe (loadStripe, Elements...) -- se stubea: ya
// tiene su propio test, aquí solo interesa que ProfileAiReviewButton lo abra
// cuando toca.
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({
  AddCreditsModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="add-credits-modal" /> : null,
}));

import { ProfileAiReviewButton } from '@/app/dashboard/profile/components/ProfileAiReviewButton';
import { clearPendingBanner } from '@/lib/profile/pending-banner';

const FIELDS = { tagline: 'Miel de mi pueblo' };

describe('ProfileAiReviewButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearPendingBanner();
    quotaMock.mockResolvedValue({ enabled: true, used: 1, total: 5 });
  });

  it('sin textos ni fotos ya no se bloquea: ofrece crear el perfil con el asistente', () => {
    render(<ProfileAiReviewButton fields={{}} onApply={vi.fn()} onSavePackage={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Mejorar con IA' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Crear perfil con IA' })).not.toBeDisabled();
  });

  it('banner: separa las acciones en tarjetas; sin contenido explica los pasos y desactiva mejorar; con contenido ofrece mejorar y crear', () => {
    const { rerender } = render(<ProfileAiReviewButton variant="banner" fields={{}} onApply={vi.fn()} onSavePackage={vi.fn()} />);
    expect(screen.getByTestId('profile-ai-draft-steps')).toHaveTextContent('Sube una foto horizontal');
    expect(screen.getByRole('button', { name: 'Crear mi perfil con IA' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Mejorar con IA' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Crear cabecera con IA' })).not.toBeDisabled();
    rerender(<ProfileAiReviewButton variant="banner" fields={{ tagline: 'Queso de Cantabria' }} onApply={vi.fn()} onSavePackage={vi.fn()} />);
    expect(screen.queryByTestId('profile-ai-draft-steps')).toBeNull();
    expect(screen.getByRole('button', { name: 'Mejorar con IA' })).not.toBeDisabled();
    expect(screen.getByTestId('profile-ai-draft-secondary')).toBeInTheDocument();
  });

  it('banner: «Crear cabecera con IA» abre el generador de cabecera en un diálogo', async () => {
    render(<ProfileAiReviewButton variant="banner" fields={{}} onApply={vi.fn()} onSavePackage={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Crear cabecera con IA' }));
    const dialog = await screen.findByTestId('profile-ai-header-dialog');
    expect(within(dialog).getByTestId('banner-ai-generator')).toBeInTheDocument();
  });

  describe('diálogo de la cabecera con IA: cabecera, cuerpo y pie con dónde cerrar', () => {
    const open = async () => {
      render(<ProfileAiReviewButton variant="banner" fields={{}} onApply={vi.fn()} onSavePackage={vi.fn()} />);
      await userEvent.click(screen.getByRole('button', { name: 'Crear cabecera con IA' }));
      return screen.findByTestId('profile-ai-header-dialog');
    };

    it('el título aparece una sola vez (el generador no repite el suyo ni pinta otra tarjeta con otra «×»)', async () => {
      const dialog = await open();
      expect(within(dialog).getAllByText('Crear la cabecera con IA')).toHaveLength(1);
      expect(within(dialog).getByTestId('banner-ai-generator').className).not.toContain('border');
    });

    it('se cierra desde la «×» de la cabecera y desde «Cerrar» del pie, sin botones ocultos duplicados', async () => {
      const dialog = await open();
      const closers = within(dialog).getAllByRole('button', { name: 'Cerrar' });
      expect(closers).toHaveLength(2); // «×» de la cabecera + «Cerrar» del pie
      // (El diálogo de pruebas no se desmonta; el generador solo existe mientras está abierto.)
      await userEvent.click(closers[0]);
      await waitFor(() => expect(screen.queryByTestId('banner-ai-generator')).toBeNull());

      await userEvent.click(screen.getByRole('button', { name: 'Crear cabecera con IA' }));
      const again = await screen.findByTestId('profile-ai-header-dialog');
      expect(within(again).getByTestId('banner-ai-generator')).toBeInTheDocument();
      await userEvent.click(within(again).getAllByRole('button', { name: 'Cerrar' })[1]);
      await waitFor(() => expect(screen.queryByTestId('banner-ai-generator')).toBeNull());
    });

    it('con una imagen ya pagada sin usar, cerrar pide confirmación en lugar de tirarla', async () => {
      genBannerMock.mockResolvedValue({ status: 'OK', imageBase64: 'QUJD', mediaType: 'image/jpeg', width: 2400, height: 800, aiGenerated: true, charged: true, attemptsLeft: 1, attemptToken: 'tok' });
      const dialog = await open();
      await userEvent.type(within(dialog).getByLabelText('¿Qué produces y dónde?'), 'Somos una explotación familiar de huevos camperos en la Sierra Norte.');
      await userEvent.click(within(dialog).getByRole('button', { name: /Crear imagen/ }));
      await within(dialog).findByRole('button', { name: 'Usar esta imagen' });

      await userEvent.click(within(dialog).getAllByRole('button', { name: 'Cerrar' })[0]);
      expect(await within(dialog).findByTestId('banner-leave-confirm')).toBeInTheDocument();
      expect(screen.getByTestId('profile-ai-header-dialog')).toBeInTheDocument();
    });
  });

  describe('crear el perfil con el asistente (paquete foto + textos)', () => {
    it('abre el asistente de pasos con el coste del paquete y sin pedir créditos de antemano', async () => {
      render(<ProfileAiReviewButton variant="banner" fields={{}} onApply={vi.fn()} onSavePackage={vi.fn()} />);
      await userEvent.click(screen.getByRole('button', { name: 'Crear mi perfil con IA' }));
      const wizard = await screen.findByTestId('profile-package-wizard');
      expect(within(wizard).getByText('Crea tu perfil con el asistente')).toBeInTheDocument();
      // Primer paso: sin texto no se puede avanzar; el coste del paquete ya está visible y no se pidieron créditos aún.
      expect(within(wizard).getByRole('button', { name: 'Siguiente' })).toBeDisabled();
      expect(within(wizard).getByText(/Paquete: 2 créditos/)).toBeInTheDocument();
    });

    it('con perfil ya escrito ofrece mejorar y, aparte, crear un perfil nuevo', async () => {
      render(<ProfileAiReviewButton variant="banner" fields={FIELDS} onApply={vi.fn()} onSavePackage={vi.fn()} />);
      await userEvent.click(screen.getByTestId('profile-ai-draft-secondary'));
      expect(await screen.findByTestId('profile-package-wizard')).toBeInTheDocument();
    });
  });

  describe('ajustar y previsualizar las propuestas', () => {
    const suggestions = [
      { field: 'tagline', current: 'Miel', suggested: 'Miel artesana de nuestras colmenas de siempre', reason: 'más concreto' },
      { field: 'description', current: 'Hacemos miel.', suggested: 'Hacemos miel desde 1998 en la sierra.', reason: 'más clara' },
    ];

    async function openReview(extra: Record<string, unknown> = {}) {
      reviewMock.mockResolvedValue({ suggestions, photoSuggestions: [] });
      const onApply = vi.fn();
      render(
        <ProfileAiReviewButton
          fields={{ tagline: 'Miel', description: 'Hacemos miel.' }}
          onApply={onApply} onSavePackage={vi.fn()}
          businessName="Miel de la Sierra"
          {...extra}
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
      await userEvent.click(await screen.findByRole('button', { name: /Gastar 2 créditos y revisar/ }));
      await screen.findByText('Sugerencias del asistente');
      return onApply;
    }

    it('cada propuesta se puede ajustar gratis (más corto, cercano, profesional, sencillo) y deshacer', async () => {
      refineMock.mockResolvedValue('Miel de nuestras colmenas');
      await openReview();
      const chips = within(screen.getByTestId('refine-tagline'));
      expect(chips.getAllByRole('button').map((b) => b.textContent)).toEqual([
        'Más corto',
        'Más cercano',
        'Más profesional',
        'Más sencillo',
      ]);

      await userEvent.click(chips.getByRole('button', { name: 'Más corto' }));
      await waitFor(() =>
        expect(refineMock).toHaveBeenCalledWith('tagline', 'Miel artesana de nuestras colmenas de siempre', 'SHORTER'),
      );
      expect(await screen.findByText(/Miel de nuestras colmenas/)).toBeInTheDocument();
      // Ajustar no gasta créditos: no se vuelve a llamar a la revisión
      expect(reviewMock).toHaveBeenCalledTimes(1);

      await userEvent.click(chips.getByRole('button', { name: 'Deshacer' }));
      expect(await screen.findByText(/Miel artesana de nuestras colmenas de siempre/)).toBeInTheDocument();
    });

    it('aplica al formulario el texto ya ajustado, no el original', async () => {
      refineMock.mockResolvedValue('Miel de nuestras colmenas');
      const onApply = await openReview();
      await userEvent.click(within(screen.getByTestId('refine-tagline')).getByRole('button', { name: 'Más corto' }));
      await screen.findByText(/Miel de nuestras colmenas/);
      await userEvent.click(screen.getAllByRole('button', { name: /Aceptar/ })[0]);
      expect(onApply).toHaveBeenCalledWith('tagline', 'Miel de nuestras colmenas');
    });

    it('si el ajuste falla, lo dice y deja la propuesta como estaba', async () => {
      refineMock.mockRejectedValue(new Error('x'));
      await openReview();
      await userEvent.click(within(screen.getByTestId('refine-tagline')).getByRole('button', { name: 'Más cercano' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('No hemos podido ajustar el texto');
      expect(screen.getByText(/Miel artesana de nuestras colmenas de siempre/)).toBeInTheDocument();
    });

    it('la vista previa muestra el negocio y los textos propuestos tal como los vería el comprador', async () => {
      await openReview();
      expect(screen.queryByTestId('profile-buyer-preview')).toBeNull();
      await userEvent.click(screen.getByTestId('toggle-buyer-preview'));
      const preview = screen.getByTestId('profile-buyer-preview');
      expect(preview).toHaveTextContent('Miel de la Sierra');
      expect(preview).toHaveTextContent('Miel artesana de nuestras colmenas de siempre');
      expect(preview).toHaveTextContent('Hacemos miel desde 1998 en la sierra.');
      await userEvent.click(screen.getByTestId('toggle-buyer-preview'));
      expect(screen.queryByTestId('profile-buyer-preview')).toBeNull();
    });
  });

  it('pide confirmación de gasto de crédito antes de llamar a la IA', async () => {
    render(<ProfileAiReviewButton fields={FIELDS} onApply={vi.fn()} onSavePackage={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    await waitFor(() => expect(quotaMock).toHaveBeenCalled());
    expect(screen.getByText('Revisar con el asistente de IA')).toBeInTheDocument();
    expect(reviewMock).not.toHaveBeenCalled();
  });

  it('sin créditos, abre el modal de compra en vez de confirmar gasto', async () => {
    quotaMock.mockResolvedValue({ enabled: true, used: 5, total: 5 });
    render(<ProfileAiReviewButton fields={FIELDS} onApply={vi.fn()} onSavePackage={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    await waitFor(() => expect(screen.getByTestId('add-credits-modal')).toBeInTheDocument());
    expect(screen.queryByText('Revisar con el asistente de IA')).not.toBeInTheDocument();
  });

  it('al confirmar, muestra las sugerencias y aplica solo las aceptadas', async () => {
    reviewMock.mockResolvedValue({
      suggestions: [
        { field: 'tagline', current: 'Miel de mi pueblo', suggested: 'Miel cruda de mi pueblo', reason: 'Más concreto' },
      ],
    });
    const onApply = vi.fn();
    render(<ProfileAiReviewButton fields={FIELDS} onApply={onApply} onSavePackage={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Gastar 2 créditos y revisar' }));

    await screen.findByText('Sugerencias del asistente');
    expect(screen.getByText('Miel cruda de mi pueblo')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect(onApply).toHaveBeenCalledWith('tagline', 'Miel cruda de mi pueblo');
    expect(screen.getByText('Aplicada')).toBeInTheDocument();
  });

  it('descartar una sugerencia no la aplica al formulario', async () => {
    reviewMock.mockResolvedValue({
      suggestions: [
        { field: 'tagline', current: 'Miel de mi pueblo', suggested: 'Miel cruda de mi pueblo', reason: 'Más concreto' },
      ],
    });
    const onApply = vi.fn();
    render(<ProfileAiReviewButton fields={FIELDS} onApply={onApply} onSavePackage={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Gastar 2 créditos y revisar' }));
    await screen.findByText('Sugerencias del asistente');

    await userEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByText('Descartada')).toBeInTheDocument();
  });

  it('sin sugerencias, avisa que los textos ya están bien', async () => {
    reviewMock.mockResolvedValue({ suggestions: [] });
    render(<ProfileAiReviewButton fields={FIELDS} onApply={vi.fn()} onSavePackage={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Gastar 2 créditos y revisar' }));

    await screen.findByText('Tu perfil ya está bien');
  });

  const PHOTO = {
    collection: 'teamPhotos' as const,
    itemId: 'item-1',
    key: 'producers/1/documents/team/a.jpg',
    url: 'https://cdn.test/a.jpg',
  };

  it('variant="banner" muestra un aviso prominente con los créditos restantes', async () => {
    quotaMock.mockResolvedValue({ enabled: true, used: 1, total: 5 });
    render(<ProfileAiReviewButton variant="banner" fields={FIELDS} onApply={vi.fn()} onSavePackage={vi.fn()} />);

    expect(screen.getByText('Crea tu perfil con el asistente')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('profile-ai-review-banner-credits')).toHaveTextContent('4'));
  });

  it('habilitado con solo fotos, aunque no haya texto', () => {
    render(<ProfileAiReviewButton fields={{}} onApply={vi.fn()} onSavePackage={vi.fn()} photos={[PHOTO]} />);
    expect(screen.getByRole('button', { name: 'Mejorar con IA' })).not.toBeDisabled();
  });

  it('al aceptar una sugerencia de foto, la convierte en File y llama a onApplyPhoto', async () => {
    reviewMock.mockResolvedValue({
      suggestions: [],
      photoSuggestions: [{ collection: 'teamPhotos', key: PHOTO.key, after: 'data:image/jpeg;base64,Zm9v' }],
    });
    const onApplyPhoto = vi.fn();
    render(
      <ProfileAiReviewButton
        fields={{}}
        onApply={vi.fn()} onSavePackage={vi.fn()}
        photos={[PHOTO]}
        onApplyPhoto={onApplyPhoto}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Gastar 2 créditos y revisar' }));
    await screen.findByText('Sugerencias del asistente');

    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }));

    await waitFor(() => expect(onApplyPhoto).toHaveBeenCalledTimes(1));
    const [collection, itemId, file] = onApplyPhoto.mock.calls[0];
    expect(collection).toBe('teamPhotos');
    expect(itemId).toBe('item-1');
    expect(file).toBeInstanceOf(File);
  });
});
