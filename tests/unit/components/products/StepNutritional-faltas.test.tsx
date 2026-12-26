import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StepNutritional } from '@/app/dashboard/products/components/steps/StepNutritional';

const base = { onNestedChange: () => {}, onExemptionChange: () => {}, completed: false };

describe('StepNutritional · qué falta', () => {
  it('muestra los elementos concretos que faltan', () => {
    render(<StepNutritional {...base} tableOptional missingItems={['Ingredientes (si es un producto simple, escribe el propio producto)', 'Condiciones de conservación']} />);
    const box = screen.getByTestId('nutritional-missing');
    expect(box.textContent).toContain('Condiciones de conservación');
    expect(box.textContent).toContain('Ingredientes');
  });
  it('no muestra el aviso si no falta nada', () => {
    render(<StepNutritional {...base} tableOptional missingItems={[]} />);
    expect(screen.queryByTestId('nutritional-missing')).toBeNull();
  });
});
