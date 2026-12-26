import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProfileHubHero } from '@/app/dashboard/profile/components/ProfileHubHero';
import { getPublicStoreUrl } from '@/lib/store-url';

describe('getPublicStoreUrl', () => {
  it('construye la dirección pública con el código del productor', () => {
    expect(getPublicStoreUrl('P-ABC123')).toBe('https://origen.delivery/productores/P-ABC123');
  });
  it('sin código no hay enlace', () => {
    expect(getPublicStoreUrl(null)).toBeNull();
    expect(getPublicStoreUrl('  ')).toBeNull();
  });
});

describe('ProfileHubHero · tienda pública', () => {
  const base = { businessName: 'Finca', completion: 100, pendingItems: 0 };
  it('muestra «Ver mi tienda pública» en pestaña nueva cuando hay enlace', () => {
    render(<ProfileHubHero {...base} storeUrl="https://origen.delivery/productores/P-1" />);
    const link = screen.getByTestId('view-public-store');
    expect(link.getAttribute('href')).toBe('https://origen.delivery/productores/P-1');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });
  it('no lo muestra si la tienda aún no es visible', () => {
    render(<ProfileHubHero {...base} storeUrl={null} />);
    expect(screen.queryByTestId('view-public-store')).toBeNull();
  });
});
