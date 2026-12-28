import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AiFeedbackNotice, aiFieldLabel, aiFieldStep, photoReason, unrelatedReason, AiFeedbackNoticeSkeleton } from '@/app/dashboard/products/components/AiFeedbackNotice';
import type { AiFeedback } from '@/lib/api/products';

const aiApi = vi.hoisted(() => ({
  getAiAssistQuota: vi.fn(),
  regenerateProductPhoto: vi.fn(),
  suggestProductFix: vi.fn(),
}));
vi.mock('@/lib/api/ai-assist', () => {
  class AiAssistError extends Error {
    constructor(message: string, public code: string | null = null, public status = 0) {
      super(message);
    }
  }
  return { ...aiApi, AiAssistError };
});
vi.mock('@/app/dashboard/products/components/ai-onboarding/AddCreditsModal', () => ({
  AddCreditsModal: ({ open }: { open: boolean }) => (open ? <div data-testid="add-credits-modal" /> : null),
}));

const feedback = (over: Partial<AiFeedback> = {}): AiFeedback => ({
  kind: 'NEEDS_CORRECTION',
  problems: [
    { field: 'fullDescription', message: 'Quita la promesa de salud' },
    { field: '', message: 'Falta la imagen principal' },
  ],
  attempt: 1,
  createdAt: '2026-11-17T10:00:00Z',
  ...over,
});

describe('AiFeedbackNotice', () => {
  it('agrupa los requisitos pendientes (stock, precio…) con acciones directas, sin pulsar nada antes', () => {
    render(
      <AiFeedbackNotice
        feedback={feedback()}
        productId="p1"
        blockers={[
          { id: 'stock', stepId: 'pricing', message: 'El producto debe tener stock disponible (mayor que 0)' },
          { id: 'description', stepId: 'basic', message: 'La descripción debe tener al menos 100 caracteres' },
        ]}
      />,
    );
    expect(screen.getByText(/Para poder enviarlo a revisión \(2 pendientes\)/)).toBeInTheDocument();
    // Stock editable en el propio panel.
    expect(screen.getByLabelText('Stock disponible')).toBeInTheDocument();
    // El resto, con enlace directo al paso.
    expect(screen.getAllByRole('link', { name: /Ir a «.*»/ })[0]).toHaveAttribute(
      'href',
      '/dashboard/products/p1/edit?step=basic',
    );
    // El requisito sin campo de la IA ya no se duplica.
    expect(screen.queryByText(/Falta la imagen principal/)).toBeNull();
  });

  it('lista los problemas con el nombre del campo en castellano, nunca la key', () => {
    render(<AiFeedbackNotice feedback={feedback()} productId="p1" />);
    expect(screen.getByText('Hay datos que debes corregir')).toBeInTheDocument();
    expect(screen.getByText('Descripción')).toBeInTheDocument();
    expect(screen.queryByText(/fullDescription/)).toBeNull();
    expect(screen.getByText(/Falta la imagen principal/)).toBeInTheDocument();
  });

  it('explica que al reenviar se revisa de nuevo en segundos e indica el nº de revisión', () => {
    render(<AiFeedbackNotice feedback={feedback({ attempt: 2 })} productId="p1" />);
    expect(screen.getByText(/revisión nº 2/)).toBeInTheDocument();
    expect(screen.getByText(/lo revisaremos de nuevo en unos segundos/)).toBeInTheDocument();
  });

  it('en el detalle enlaza a la edición; en la edición salta al paso del campo', () => {
    const { unmount } = render(<AiFeedbackNotice feedback={feedback()} productId="p1" />);
    // Sin botón «Corregir ahora»: cada problema lleva su acción directa.
    expect(screen.queryByRole('link', { name: /Corregir ahora/ })).toBeNull();
    expect(screen.getByRole('link', { name: /Ir a «/ })).toHaveAttribute(
      'href',
      '/dashboard/products/p1/edit?step=basic',
    );
    unmount();

    const onJump = vi.fn();
    render(<AiFeedbackNotice feedback={feedback()} productId="p1" onJumpToStep={onJump} />);
    fireEvent.click(screen.getByRole('button', { name: /Ir a «Básico»/ }));
    expect(onJump).toHaveBeenCalledWith('basic');
    expect(screen.queryByRole('link', { name: /Corregir ahora/ })).toBeNull();
  });

  it('una reversión del admin lo dice claramente', () => {
    render(
      <AiFeedbackNotice
        feedback={feedback({ kind: 'REVERTED', problems: [{ field: '', message: 'La foto no corresponde' }] })}
        productId="p1"
      />,
    );
    expect(screen.getByText('Un administrador ha revertido la publicación')).toBeInTheDocument();
    expect(screen.getByText(/La foto no corresponde/)).toBeInTheDocument();
  });

  it('mapea campos a etiqueta y paso', () => {
    expect(aiFieldLabel('productionInfo.story')).toBe('Historia del producto');
    expect(aiFieldStep('productionInfo.story')).toBe('production');
    expect(aiFieldLabel('algo_raro')).toBeNull();
  });

  describe('foto principal bloqueada', () => {
    const photoFeedback = () =>
      feedback({
        problems: [
          {
            field: 'mainImage',
            message: 'La foto principal no cumple el estándar de catálogo (fondo de cocina).',
            imageUrl: 'https://cdn/rechazada.jpg',
          },
        ],
      });

    beforeEach(() => {
      vi.clearAllMocks();
      aiApi.getAiAssistQuota.mockResolvedValue({ enabled: true, used: 1, total: 3 });
    });

    it('muestra la foto rechazada y propone generar una con IA gastando 1 crédito', async () => {
      render(
        <AiFeedbackNotice feedback={photoFeedback()} productId="p1" onJumpToStep={vi.fn()} onPhotoRegenerated={vi.fn()} />,
      );
      expect(screen.getByText('La foto principal no cumple el estándar de catálogo')).toBeInTheDocument();
      expect(screen.getByText(/fondo de cocina/)).toBeInTheDocument();
      expect(screen.getByAltText('Foto principal actual')).toHaveAttribute('src', 'https://cdn/rechazada.jpg');
      expect(screen.getByRole('button', { name: /Subir otra foto/ })).toBeInTheDocument();
      expect(await screen.findByText(/te quedan 2/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Generar con IA · 1 crédito/ })).toBeEnabled();
    });

    it('al generar entrega la foto nueva para ponerla como principal y avisa de volver a publicar', async () => {
      const onPhoto = vi.fn();
      aiApi.regenerateProductPhoto.mockResolvedValue({ key: 'k/new.jpg', url: 'https://cdn/new.jpg' });
      render(<AiFeedbackNotice feedback={photoFeedback()} productId="p1" onJumpToStep={vi.fn()} onPhotoRegenerated={onPhoto} />);
      fireEvent.click(await screen.findByRole('button', { name: /Generar con IA/ }));
      await waitFor(() => expect(onPhoto).toHaveBeenCalledWith({ key: 'k/new.jpg', url: 'https://cdn/new.jpg' }));
      expect(aiApi.regenerateProductPhoto).toHaveBeenCalledWith('p1');
      expect(await screen.findByTestId('ai-photo-done')).toHaveTextContent(/vuelve a publicar/);
    });

    it('sin créditos ofrece conseguirlos en vez de generar', async () => {
      aiApi.getAiAssistQuota.mockResolvedValue({ enabled: true, used: 3, total: 3 });
      render(<AiFeedbackNotice feedback={photoFeedback()} productId="p1" onJumpToStep={vi.fn()} onPhotoRegenerated={vi.fn()} />);
      fireEvent.click(await screen.findByRole('button', { name: /Conseguir créditos/ }));
      expect(screen.getByTestId('add-credits-modal')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Generar con IA/ })).toBeNull();
    });

    it('si falla la generación muestra el error y no da la foto por buena', async () => {
      const onPhoto = vi.fn();
      aiApi.regenerateProductPhoto.mockRejectedValue(new Error('No se ha podido generar una foto válida'));
      render(<AiFeedbackNotice feedback={photoFeedback()} productId="p1" onJumpToStep={vi.fn()} onPhotoRegenerated={onPhoto} />);
      fireEvent.click(await screen.findByRole('button', { name: /Generar con IA/ }));
      expect(await screen.findByRole('alert')).toHaveTextContent(/No se ha podido generar/);
      expect(onPhoto).not.toHaveBeenCalled();
    });

    it('en el detalle la opción de la IA se ve desde el primer momento, sin pulsar «Corregir ahora»', async () => {
      render(<AiFeedbackNotice feedback={photoFeedback()} productId="p1" onPhotoRegenerated={vi.fn()} />);
      expect(screen.getByTestId('ai-photo-block')).toBeInTheDocument();
      expect(screen.getByText('Que lo haga la IA')).toBeInTheDocument();
      expect(await screen.findByRole('button', { name: /Generar con IA · 1 crédito/ })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Subir otra foto/ })).toHaveAttribute(
        'href',
        '/dashboard/products/p1/edit',
      );
    });

    it('en el detalle, tras generar guarda la foto y ofrece «Volver a publicar» en un clic', async () => {
      const onPhoto = vi.fn().mockResolvedValue(undefined);
      const onResubmit = vi.fn().mockResolvedValue(undefined);
      aiApi.regenerateProductPhoto.mockResolvedValue({ key: 'k/new.jpg', url: 'https://cdn/new.jpg' });
      render(
        <AiFeedbackNotice feedback={photoFeedback()} productId="p1" onPhotoRegenerated={onPhoto} onResubmit={onResubmit} />,
      );
      fireEvent.click(await screen.findByRole('button', { name: /Generar con IA/ }));
      fireEvent.click(await screen.findByTestId('ai-photo-resubmit'));
      await waitFor(() => expect(onResubmit).toHaveBeenCalled());
      expect(onPhoto).toHaveBeenCalledWith({ key: 'k/new.jpg', url: 'https://cdn/new.jpg' });
    });

    it('si guardar la foto falla, muestra el error y no ofrece volver a publicar', async () => {
      aiApi.regenerateProductPhoto.mockResolvedValue({ key: 'k/new.jpg', url: 'https://cdn/new.jpg' });
      render(
        <AiFeedbackNotice
          feedback={photoFeedback()}
          productId="p1"
          onPhotoRegenerated={vi.fn().mockRejectedValue(new Error('No se pudo guardar'))}
          onResubmit={vi.fn()}
        />,
      );
      fireEvent.click(await screen.findByRole('button', { name: /Generar con IA/ }));
      expect(await screen.findByRole('alert')).toHaveTextContent(/No se pudo guardar/);
      expect(screen.queryByTestId('ai-photo-resubmit')).toBeNull();
    });

    it('photoReason deja solo el motivo, sin la invitación final', () => {
      expect(
        photoReason(
          'La foto principal no cumple el estándar de catálogo (proporción no válida; fondo no blanco). Sube otra foto o deja que la IA genere una nueva a partir de esta (usa 1 crédito).',
        ),
      ).toBe('proporción no válida; fondo no blanco');
    });
  });

  describe('recomendación de alérgenos (la IA nunca los modifica)', () => {
    const allergenFeedback = (): AiFeedback =>
      feedback({
        problems: [
          {
            field: 'nutritionalInfo.allergens',
            message: 'Declara el alérgeno Lácteos.',
            suggestedValues: ['Lácteos'],
          },
        ],
      });

    it('muestra la recomendación con el campo en castellano y deja decidir al productor', () => {
      const onApply = vi.fn();
      const onJump = vi.fn();
      render(
        <AiFeedbackNotice
          feedback={allergenFeedback()}
          productId="p1"
          onJumpToStep={onJump}
          onApplyAllergens={onApply}
        />,
      );
      expect(screen.getByTestId('ai-allergen-suggestion')).toBeInTheDocument();
      expect(screen.getByText(/La IA no modifica los alérgenos/)).toBeInTheDocument();
      expect(onApply).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: /Revisar yo mismo/ }));
      expect(onJump).toHaveBeenCalledWith('nutritional');
    });

    it('«Añadir» aplica solo lo que falta y lo confirma', async () => {
      const onApply = vi.fn();
      render(
        <AiFeedbackNotice
          feedback={allergenFeedback()}
          productId="p1"
          onJumpToStep={vi.fn()}
          currentAllergens={['Gluten']}
          onApplyAllergens={onApply}
        />,
      );
      fireEvent.click(screen.getByTestId('ai-allergen-apply'));
      expect(onApply).toHaveBeenCalledWith(['Lácteos']);
      expect(await screen.findByText(/Alérgenos añadidos a tu ficha/)).toBeInTheDocument();
    });

    it('con los alérgenos ya añadidos a la ficha no cuentan como algo por corregir', () => {
      render(
        <AiFeedbackNotice feedback={allergenFeedback()} productId="p1" currentAllergens={['Gluten', 'Lácteos']} />,
      );
      expect(screen.getByText(/Alérgenos añadidos a tu ficha/)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /listo para volver a enviarse/ })).toBeInTheDocument();
      expect(screen.queryByTestId('ai-allergen-apply')).toBeNull();
    });

    it('los campos nutritionalInfo.* tienen etiqueta y paso', () => {
      expect(aiFieldLabel('nutritionalInfo.ingredients')).toBe('Ingredientes');
      expect(aiFieldStep('nutritionalInfo.allergens')).toBe('nutritional');
    });
  });

  describe('aprobación parcial', () => {
    it('explica que lo bueno ya está publicado y qué queda por rehacer', () => {
      render(
        <AiFeedbackNotice
          feedback={feedback({
            kind: 'PARTIAL',
            problems: [{ field: 'fullDescription', message: 'Quita la promesa de salud' }],
          })}
          productId="p1"
        />,
      );
      expect(screen.getByText('Hemos publicado parte de tus cambios')).toBeInTheDocument();
      expect(screen.getByTestId('ai-partial-note')).toHaveTextContent(/sigue a la venta/);
      expect(screen.getByTestId('ai-partial-note')).toHaveTextContent(/queda 1 campo/);
      expect(screen.getByText('Descripción')).toBeInTheDocument();
    });
  });

  describe('foto sin relación con el producto', () => {
    const unrelatedFeedback = (): AiFeedback =>
      feedback({
        problems: [
          {
            field: 'mainImage',
            message:
              'La foto principal no parece corresponder a «Miel de romero» (se ve: un paisaje de montaña). El asistente de IA no puede generar una foto de producto a partir de una imagen que no tiene relación con él. Sube una foto real del producto.',
            imageUrl: 'https://cdn/x.jpg',
            unrelated: true,
          },
        ],
      });

    beforeEach(() => {
      vi.clearAllMocks();
      aiApi.getAiAssistQuota.mockResolvedValue({ enabled: true, used: 0, total: 3 });
    });

    it('avisa de que no hay relación, de que no se gasta crédito y NO ofrece generar con IA', () => {
      render(<AiFeedbackNotice feedback={unrelatedFeedback()} productId="p1" onPhotoRegenerated={vi.fn()} />);
      expect(screen.getByTestId('ai-photo-unrelated')).toBeInTheDocument();
      expect(screen.getByText('La foto no tiene relación con el producto')).toBeInTheDocument();
      expect(screen.getByTestId('ai-photo-unrelated-note')).toHaveTextContent(/En la foto se ve un paisaje de montaña\./);
      expect(screen.getByTestId('ai-photo-unrelated-note')).toHaveTextContent(/ningún crédito/);
      expect(screen.queryByRole('button', { name: /Generar con IA/ })).toBeNull();
      expect(screen.getByRole('link', { name: /Subir una foto real del producto/ })).toBeInTheDocument();
    });

    it('en el formulario el botón lleva al paso de imágenes', () => {
      const onJump = vi.fn();
      render(
        <AiFeedbackNotice feedback={unrelatedFeedback()} productId="p1" onJumpToStep={onJump} onPhotoRegenerated={vi.fn()} />,
      );
      fireEvent.click(screen.getByRole('button', { name: /Subir una foto real del producto/ }));
      expect(onJump).toHaveBeenCalledWith('images');
    });

    it('unrelatedReason extrae qué se ve', () => {
      expect(unrelatedReason('x (se ve: una persona) y')).toBe('En la foto se ve una persona.');
      expect(unrelatedReason('sin detalle')).toBe('');
    });
  });

  describe('subir otra foto (directo, con requisitos)', () => {
    const photoFeedback = (): AiFeedback =>
      feedback({
        problems: [
          { field: 'mainImage', message: 'La foto principal no cumple el estándar de catálogo (fondo de cocina).', imageUrl: 'https://cdn/x.jpg' },
        ],
      });

    beforeEach(() => {
      vi.clearAllMocks();
      aiApi.getAiAssistQuota.mockResolvedValue({ enabled: true, used: 0, total: 3 });
      URL.createObjectURL = vi.fn(() => 'blob:preview');
    });

    const pick = (file: File) => fireEvent.change(screen.getByTestId('ai-photo-file'), { target: { files: [file] } });

    it('muestra desde el principio lo que debe cumplir la foto para ser aceptada', () => {
      render(<AiFeedbackNotice feedback={photoFeedback()} productId="p1" onUploadPhoto={vi.fn()} onPhotoRegenerated={vi.fn()} />);
      const req = screen.getByTestId('ai-photo-requirements');
      expect(req).toHaveTextContent('Para que la foto sea aceptada');
      expect(req).toHaveTextContent(/fondo blanco/i);
      expect(req).toHaveTextContent(/cuadrada/i);
      expect(req).toHaveTextContent(/800 px/);
    });

    it('rechaza un archivo que no es imagen sin subir nada y explica por qué', async () => {
      const onUpload = vi.fn();
      render(<AiFeedbackNotice feedback={photoFeedback()} productId="p1" onUploadPhoto={onUpload} onPhotoRegenerated={vi.fn()} />);
      pick(new File(['x'], 'doc.pdf', { type: 'application/pdf' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(/JPG, PNG o WebP/);
      expect(onUpload).not.toHaveBeenCalled();
    });

    it('con una foto válida la entrega al padre y confirma que ya es la principal', async () => {
      const onUpload = vi.fn().mockResolvedValue(undefined);
      const original = globalThis.Image;
      // jsdom no decodifica imágenes: simulamos una de 1000×1000.
      globalThis.Image = class {
        width = 1000;
        height = 1000;
        naturalWidth = 1000;
        naturalHeight = 1000;
        onload: (() => void) | null = null;
        set src(_v: string) {
          setTimeout(() => this.onload?.(), 0);
        }
      } as unknown as typeof Image;
      try {
        render(<AiFeedbackNotice feedback={photoFeedback()} productId="p1" onUploadPhoto={onUpload} onPhotoRegenerated={vi.fn()} />);
        const file = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
        pick(file);
        await waitFor(() => expect(onUpload).toHaveBeenCalledWith(file, 'blob:preview'));
        expect(await screen.findByTestId('ai-photo-done')).toHaveTextContent(/Tu foto ya es la foto principal/);
      } finally {
        globalThis.Image = original;
      }
    });
  });

  describe('sin parpadeos al cargar', () => {
    it('el marcador de sitio ocupa el lugar del aviso y avisa a los lectores de pantalla de que carga', () => {
      render(<AiFeedbackNoticeSkeleton />);
      expect(screen.getByTestId('ai-feedback-skeleton')).toHaveAttribute('aria-busy', 'true');
    });

    it('el botón de generar está en su sitio pero deshabilitado hasta conocer el cupo (no cambia de golpe)', async () => {
      let resolveQuota: (v: unknown) => void = () => undefined;
      aiApi.getAiAssistQuota.mockReturnValue(new Promise((r) => (resolveQuota = r)));
      render(
        <AiFeedbackNotice
          feedback={feedback({ problems: [{ field: 'mainImage', message: 'La foto principal no cumple el estándar de catálogo (fondo).', imageUrl: 'https://cdn/x.jpg' }] })}
          productId="p1"
          onPhotoRegenerated={vi.fn()}
        />,
      );
      const btn = screen.getByRole('button', { name: /Generar con IA · 1 crédito/ });
      expect((btn as HTMLButtonElement).disabled).toBe(true);
      resolveQuota({ enabled: true, used: 0, total: 3 });
      await waitFor(() =>
        expect((screen.getByRole('button', { name: /Generar con IA · 1 crédito/ }) as HTMLButtonElement).disabled).toBe(false),
      );
    });
  });
});

describe('AiFeedbackNotice · cambio propuesto por la IA (aplicar con un clic)', () => {
  const fixFeedback = (): AiFeedback => ({
    kind: 'NEEDS_CORRECTION',
    problems: [
      {
        field: 'productionInfo.origin',
        message: 'El campo de origen habla de «granos ecológicos», pero no hay certificación ecológica.',
        suggestedFix: { field: 'productionInfo.origin', corrected: 'Provincia de Madrid' },
      },
    ],
    attempt: 1,
    createdAt: '2026-12-02T10:00:00Z',
  });

  it('muestra «ahora → propuesto» y un botón para aplicar el cambio', () => {
    render(
      <AiFeedbackNotice
        feedback={fixFeedback()}
        productId="p1"
        onApplyTextFix={vi.fn()}
        currentTextValues={{ 'productionInfo.origin': 'Granos ecológicos de Madrid' }}
      />,
    );
    const proposal = screen.getByTestId('ai-fix-proposal');
    expect(proposal).toHaveTextContent('Granos ecológicos de Madrid');
    expect(proposal).toHaveTextContent('Provincia de Madrid');
    expect(screen.getByTestId('ai-fix-apply')).toBeInTheDocument();
  });

  it('«Aplicar este cambio» envía el campo y el texto propuesto y lo confirma', async () => {
    const onApplyTextFix = vi.fn().mockResolvedValue(undefined);
    render(<AiFeedbackNotice feedback={fixFeedback()} productId="p1" onApplyTextFix={onApplyTextFix} />);
    fireEvent.click(screen.getByTestId('ai-fix-apply'));
    await waitFor(() => expect(onApplyTextFix).toHaveBeenCalledWith('productionInfo.origin', 'Provincia de Madrid'));
    // El aviso aplicado desaparece de la lista y la cabecera pasa a «listo para volver a enviarse».
    await waitFor(() => expect(screen.queryByTestId('ai-problem')).toBeNull());
    expect(screen.queryByTestId('ai-fix-apply')).toBeNull();
    expect(screen.getByRole('heading', { name: /listo para volver a enviarse/ })).toBeInTheDocument();
  });

  it('con varios avisos, al aplicar uno solo se quita ese y el contador baja', async () => {
    const onApplyTextFix = vi.fn().mockResolvedValue(undefined);
    const fb = fixFeedback();
    fb.problems = [
      ...fb.problems,
      { field: 'netContent', message: 'Indica el formato de venta', suggestedFix: { field: 'netContent', corrected: '12 ud' } },
    ] as AiFeedback['problems'];
    render(<AiFeedbackNotice feedback={fb} productId="p1" onApplyTextFix={onApplyTextFix} />);
    expect(screen.getAllByTestId('ai-problem')).toHaveLength(2);
    fireEvent.click(screen.getAllByTestId('ai-fix-apply')[0]);
    await waitFor(() => expect(screen.getAllByTestId('ai-problem')).toHaveLength(1));
    expect(screen.getByText(/Solo hay 1 cosa/)).toBeInTheDocument();
    expect(screen.getByTestId('ai-problem')).toHaveTextContent(/Formato de venta/);
  });

  it('los avisos antiguos sobre el nombre de la finca (que no se puede editar) no se muestran', () => {
    const fb = fixFeedback();
    fb.problems = [
      ...fb.problems,
      { field: 'productionInfo.farmName', message: 'El nombre de la finca incluye «ecológicos».', suggestedFix: { field: 'productionInfo.farmName', corrected: '' } },
    ] as AiFeedback['problems'];
    render(<AiFeedbackNotice feedback={fb} productId="p1" />);
    expect(screen.getAllByTestId('ai-problem')).toHaveLength(1);
    expect(screen.queryByText(/finca/)).toBeNull();
  });

  it('formato de venta: muestra «12 unidades» legible y aplica «12 ud»', async () => {
    const onApplyTextFix = vi.fn().mockResolvedValue(undefined);
    const fb = fixFeedback();
    fb.problems = [
      { field: 'netContent', message: 'Indica el formato de venta', suggestedFix: { field: 'netContent', corrected: '12 ud' } },
    ] as AiFeedback['problems'];
    render(<AiFeedbackNotice feedback={fb} productId="p1" onApplyTextFix={onApplyTextFix} currentTextValues={{ netContent: '' }} />);
    expect(screen.getByTestId('ai-fix-proposal')).toHaveTextContent('12 unidades');
    expect(screen.getByTestId('ai-problem')).toHaveTextContent('Formato de venta');
    fireEvent.click(screen.getByTestId('ai-fix-apply'));
    await waitFor(() => expect(onApplyTextFix).toHaveBeenCalledWith('netContent', '12 ud'));
  });

  it('si no se puede guardar avisa y deja reintentar o editarlo a mano', async () => {
    const onApplyTextFix = vi.fn().mockRejectedValue(new Error('x'));
    render(<AiFeedbackNotice feedback={fixFeedback()} productId="p1" onApplyTextFix={onApplyTextFix} />);
    fireEvent.click(screen.getByTestId('ai-fix-apply'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/No se ha podido aplicar/);
    expect(screen.getByTestId('ai-fix-apply')).toBeInTheDocument();
  });

  it('el acceso al paso es un botón/enlace de 44 px (no un enlace subrayado) y dice «Editarlo yo»', () => {
    render(<AiFeedbackNotice feedback={fixFeedback()} productId="p1" onJumpToStep={vi.fn()} onApplyTextFix={vi.fn()} />);
    const go = screen.getByRole('button', { name: /Editarlo yo en «Producción»/ });
    expect(go.className).toContain('min-h-11');
    expect(go.className).not.toContain('underline');
  });

  it('sin propuesta de la IA sigue habiendo acceso directo al paso del campo', () => {
    render(
      <AiFeedbackNotice
        feedback={{ kind: 'NEEDS_CORRECTION', problems: [{ field: 'productionInfo.story', message: 'Añade más detalle' }], attempt: 1, createdAt: '2026-12-02T10:00:00Z' }}
        productId="p1"
        onJumpToStep={vi.fn()}
      />,
    );
    expect(screen.queryByTestId('ai-fix-apply')).toBeNull();
    expect(screen.getByRole('button', { name: /Ir a «Producción»/ })).toBeInTheDocument();
  });
});

describe('AiFeedbackNotice · foto validada por el equipo', () => {
  it('avisa de que la foto es válida y ofrece volver a enviar (sin pedir otra foto)', async () => {
    const onResubmit = vi.fn();
    render(
      <AiFeedbackNotice
        feedback={{ kind: 'NEEDS_CORRECTION', problems: [], attempt: 2, createdAt: '2026-12-02T10:00:00Z', photoApproved: true }}
        productId="p1"
        onResubmit={onResubmit}
      />,
    );
    expect(screen.getByTestId('ai-photo-approved')).toHaveTextContent(/Nuestro equipo ha revisado tu foto y es válida/);
    expect(screen.getByRole('heading', { name: /listo para volver a enviarse/ })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('ai-photo-approved-resubmit'));
    expect(onResubmit).toHaveBeenCalled();
  });
});

describe('AiFeedbackNotice · «Proponer un cambio» en avisos sin texto corregido (avisos antiguos)', () => {
  const oldFeedback = (): AiFeedback => ({
    kind: 'NEEDS_CORRECTION',
    problems: [
      {
        field: 'productionInfo.productionMethod',
        message: 'Dice «ecológicos» sin certificación. Añádela o quita la palabra.',
      },
    ],
    attempt: 1,
    createdAt: '2026-12-02T10:00:00Z',
  });
  const html = '<p>Las gallinas viven en libertad, todos ellos ecológicos.</p>';

  beforeEach(() => aiApi.suggestProductFix.mockReset());

  it('ofrece «Proponer un cambio», lo pide a la IA y luego deja aplicarlo con un clic (texto sin etiquetas HTML)', async () => {
    aiApi.suggestProductFix.mockResolvedValue({
      field: 'productionInfo.productionMethod',
      corrected: '<p>Las gallinas viven en libertad.</p>',
      alreadyFixed: false,
    });
    const onApplyTextFix = vi.fn().mockResolvedValue(undefined);
    render(
      <AiFeedbackNotice
        feedback={oldFeedback()}
        productId="p1"
        onApplyTextFix={onApplyTextFix}
        currentTextValues={{ 'productionInfo.productionMethod': html }}
      />,
    );
    expect(screen.queryByTestId('ai-fix-apply')).toBeNull();
    fireEvent.click(screen.getByTestId('ai-fix-request'));
    await waitFor(() => expect(aiApi.suggestProductFix).toHaveBeenCalledWith('p1', 'productionInfo.productionMethod'));
    const proposal = await screen.findByTestId('ai-fix-proposal');
    expect(proposal).toHaveTextContent('Las gallinas viven en libertad.');
    expect(proposal).not.toHaveTextContent('<p>');
    fireEvent.click(screen.getByTestId('ai-fix-apply'));
    await waitFor(() =>
      expect(onApplyTextFix).toHaveBeenCalledWith('productionInfo.productionMethod', '<p>Las gallinas viven en libertad.</p>'),
    );
    expect(screen.queryByTestId('ai-fix-request')).toBeNull();
  });

  it('si el texto ya está corregido lo dice y no ofrece aplicar nada', async () => {
    aiApi.suggestProductFix.mockResolvedValue({ field: 'productionInfo.productionMethod', corrected: html, alreadyFixed: true });
    render(
      <AiFeedbackNotice feedback={oldFeedback()} productId="p1" onApplyTextFix={vi.fn()} currentTextValues={{ 'productionInfo.productionMethod': html }} />,
    );
    fireEvent.click(screen.getByTestId('ai-fix-request'));
    expect(await screen.findByTestId('ai-fix-already')).toBeInTheDocument();
    expect(screen.queryByTestId('ai-fix-apply')).toBeNull();
    expect(screen.queryByTestId('ai-fix-request')).toBeNull();
  });

  it('si falla la petición avisa y deja reintentar', async () => {
    aiApi.suggestProductFix.mockRejectedValueOnce(new Error('x'));
    render(<AiFeedbackNotice feedback={oldFeedback()} productId="p1" onApplyTextFix={vi.fn()} currentTextValues={{}} />);
    fireEvent.click(screen.getByTestId('ai-fix-request'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/No hemos podido preparar el cambio/);
    expect(screen.getByTestId('ai-fix-request')).toBeInTheDocument();
  });

  it('no ofrece proponer en campos que no son de texto del productor ni cuando el aviso ya trae la propuesta', () => {
    const fb: AiFeedback = {
      kind: 'NEEDS_CORRECTION',
      problems: [
        { field: 'category', message: 'La categoría no encaja' },
        {
          field: 'productionInfo.origin',
          message: 'Habla de granos ecológicos',
          suggestedFix: { field: 'productionInfo.origin', corrected: 'Provincia de Madrid' },
        },
      ],
      attempt: 1,
      createdAt: '2026-12-02T10:00:00Z',
    };
    render(<AiFeedbackNotice feedback={fb} productId="p1" onApplyTextFix={vi.fn()} currentTextValues={{}} />);
    expect(screen.queryByTestId('ai-fix-request')).toBeNull();
    expect(screen.getByTestId('ai-fix-apply')).toBeInTheDocument();
  });

  it('sin forma de aplicar cambios (onApplyTextFix) no ofrece la propuesta', () => {
    render(<AiFeedbackNotice feedback={oldFeedback()} productId="p1" />);
    expect(screen.queryByTestId('ai-fix-request')).toBeNull();
  });
});
