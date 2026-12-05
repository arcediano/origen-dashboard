import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ImageWithSpinner } from '@/components/shared/ImageWithSpinner';

const proto = HTMLImageElement.prototype;
const original = {
  complete: Object.getOwnPropertyDescriptor(proto, 'complete'),
  naturalWidth: Object.getOwnPropertyDescriptor(proto, 'naturalWidth'),
};
/** El navegador real da `complete=false` a una imagen recién puesta; el entorno de pruebas la da por completa. */
const fake = (complete: boolean, naturalWidth: number) => {
  Object.defineProperty(proto, 'complete', { configurable: true, get: () => complete });
  Object.defineProperty(proto, 'naturalWidth', { configurable: true, get: () => naturalWidth });
};


describe('ImageWithSpinner', () => {
  beforeEach(() => fake(false, 0));
  afterEach(() => {
    for (const key of ['complete', 'naturalWidth'] as const) {
      if (original[key]) Object.defineProperty(proto, key, original[key]!);
      else delete (proto as unknown as Record<string, unknown>)[key];
    }
  });

  it('muestra spinner mientras carga y lo quita al cargar', () => {
    render(<div className="relative"><ImageWithSpinner src="https://x/a.jpg" alt="Banner" /></div>);
    expect(screen.getByTestId('image-spinner')).toBeInTheDocument();
    fireEvent.load(screen.getByAltText('Banner'));
    expect(screen.queryByTestId('image-spinner')).toBeNull();
  });

  it('una imagen nueva vuelve a enseñar el spinner', () => {
    const { rerender } = render(<div className="relative"><ImageWithSpinner src="https://x/a.jpg" alt="Banner" /></div>);
    fireEvent.load(screen.getByAltText('Banner'));
    rerender(<div className="relative"><ImageWithSpinner src="https://x/b.jpg" alt="Banner" /></div>);
    expect(screen.getByTestId('image-spinner')).toBeInTheDocument();
  });

  it('si falla la carga lo dice en vez de dejar un hueco', () => {
    render(<div className="relative"><ImageWithSpinner src="https://x/a.jpg" alt="Banner" /></div>);
    fireEvent.error(screen.getByAltText('Banner'));
    expect(screen.getByRole('alert')).toHaveTextContent('No se ha podido cargar la imagen');
  });

  describe('imagen que el navegador ya había cargado (caché) antes de que React la enganche', () => {
    it('si ya está cargada al montar, no deja el spinner girando (el «load» no se repite)', () => {
      fake(true, 2400);
      render(<div className="relative"><ImageWithSpinner src="https://x/cache.jpg" alt="Banner" /></div>);
      expect(screen.queryByTestId('image-spinner')).toBeNull();
      expect(screen.getByAltText('Banner').className).toContain('opacity-100');
    });

    it('si ya había fallado al montar, lo dice en vez de quedarse cargando', () => {
      fake(true, 0);
      render(<div className="relative"><ImageWithSpinner src="https://x/rota.jpg" alt="Banner" /></div>);
      expect(screen.getByRole('alert')).toHaveTextContent('No se ha podido cargar la imagen');
    });

    it('si aún no ha terminado, sigue el spinner hasta el «load»', () => {
      fake(false, 0);
      render(<div className="relative"><ImageWithSpinner src="https://x/lenta.jpg" alt="Banner" /></div>);
      expect(screen.getByTestId('image-spinner')).toBeInTheDocument();
      fireEvent.load(screen.getByAltText('Banner'));
      expect(screen.queryByTestId('image-spinner')).toBeNull();
    });
  });
});
