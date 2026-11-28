import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { IMAGE_QUALITY_PRESETS } from '@/lib/validations/image-quality';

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
