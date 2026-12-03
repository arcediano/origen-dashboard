import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NetContentField } from '@/app/dashboard/products/components/steps/NetContentField';

describe('NetContentField · atajos', () => {
  it('«Docena» pone 12 unidades', () => {
    const onChange = vi.fn();
    render(<NetContentField onChange={onChange} />);
    fireEvent.click(screen.getByTestId('net-content-quick-12'));
    expect(onChange).toHaveBeenCalledWith('netContent', 12);
    expect(onChange).toHaveBeenCalledWith('netContentUnit', 'ud');
  });
  it('«Media docena» pone 6 unidades y se marca activo', () => {
    const onChange = vi.fn();
    const { rerender } = render(<NetContentField onChange={onChange} />);
    fireEvent.click(screen.getByTestId('net-content-quick-6'));
    expect(onChange).toHaveBeenCalledWith('netContent', 6);
    rerender(<NetContentField netContent={6} netContentUnit="ud" onChange={onChange} />);
    expect(screen.getByTestId('net-content-quick-6')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('net-content-quick-12')).toHaveAttribute('aria-pressed', 'false');
  });
});
