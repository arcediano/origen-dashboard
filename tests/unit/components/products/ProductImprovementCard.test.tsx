import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { photoMock, copyMock, labelMock, quotaMock } = vi.hoisted(() => ({
  photoMock: vi.fn(),
  copyMock: vi.fn(),
  labelMock: vi.fn(),
  quotaMock: vi.fn(),
}));

vi.mock('@/lib/api/ai-assist', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/ai-assist')>();
  return {
    ...actual,
    improveProductPhoto: photoMock,
    improveProductCopy: copyMock,
    improveProductLabel: labelMock,
    getAiAssistQuota: quotaMock,
  };
});
vi.mock('@/lib/ai-assist/resize-label-image', () => ({
  resizeLabelImage: vi.fn().mockResolvedValue({ mediaType: 'image/jpeg', data: 'QUJD' }),
}));
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({ AddCreditsModal: () => null }));

import { ProductImprovementCard } from '@/app/dashboard/products/components/ProductImprovementCard';

const product = {
  id: 'p1',
  name: 'Edulcorante',
  mainImage: { id: 'img1', url: 'https://cdn/a.jpg', isMain: true, sortOrder: 0 },
  fullDescription: '<p>Edulcorante</p>',
  categoryName: 'Pescados y Mariscos',
  nutritionalInfo: undefined,
  nutritionalExemption: null,
} as never;

const apply = () => ({ onApplyPhoto: vi.fn().mockResolvedValue(undefined), onApplyCopy: vi.fn().mockResolvedValue(undefined), onApplyLabel: vi.fn().mockResolvedValue(undefined) });

describe('ProductImprovementCard («Mejorar con IA» en una ficha existente)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    quotaMock.mockResolvedValue({ enabled: true, used: 0, total: 5 });
  });

  it('ofrece foto y descripción marcadas, la etiqueta sin marcar, y muestra el coste y los créditos', async () => {
    render(<ProductImprovementCard product={product} {...apply()} />);
    expect((screen.getByLabelText(/Foto con fondo blanco/) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText(/Descripción y categoría/) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText(/Alérgenos e ingredientes/) as HTMLInputElement).checked).toBe(false);
    expect(await screen.findByText(/2 créditos · tienes 5/)).toBeTruthy();
  });

  it('no se muestra si la ficha no tiene nada que mejorar', () => {
    const complete = {
      ...(product as object),
      mainImage: undefined,
      fullDescription: `<p>${'x'.repeat(300)}</p>`,
      nutritionalInfo: { allergens: ['Lácteos'], ingredients: ['leche'] },
    } as never;
    const { container } = render(<ProductImprovementCard product={complete} {...apply()} />);
    expect(container.firstChild).toBeNull();
  });

  it('lanza las mejoras marcadas, enseña las propuestas y solo guarda al pulsar «Usar esta propuesta»', async () => {
    const user = userEvent.setup();
    photoMock.mockResolvedValue({ key: 'k', url: 'https://cdn/b.jpg' });
    copyMock.mockResolvedValue({ fullDescription: '<p>Edulcorante en comprimidos para café y té.</p>', categoryId: 'c1', categoryName: 'Despensa', subcategoryId: null, subcategoryName: null });
    const handlers = apply();
    render(<ProductImprovementCard product={product} {...handlers} />);
    await user.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    expect(await screen.findByText(/Edulcorante en comprimidos/)).toBeTruthy();
    expect(screen.getByAltText('Foto propuesta por la IA')).toBeTruthy();
    expect(labelMock).not.toHaveBeenCalled();
    expect(handlers.onApplyCopy).not.toHaveBeenCalled();

    const [usePhoto, useCopy] = screen.getAllByRole('button', { name: 'Usar esta propuesta' });
    await user.click(usePhoto);
    await waitFor(() => expect(handlers.onApplyPhoto).toHaveBeenCalledWith({ key: 'k', url: 'https://cdn/b.jpg' }));
    await user.click(useCopy);
    await waitFor(() => expect(handlers.onApplyCopy).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'c1' })));
  });

  it('si una mejora falla lo explica (sin cobro) y las demás siguen su curso', async () => {
    const user = userEvent.setup();
    photoMock.mockRejectedValue(new Error('No se ha podido mejorar la foto sin cambiar el producto. No se ha gastado ningún crédito.'));
    copyMock.mockResolvedValue({ fullDescription: '<p>Texto.</p>', categoryId: 'c1', categoryName: 'Despensa', subcategoryId: null, subcategoryName: null });
    render(<ProductImprovementCard product={product} {...apply()} />);
    await user.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    expect(await screen.findByText(/No se ha gastado ningún crédito/)).toBeTruthy();
    expect(screen.getByText('Texto.')).toBeTruthy();
  });

  it('la etiqueta exige una foto antes de poder lanzarla', async () => {
    const user = userEvent.setup();
    render(<ProductImprovementCard product={product} {...apply()} />);
    await user.click(screen.getByLabelText(/Foto con fondo blanco/));
    await user.click(screen.getByLabelText(/Descripción y categoría/));
    await user.click(screen.getByLabelText(/Alérgenos e ingredientes/));
    expect((screen.getByRole('button', { name: 'Mejorar con IA' }) as HTMLButtonElement).disabled).toBe(true);
    const input = document.querySelectorAll('input[type="file"]')[1] as HTMLInputElement;
    labelMock.mockResolvedValue({ nutritionalInfo: { allergens: ['Lácteos'], ingredients: ['leche'] } });
    await user.upload(input, new File(['x'], 'etiqueta.jpg', { type: 'image/jpeg' }));
    await user.click(screen.getByRole('button', { name: 'Mejorar con IA' }));
    expect(await screen.findByText(/Lácteos/)).toBeTruthy();
    expect(labelMock).toHaveBeenCalledWith('p1', expect.objectContaining({ ingredients: { mediaType: 'image/jpeg', data: 'QUJD' } }));
  });

  it('con menos créditos de los necesarios avisa y bloquea el botón', async () => {
    quotaMock.mockResolvedValue({ enabled: true, used: 5, total: 5 });
    render(<ProductImprovementCard product={product} {...apply()} />);
    expect(await screen.findByText(/No te llegan los créditos/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Mejorar con IA' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
