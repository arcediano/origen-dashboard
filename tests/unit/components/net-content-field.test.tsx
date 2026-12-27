import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NetContentField } from '@/app/dashboard/products/components/steps/NetContentField';

describe('NetContentField · atajos', () => {
  it('«Docena» pone 12 unidades', () => {
    const onChange = vi.fn();
    render(<NetContentField onChange={onChange} />);
    fireEvent.click(screen.getByTestId('net-content-quick-12ud'));
    expect(onChange).toHaveBeenCalledWith('netContent', 12);
    expect(onChange).toHaveBeenCalledWith('netContentUnit', 'ud');
  });
  it('«Media docena» pone 6 unidades y se marca activo', () => {
    const onChange = vi.fn();
    const { rerender } = render(<NetContentField onChange={onChange} />);
    fireEvent.click(screen.getByTestId('net-content-quick-6ud'));
    expect(onChange).toHaveBeenCalledWith('netContent', 6);
    rerender(<NetContentField netContent={6} netContentUnit="ud" onChange={onChange} />);
    expect(screen.getByTestId('net-content-quick-6ud')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('net-content-quick-12ud')).toHaveAttribute('aria-pressed', 'false');
  });
  it('«1 kg» y «1 l» rellenan cantidad y unidad distintas aunque la cantidad sea la misma', () => {
    const onChange = vi.fn();
    const { rerender } = render(<NetContentField onChange={onChange} />);
    fireEvent.click(screen.getByTestId('net-content-quick-1kg'));
    expect(onChange).toHaveBeenCalledWith('netContent', 1);
    expect(onChange).toHaveBeenCalledWith('netContentUnit', 'kg');
    rerender(<NetContentField netContent={1} netContentUnit="kg" onChange={onChange} />);
    expect(screen.getByTestId('net-content-quick-1kg')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('net-content-quick-1l')).toHaveAttribute('aria-pressed', 'false');
  });
});
