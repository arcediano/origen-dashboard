import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/', useSearchParams: () => new URLSearchParams() }));
vi.mock('@/app/dashboard/products/components/steps/VariantsEditor', () => ({ VariantsEditor: () => null }));

import { StepPricingInventory } from '@/app/dashboard/products/components/steps/StepPricingInventory';

const base = { basePrice: 4.9, stock: 10, hasVariants: false, saleMode: 'UNIT' };
const renderStep = (extra: Record<string, unknown>) =>
  render(<StepPricingInventory formData={{ ...base, ...extra }} onInputChange={vi.fn()} onNestedChange={vi.fn()} />);

describe('Stock con formato de venta · qué es «1 unidad»', () => {
  it('docena: el stock se mide en docenas y se explica', () => {
    renderStep({ netContent: 12, netContentUnit: 'ud' });
    expect(screen.getByText(/Stock actual \(en docenas\)/)).toBeInTheDocument();
    expect(screen.getByTestId('stock-format-hint')).toHaveTextContent(/cada unidad de stock es 1 docena \(12 unidades\)/);
    expect(screen.getByTestId('stock-format-hint')).toHaveTextContent(/10 docenas/);
  });

  it('sin formato de venta: el texto de siempre, sin aviso', () => {
    renderStep({});
    expect(screen.getByText('Stock actual')).toBeInTheDocument();
    expect(screen.queryByTestId('stock-format-hint')).toBeNull();
  });

  it('envase con peso: «envases de 500 g»', () => {
    renderStep({ netContent: 500, netContentUnit: 'g' });
    expect(screen.getByText(/Stock actual \(en envases de 500 g\)/)).toBeInTheDocument();
  });
});
