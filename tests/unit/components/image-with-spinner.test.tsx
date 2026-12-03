import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ImageWithSpinner } from '@/components/shared/ImageWithSpinner';

describe('ImageWithSpinner', () => {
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
});
