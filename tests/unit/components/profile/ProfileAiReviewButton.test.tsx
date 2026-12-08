import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { quotaMock, genBannerMock } = vi.hoisted(() => ({
  genBannerMock: vi.fn(),
  quotaMock: vi.fn(),
}));

vi.mock('@/lib/api/ai-assist', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/ai-assist')>();
  return { ...actual, getAiAssistQuota: quotaMock, generateProfileBanner: genBannerMock };
});

import { ProfileAiReviewButton } from '@/app/dashboard/profile/components/ProfileAiReviewButton';
import { clearPendingBanner } from '@/lib/profile/pending-banner';

const FIELDS = { tagline: 'Miel de mi pueblo' };

describe('ProfileAiReviewButton (asistente de IA de «Mi negocio»)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearPendingBanner();
    quotaMock.mockResolvedValue({ enabled: true, used: 1, total: 5 });
  });

  it('ofrece crear el perfil y generar la cabecera, y ya NO ofrece «Mejorar lo que ya tienes» (retirado 2026-12-08)', () => {
    render(<ProfileAiReviewButton fields={FIELDS} onSavePackage={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Crear mi perfil con IA' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Crear cabecera con IA' })).not.toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Mejorar con IA' })).toBeNull();
    expect(screen.queryByText('Mejorar lo que ya tienes')).toBeNull();
  });

  it('sin contenido explica los pasos; con contenido los oculta', () => {
    const { rerender } = render(<ProfileAiReviewButton fields={{}} onSavePackage={vi.fn()} />);
    expect(screen.getByTestId('profile-ai-draft-steps')).toHaveTextContent('Sube una foto horizontal');
    expect(screen.getByTestId('profile-ai-create-primary')).toBeInTheDocument();
    rerender(<ProfileAiReviewButton fields={{ tagline: 'Queso de Cantabria' }} onSavePackage={vi.fn()} />);
    expect(screen.queryByTestId('profile-ai-draft-steps')).toBeNull();
    expect(screen.getByTestId('profile-ai-draft-secondary')).toBeInTheDocument();
  });

  it('muestra los créditos restantes', async () => {
    render(<ProfileAiReviewButton fields={FIELDS} onSavePackage={vi.fn()} />);
    expect(screen.getByText('Asistente de IA para tu perfil')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('profile-ai-review-banner-credits')).toHaveTextContent('4'));
  });

  it('«Crear cabecera con IA» abre el generador de cabecera en un diálogo', async () => {
    render(<ProfileAiReviewButton fields={{}} onSavePackage={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Crear cabecera con IA' }));
    const dialog = await screen.findByTestId('profile-ai-header-dialog');
    expect(within(dialog).getByTestId('banner-ai-generator')).toBeInTheDocument();
    expect(within(dialog).getAllByText('Crear la cabecera con IA')).toHaveLength(1);
  });

  it('el diálogo de la cabecera se cierra desde la «×» y desde «Cerrar» del pie', async () => {
    render(<ProfileAiReviewButton fields={{}} onSavePackage={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Crear cabecera con IA' }));
    const dialog = await screen.findByTestId('profile-ai-header-dialog');
    const closers = within(dialog).getAllByRole('button', { name: 'Cerrar' });
    expect(closers).toHaveLength(2);
    await userEvent.click(closers[0]);
    await waitFor(() => expect(screen.queryByTestId('banner-ai-generator')).toBeNull());
  });

  it('con una imagen ya pagada sin usar, cerrar pide confirmación en lugar de tirarla', async () => {
    genBannerMock.mockResolvedValue({ status: 'OK', imageBase64: 'QUJD', mediaType: 'image/jpeg', width: 2400, height: 800, aiGenerated: true, charged: true, attemptsLeft: 1, attemptToken: 'tok' });
    render(<ProfileAiReviewButton fields={{}} onSavePackage={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Crear cabecera con IA' }));
    const dialog = await screen.findByTestId('profile-ai-header-dialog');
    await userEvent.type(within(dialog).getByLabelText('¿Qué produces y dónde?'), 'Somos una explotación familiar de huevos camperos en la Sierra Norte.');
    await userEvent.click(within(dialog).getByRole('button', { name: /Crear imagen/ }));
    await within(dialog).findByRole('button', { name: 'Usar esta imagen' });
    await userEvent.click(within(dialog).getAllByRole('button', { name: 'Cerrar' })[0]);
    expect(await within(dialog).findByTestId('banner-leave-confirm')).toBeInTheDocument();
  });

  it('«Crear mi perfil con IA» abre el asistente de pasos con el coste del paquete', async () => {
    render(<ProfileAiReviewButton fields={{}} onSavePackage={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Crear mi perfil con IA' }));
    const wizard = await screen.findByTestId('profile-package-wizard');
    expect(within(wizard).getByText('Crea tu perfil con el asistente')).toBeInTheDocument();
    expect(within(wizard).getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    expect(within(wizard).getByText(/Paquete: 2 créditos/)).toBeInTheDocument();
  });

  it('con perfil ya escrito, crear el perfil sigue abriendo el asistente', async () => {
    render(<ProfileAiReviewButton fields={FIELDS} onSavePackage={vi.fn()} />);
    await userEvent.click(screen.getByTestId('profile-ai-draft-secondary'));
    expect(await screen.findByTestId('profile-package-wizard')).toBeInTheDocument();
  });
});
