import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StepNutritional } from '@/app/dashboard/products/components/steps/StepNutritional';

describe('StepNutritional — exención de información nutricional (agua, Reglamento UE 1169/2011)', () => {
  it('ya no pide marcar «Este producto es agua»: lo decide el sistema por el nombre', () => {
    render(<StepNutritional onNestedChange={vi.fn()} nutritionalExemption={null} />);
    expect(screen.queryByLabelText(/Este producto es agua/)).not.toBeInTheDocument();
  });

  it('con la exención aplicada explica que no hace falta rellenar el paso y oculta el formulario', () => {
    render(<StepNutritional onNestedChange={vi.fn()} nutritionalExemption="WATER" />);
    expect(screen.getByText('No hace falta información nutricional')).toBeInTheDocument();
    expect(screen.queryByText('Nutrientes')).not.toBeInTheDocument();
  });

  it('cuando la exención la deduce el sistema lo dice', () => {
    render(<StepNutritional onNestedChange={vi.fn()} nutritionalExemption="WATER" exemptionDetected />);
    expect(screen.getByText(/Hemos detectado que es un agua/)).toBeInTheDocument();
  });
});
