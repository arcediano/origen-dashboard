import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StepNutritional } from '@/app/dashboard/products/components/steps/StepNutritional';

const base = { onNestedChange: () => {}, onExemptionChange: () => {}, completed: false };

describe('StepNutritional · qué falta', () => {
  it('muestra los elementos concretos que faltan', () => {
    render(<StepNutritional {...base} tableOptional missingItems={['Ingredientes (o marca «Es un producto de un solo ingrediente»)', 'Condiciones de conservación']} />);
    const box = screen.getByTestId('nutritional-missing');
    expect(box.textContent).toContain('Condiciones de conservación');
    expect(box.textContent).toContain('Ingredientes');
  });
  it('no muestra el aviso si no falta nada', () => {
    render(<StepNutritional {...base} tableOptional missingItems={[]} />);
    expect(screen.queryByTestId('nutritional-missing')).toBeNull();
  });
});

import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

describe('StepNutritional · un solo ingrediente', () => {
  it('marcar «un solo ingrediente» rellena la lista con el nombre del producto', async () => {
    const onNestedChange = vi.fn();
    render(<StepNutritional {...base} onNestedChange={onNestedChange} tableOptional productName="Edulcorante" />);
    await userEvent.click(screen.getByText('Ingredientes', { selector: 'button, [role=tab], [role=tab] *' }));
    await userEvent.click(screen.getByLabelText(/Es un producto de un solo ingrediente/));
    expect(onNestedChange).toHaveBeenCalledWith('nutritionalInfo', 'ingredients', ['Edulcorante']);
  });

  it('sin nombre de producto no se puede marcar', async () => {
    render(<StepNutritional {...base} tableOptional productName="" />);
    await userEvent.click(screen.getByText('Ingredientes', { selector: 'button, [role=tab], [role=tab] *' }));
    expect((screen.getByLabelText(/Es un producto de un solo ingrediente/) as HTMLInputElement).disabled).toBe(true);
  });
});
