import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { quotaMock, reviewMock, draftMock } = vi.hoisted(() => ({
  quotaMock: vi.fn(),
  reviewMock: vi.fn(),
  draftMock: vi.fn(),
}));

vi.mock('@/lib/api/ai-assist', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/ai-assist')>();
  return { ...actual, getAiAssistQuota: quotaMock, reviewProfile: reviewMock, draftProfile: draftMock };
});

// AddCreditsModal arrastra Stripe (loadStripe, Elements...) -- se stubea: ya
// tiene su propio test, aquí solo interesa que ProfileAiReviewButton lo abra
// cuando toca.
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({
  AddCreditsModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="add-credits-modal" /> : null,
}));

import { ProfileAiReviewButton } from '@/app/dashboard/profile/components/ProfileAiReviewButton';

const FIELDS = { tagline: 'Miel de mi pueblo' };

describe('ProfileAiReviewButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    quotaMock.mockResolvedValue({ enabled: true, used: 1, total: 5 });
  });

  it('sin textos ni fotos ya no se bloquea: ofrece redactar desde cero', () => {
    render(<ProfileAiReviewButton fields={{}} onApply={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Mejorar con IA' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Redactar con IA' })).not.toBeDisabled();
  });

  it('banner: sin contenido invita a contarle al asistente lo básico; con contenido ofrece mejorar y redactar de nuevo', () => {
    const { rerender } = render(<ProfileAiReviewButton variant="banner" fields={{}} onApply={vi.fn()} />);
    expect(screen.getByTestId('profile-ai-review-start-hint')).toHaveTextContent('cuéntale al asistente lo básico');
    expect(screen.getByRole('button', { name: 'Redactar mi perfil con IA' })).not.toBeDisabled();
    rerender(<ProfileAiReviewButton variant="banner" fields={{ tagline: 'Queso de Cantabria' }} onApply={vi.fn()} />);
    expect(screen.queryByTestId('profile-ai-review-start-hint')).toBeNull();
    expect(screen.getByRole('button', { name: 'Mejorar con IA' })).not.toBeDisabled();
    expect(screen.getByTestId('profile-ai-draft-secondary')).toBeInTheDocument();
  });

  describe('redactar desde cero', () => {
    async function openDraft() {
      const onApply = vi.fn();
      render(<ProfileAiReviewButton variant="banner" fields={{}} onApply={onApply} />);
      await userEvent.click(screen.getByRole('button', { name: 'Redactar mi perfil con IA' }));
      expect(await screen.findByText('Redacta tu perfil con IA')).toBeInTheDocument();
      return onApply;
    }

    it('abre el formulario de preguntas con el coste a la vista', async () => {
      await openDraft();
      expect(screen.getByLabelText('¿Qué elaboras o cultivas?')).toBeInTheDocument();
      expect(screen.getByLabelText('¿Cuál es tu historia?')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Redactar (2 créditos)' })).toBeInTheDocument();
      expect(draftMock).not.toHaveBeenCalled();
    });

    it('sin responder nada pide contar algo y no llama a la IA', async () => {
      await openDraft();
      await userEvent.click(screen.getByRole('button', { name: 'Redactar (2 créditos)' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Cuéntanos algo');
      expect(draftMock).not.toHaveBeenCalled();
    });

    it('rechaza una web que no es una dirección válida', async () => {
      await openDraft();
      await userEvent.click(screen.getByText('¿Tienes más información? (opcional)'));
      await userEvent.type(screen.getByLabelText('Dirección web 1'), 'http://');
      await userEvent.click(screen.getByRole('button', { name: 'Redactar (2 créditos)' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('no parece una dirección web válida');
      expect(draftMock).not.toHaveBeenCalled();
    });

    it('envía respuestas y webs (añade https:// si falta) y aplica solo lo que el productor acepta', async () => {
      draftMock.mockResolvedValue({
        suggestions: [
          { field: 'tagline', current: '', suggested: 'Miel de mi pueblo', reason: 'de tus respuestas' },
          { field: 'description', current: '', suggested: 'Somos una familia…', reason: 'de tu web' },
        ],
        photoSuggestions: [],
      });
      const onApply = await openDraft();
      await userEvent.type(screen.getByLabelText('¿Qué elaboras o cultivas?'), 'Miel de azahar');
      await userEvent.click(screen.getByText('¿Tienes más información? (opcional)'));
      await userEvent.type(screen.getByLabelText('Dirección web 1'), 'www.mimiel.es');
      await userEvent.click(screen.getByRole('button', { name: 'Redactar (2 créditos)' }));

      await waitFor(() => expect(draftMock).toHaveBeenCalledTimes(1));
      expect(draftMock).toHaveBeenCalledWith({
        answers: { whatYouDo: 'Miel de azahar' },
        urls: ['https://www.mimiel.es'],
      });

      expect(await screen.findByText('Tu perfil, redactado')).toBeInTheDocument();
      // Es un texto nuevo: no hay "Antes".
      expect(screen.queryByText(/Antes:/)).toBeNull();
      const accept = screen.getAllByRole('button', { name: /Aceptar/ });
      await userEvent.click(accept[0]);
      expect(onApply).toHaveBeenCalledWith('tagline', 'Miel de mi pueblo');
      expect(onApply).toHaveBeenCalledTimes(1);
    });

    it('si la IA no puede redactar nada, lo dice, no cobra y permite añadir información', async () => {
      draftMock.mockResolvedValue({ suggestions: [], photoSuggestions: [] });
      await openDraft();
      await userEvent.type(screen.getByLabelText('¿Qué elaboras o cultivas?'), 'Algo');
      await userEvent.click(screen.getByRole('button', { name: 'Redactar (2 créditos)' }));
      expect(await screen.findByText('Necesitamos algo más de información')).toBeInTheDocument();
      expect(screen.getByText(/No se han gastado créditos/)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Añadir información' }));
      expect(await screen.findByText('Redacta tu perfil con IA')).toBeInTheDocument();
    });

    it('sin créditos suficientes abre la compra en vez del formulario', async () => {
      quotaMock.mockResolvedValue({ enabled: true, used: 4, total: 5 });
      render(<ProfileAiReviewButton variant="banner" fields={{}} onApply={vi.fn()} />);
      await userEvent.click(screen.getByRole('button', { name: 'Redactar mi perfil con IA' }));
      await waitFor(() => expect(screen.getByTestId('add-credits-modal')).toBeInTheDocument());
      expect(screen.queryByText('Redacta tu perfil con IA')).toBeNull();
    });
  });

  it('pide confirmación de gasto de crédito antes de llamar a la IA', async () => {
    render(<ProfileAiReviewButton fields={FIELDS} onApply={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    await waitFor(() => expect(quotaMock).toHaveBeenCalled());
    expect(screen.getByText('Revisar con el asistente de IA')).toBeInTheDocument();
    expect(reviewMock).not.toHaveBeenCalled();
  });

  it('sin créditos, abre el modal de compra en vez de confirmar gasto', async () => {
    quotaMock.mockResolvedValue({ enabled: true, used: 5, total: 5 });
    render(<ProfileAiReviewButton fields={FIELDS} onApply={vi.fn()} />);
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
    render(<ProfileAiReviewButton fields={FIELDS} onApply={onApply} />);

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
    render(<ProfileAiReviewButton fields={FIELDS} onApply={onApply} />);

    await userEvent.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Gastar 2 créditos y revisar' }));
    await screen.findByText('Sugerencias del asistente');

    await userEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByText('Descartada')).toBeInTheDocument();
  });

  it('sin sugerencias, avisa que los textos ya están bien', async () => {
    reviewMock.mockResolvedValue({ suggestions: [] });
    render(<ProfileAiReviewButton fields={FIELDS} onApply={vi.fn()} />);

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
    render(<ProfileAiReviewButton variant="banner" fields={FIELDS} onApply={vi.fn()} />);

    expect(screen.getByText('Mejora textos e imágenes y da más valor a tu perfil')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('profile-ai-review-banner-credits')).toHaveTextContent('4'));
  });

  it('habilitado con solo fotos, aunque no haya texto', () => {
    render(<ProfileAiReviewButton fields={{}} onApply={vi.fn()} photos={[PHOTO]} />);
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
        onApply={vi.fn()}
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
