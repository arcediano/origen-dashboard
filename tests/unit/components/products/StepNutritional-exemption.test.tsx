import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StepNutritional } from '@/app/dashboard/products/components/steps/StepNutritional';

describe('StepNutritional — exención de información nutricional (agua, Reglamento UE 1169/2011)', () => {
  it('ofrece marcar «Este producto es agua» y lo notifica', () => {
    const onExemptionChange = vi.fn();
    render(<StepNutritional onNestedChange={vi.fn()} nutritionalExemption={null} onExemptionChange={onExemptionChange} />);
    fireEvent.click(screen.getByLabelText(/Este producto es agua/));
    expect(onExemptionChange).toHaveBeenCalledWith('WATER');
  });

  it('con la exención marcada explica que no hace falta rellenar el paso y oculta el formulario', () => {
    render(<StepNutritional onNestedChange={vi.fn()} nutritionalExemption="WATER" onExemptionChange={vi.fn()} />);
    expect(screen.getByText('No hace falta información nutricional')).toBeInTheDocument();
    expect(screen.queryByText('Nutrientes')).not.toBeInTheDocument();
  });

  it('sin onExemptionChange (onboarding con IA) no se ofrece la exención', () => {
    render(<StepNutritional onNestedChange={vi.fn()} />);
    expect(screen.queryByLabelText(/Este producto es agua/)).not.toBeInTheDocument();
  });
});
