import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AdBannerPreview } from '@/app/dashboard/account/publicidad/reservar/components/AdBannerPreview';

const base = { imageUrl: 'https://cdn/b.jpg', headline: 'Queso curado', tagline: 'Madurado en cueva', ctaText: 'Descubrir' };

describe('AdBannerPreview', () => {
  it.each(['WIDE', 'SLIM', 'CARD'] as const)('muestra titular, botón y la etiqueta «Publicidad» en %s', (format) => {
    render(<AdBannerPreview format={format} device="desktop" {...base} />);
    const preview = screen.getByTestId('ad-banner-preview');
    expect(preview).toHaveAttribute('data-format', format);
    expect(preview).toHaveTextContent('Queso curado');
    expect(preview).toHaveTextContent('Descubrir');
    expect(preview).toHaveTextContent('Publicidad');
  });

  it('en móvil limita el ancho y sin imagen ni texto enseña marcadores', () => {
    render(<AdBannerPreview format="WIDE" device="mobile" imageUrl={null} headline="" tagline="" ctaText="" />);
    const preview = screen.getByTestId('ad-banner-preview');
    expect(preview.className).toMatch(/max-w-\[340px\]/);
    expect(preview).toHaveTextContent('Tu titular aquí');
    expect(preview.querySelector('img')).toBeNull();
  });
});
