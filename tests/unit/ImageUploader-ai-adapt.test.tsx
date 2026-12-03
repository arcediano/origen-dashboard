import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { IMAGE_QUALITY_PRESETS } from '@/lib/validations/image-quality';

const hasWhite = vi.fn();
vi.mock('@/lib/validations/white-background', async (orig) => ({
  ...(await orig<typeof import('@/lib/validations/white-background')>()),
  hasWhiteStudioBackground: (...a: unknown[]) => hasWhite(...a),
}));

const adaptPhotoWithAi = vi.fn();
const getAiAssistQuota = vi.fn();

vi.mock('@/lib/api/ai-assist', () => {
  class AiAssistError extends Error {
    constructor(
      message: string,
      public code: string | null,
      public status: number,
    ) {
      super(message);
    }
  }
  return {
    AiAssistError,
    adaptPhotoWithAi: (...a: unknown[]) => adaptPhotoWithAi(...a),
    getAiAssistQuota: (...a: unknown[]) => getAiAssistQuota(...a),
  };
});
vi.mock('@/lib/validations/image-quality', async (orig) => ({
  ...(await orig<typeof import('@/lib/validations/image-quality')>()),
  getImageDimensions: vi.fn().mockResolvedValue({ width: 1600, height: 900 }),
}));
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({
  AddCreditsModal: ({ open }: { open: boolean }) => (open ? <div>modal-creditos</div> : null),
}));

import { ImageUploader } from '@/app/dashboard/products/components/ImageUploader';

function drop(container: HTMLElement) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([new Uint8Array(10)], 'panoramica.jpg', { type: 'image/jpeg' });
  fireEvent.change(input, { target: { files: [file] } });
}

beforeEach(() => {
  vi.clearAllMocks();
  getAiAssistQuota.mockResolvedValue({ enabled: true, used: 1, total: 3 });
  URL.createObjectURL = vi.fn(() => 'blob:x');
});

describe('ImageUploader · Adaptar con IA', () => {
  it('ofrece adaptar con IA una foto rechazada por proporción y la añade como principal', async () => {
    adaptPhotoWithAi.mockResolvedValue(new File([new Uint8Array(5)], 'a-ia.jpg', { type: 'image/jpeg' }));
    const onChange = vi.fn();
    const { container } = render(
      <ImageUploader value={[]} onChange={onChange} qualityRequirement={IMAGE_QUALITY_PRESETS.productImage} allowAiAdapt />,
    );
    drop(container);
    const btn = await screen.findByRole('button', { name: /Adaptar con IA \(1 crédito\)/ });
    await waitFor(() => expect(screen.getByText(/te quedan 2/)).toBeTruthy());
    fireEvent.click(btn);
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    const [images] = onChange.mock.calls[0];
    expect(images).toHaveLength(1);
    expect(images[0]).toMatchObject({ isMain: true, width: 2000, height: 2000, type: 'image/jpeg' });
    expect(screen.queryByRole('button', { name: /Adaptar con IA/ })).toBeNull();
    expect(await screen.findByText(/Foto adaptada y añadida\. Se ha usado 1 crédito · te queda 1 crédito/)).toBeTruthy();
  });

  it('sin la opción activada no ofrece adaptar', async () => {
    const { container } = render(
      <ImageUploader value={[]} onChange={vi.fn()} qualityRequirement={IMAGE_QUALITY_PRESETS.productImage} />,
    );
    drop(container);
    await screen.findByText(/Imagen rechazada/);
    expect(screen.queryByRole('button', { name: /Adaptar con IA/ })).toBeNull();
  });

  it('sin créditos abre la compra en vez de llamar a la IA', async () => {
    getAiAssistQuota.mockResolvedValue({ enabled: true, used: 3, total: 3 });
    const { container } = render(
      <ImageUploader value={[]} onChange={vi.fn()} qualityRequirement={IMAGE_QUALITY_PRESETS.productImage} allowAiAdapt />,
    );
    drop(container);
    const btn = await screen.findByRole('button', { name: /Adaptar con IA/ });
    await waitFor(() => expect(screen.getByText(/te quedan 0/)).toBeTruthy());
    fireEvent.click(btn);
    expect(await screen.findByText('modal-creditos')).toBeTruthy();
    expect(adaptPhotoWithAi).not.toHaveBeenCalled();
  });

  it('si la IA no logra una foto válida muestra el aviso y no añade nada', async () => {
    const { AiAssistError } = await import('@/lib/api/ai-assist');
    adaptPhotoWithAi.mockRejectedValue(new AiAssistError('No se ha gastado ningún crédito: prueba con otra foto', null, 422));
    const onChange = vi.fn();
    const { container } = render(
      <ImageUploader value={[]} onChange={onChange} qualityRequirement={IMAGE_QUALITY_PRESETS.productImage} allowAiAdapt />,
    );
    drop(container);
    fireEvent.click(await screen.findByRole('button', { name: /Adaptar con IA/ }));
    await screen.findByText(/No se ha gastado ningún crédito/);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('ImageUploader · modo edición', () => {
  const edit = (value: unknown[] = [], onChange = vi.fn()) =>
    render(
      <ImageUploader
        value={value as never}
        onChange={onChange}
        qualityRequirement={IMAGE_QUALITY_PRESETS.productImage}
        allowAiAdapt
        mode="edit"
      />,
    );

  it('ofrece «Mejorar luz y formato (1 crédito)», llama a la IA en modo edit y avisa del crédito usado', async () => {
    hasWhite.mockResolvedValue(true);
    adaptPhotoWithAi.mockResolvedValue(new File([new Uint8Array(5)], 'a-ia.jpg', { type: 'image/jpeg' }));
    const onChange = vi.fn();
    const { container } = edit([], onChange);
    drop(container);
    const btn = await screen.findByRole('button', { name: /Mejorar luz y formato \(1 crédito\)/ });
    expect(screen.getByText(/No cambiamos el fondo/)).toBeTruthy();
    fireEvent.click(btn);
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(adaptPhotoWithAi).toHaveBeenCalledWith(expect.any(File), 'edit');
    expect(await screen.findByText(/no se ha cambiado el fondo\. Se ha usado 1 crédito/)).toBeTruthy();
  });

  it('si la foto sería la principal y no tiene fondo blanco, da error y no se añade ni se llama a la IA (no se cobra)', async () => {
    hasWhite.mockResolvedValue(false);
    adaptPhotoWithAi.mockResolvedValue(new File([new Uint8Array(5)], 'a-ia.jpg', { type: 'image/jpeg' }));
    const onChange = vi.fn();
    const { container } = edit([], onChange);
    drop(container);
    fireEvent.click(await screen.findByRole('button', { name: /Mejorar luz y formato/ }));
    expect(await screen.findByText(/La foto principal debe ser de estudio con fondo blanco/)).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    expect(adaptPhotoWithAi).not.toHaveBeenCalled();
  });

  it('en edición, sin créditos abre la compra en vez de mejorar la foto', async () => {
    getAiAssistQuota.mockResolvedValue({ enabled: true, used: 3, total: 3 });
    hasWhite.mockResolvedValue(true);
    const { container } = edit([], vi.fn());
    drop(container);
    const btn = await screen.findByRole('button', { name: /Mejorar luz y formato/ });
    await waitFor(() => expect(screen.getByText(/te quedan 0/)).toBeTruthy());
    fireEvent.click(btn);
    expect(await screen.findByText('modal-creditos')).toBeTruthy();
    expect(adaptPhotoWithAi).not.toHaveBeenCalled();
  });

  it('«Marcar como principal» una foto sin fondo blanco da error; con fondo blanco la cambia', async () => {
    const imgs = [
      { id: 'a', url: 'blob:a', isMain: true, sortOrder: 0 },
      { id: 'b', url: 'blob:b', isMain: false, sortOrder: 1 },
    ];
    hasWhite.mockResolvedValueOnce(false);
    const onChange = vi.fn();
    edit(imgs, onChange);
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como principal' }));
    expect(await screen.findByText(/La foto principal debe ser de estudio con fondo blanco/)).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    hasWhite.mockResolvedValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como principal' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(onChange.mock.calls[0][0].find((i: { id: string }) => i.id === 'b').isMain).toBe(true);
  });
});
