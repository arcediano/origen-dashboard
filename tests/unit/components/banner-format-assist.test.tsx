import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const dims = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/validations/image-quality', async (orig) => ({
  ...(await orig<typeof import('@/lib/validations/image-quality')>()),
  getImageDimensions: (...a: unknown[]) => dims.get(...a),
}));
const adaptPhotoWithAi = vi.fn();
const getAiAssistQuota = vi.fn();
vi.mock('@/lib/api/ai-assist', () => {
  class AiAssistError extends Error {
    constructor(message: string, public code: string | null, public status: number) { super(message); }
  }
  return { AiAssistError, adaptPhotoWithAi: (...a: unknown[]) => adaptPhotoWithAi(...a), getAiAssistQuota: (...a: unknown[]) => getAiAssistQuota(...a) };
});
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({
  AddCreditsModal: ({ open }: { open: boolean }) => (open ? <div>modal-creditos</div> : null),
}));

import { checkBannerFile } from '@/lib/validations/banner-check';
import { BannerFormatAssist } from '@/app/dashboard/profile/components/BannerFormatAssist';

const file = new File([new Uint8Array(10)], 'tienda.jpg', { type: 'image/jpeg' });

describe('checkBannerFile (la cabecera debe ser panorámica y de 1600×600 como mínimo)', () => {
  it('rechaza una imagen vertical o cuadrada sin ofrecer adaptarla (quedaría mal)', async () => {
    dims.get.mockResolvedValue({ width: 1000, height: 1500 });
    const r = await checkBannerFile(file);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.message).toMatch(/horizontal/);
    expect(!r.ok && r.adaptable).toBe(false);
  });
  it('una apaisada grande no panorámica sí es adaptable con IA', async () => {
    dims.get.mockResolvedValue({ width: 3000, height: 2000 });
    const r = await checkBannerFile(file);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.adaptable).toBe(true);
    expect(!r.ok && r.message).not.toMatch(/Recórtala/);
  });
  it('rechaza una panorámica demasiado pequeña', async () => {
    dims.get.mockResolvedValue({ width: 1200, height: 400 });
    const r = await checkBannerFile(file);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.message).toMatch(/1600x600/);
  });
  it('acepta una panorámica de tamaño suficiente y no bloquea si no se puede leer', async () => {
    dims.get.mockResolvedValue({ width: 2400, height: 800 });
    expect(await checkBannerFile(file)).toEqual({ ok: true });
    dims.get.mockRejectedValue(new Error('x'));
    expect(await checkBannerFile(file)).toEqual({ ok: true });
  });
});

describe('BannerFormatAssist', () => {
  beforeEach(() => { vi.clearAllMocks(); getAiAssistQuota.mockResolvedValue({ enabled: true, used: 1, total: 3 }); });

  it('enseña el error y adapta la imagen con el asistente (modo banner), avisando del crédito', async () => {
    const adapted = new File([new Uint8Array(5)], 'tienda-ia.jpg', { type: 'image/jpeg' });
    adaptPhotoWithAi.mockResolvedValue(adapted);
    const onAdapted = vi.fn();
    render(<BannerFormatAssist file={file} message="La imagen es vertical" onAdapted={onAdapted} onDismiss={vi.fn()} />);
    expect(screen.getByText('La imagen es vertical')).toBeTruthy();
    const btn = await screen.findByRole('button', { name: /Adaptar con IA \(1 crédito\)/ });
    await waitFor(() => expect(screen.getByText(/te quedan 2/)).toBeTruthy());
    fireEvent.click(btn);
    await waitFor(() => expect(onAdapted).toHaveBeenCalledWith(adapted));
    expect(adaptPhotoWithAi).toHaveBeenCalledWith(file, 'banner');
  });

  it('canAdapt=false: no ofrece «Adaptar con IA» y avisa de que no se gasta crédito', async () => {
    render(<BannerFormatAssist file={file} message="x" canAdapt={false} onAdapted={vi.fn()} onDismiss={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /Adaptar con IA/ })).toBeNull();
    expect(screen.getByText(/No se ha gastado ningún crédito/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Elegir otra imagen' })).toBeTruthy();
  });

  it('sin créditos abre la compra en vez de llamar a la IA', async () => {
    getAiAssistQuota.mockResolvedValue({ enabled: true, used: 3, total: 3 });
    render(<BannerFormatAssist file={file} message="x" onAdapted={vi.fn()} onDismiss={vi.fn()} />);
    const btn = await screen.findByRole('button', { name: /Adaptar con IA/ });
    await waitFor(() => expect(screen.getByText(/te quedan 0/)).toBeTruthy());
    fireEvent.click(btn);
    expect(await screen.findByText('modal-creditos')).toBeTruthy();
    expect(adaptPhotoWithAi).not.toHaveBeenCalled();
  });

  it('si el servidor no puede, lo dice y no sube nada; «Elegir otra imagen» cierra el aviso', async () => {
    const { AiAssistError } = await import('@/lib/api/ai-assist');
    adaptPhotoWithAi.mockRejectedValue(new AiAssistError('No hemos podido. No se ha gastado ningún crédito.', null, 422));
    const onAdapted = vi.fn();
    const onDismiss = vi.fn();
    render(<BannerFormatAssist file={file} message="x" onAdapted={onAdapted} onDismiss={onDismiss} />);
    fireEvent.click(await screen.findByRole('button', { name: /Adaptar con IA/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha gastado ningún crédito');
    expect(onAdapted).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Elegir otra imagen' }));
    expect(onDismiss).toHaveBeenCalled();
  });
});
