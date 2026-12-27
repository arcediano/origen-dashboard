/**
 * Hallazgo de la revisión funcional (2026-12-21): el formulario daba por completos el paso nutricional (sin ingredientes
 * ni conservación) y el de precio (sin stock), pero el servidor exige ambos al enviar a revisión: «¡Todo completado!»
 * y después un rechazo. Ahora el cliente pide lo mismo que el servidor.
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useProductForm } from '@/hooks/useProductForm';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

describe('useProductForm — requisitos de publicación alineados con el servidor', () => {
  it('con información nutricional pero sin ingredientes, el paso pide los ingredientes', () => {
    const { result } = renderHook(() => useProductForm());
    act(() => {
      result.current.handleInputChange('nutritionalInfo', { servingSizeValue: 100, servingSizeUnit: 'g', calories: 120, ingredients: [], allergens: [] });
    });
    const errors = result.current.getStepErrors('nutritional');
    expect(errors.some((e) => /Ingredientes/.test(e))).toBe(true);
    // La conservación ya no bloquea (decisión 2026-12-27): es opcional.
    expect(errors.some((e) => /conservación/.test(e))).toBe(false);
    expect(result.current.completedTabs.nutritional).toBe(false);
  });

  it('con ingredientes y conservación el paso queda completo; un agua exenta no pide nada', () => {
    const { result } = renderHook(() => useProductForm());
    act(() => {
      result.current.handleInputChange('nutritionalInfo', { servingSizeValue: 100, servingSizeUnit: 'g', calories: 120, ingredients: ['Tomate'], storageInstructions: 'Lugar fresco', allergens: [] });
    });
    expect(result.current.getStepErrors('nutritional')).toEqual([]);
    expect(result.current.completedTabs.nutritional).toBe(true);

    const water = renderHook(() => useProductForm());
    act(() => water.result.current.handleInputChange('nutritionalExemption', 'WATER'));
    expect(water.result.current.getStepErrors('nutritional')).toEqual([]);
    expect(water.result.current.completedTabs.nutritional).toBe(true);
  });

  it('sin stock el paso de precio no se da por completo', () => {
    const { result } = renderHook(() => useProductForm());
    act(() => {
      result.current.handleInputChange('basePrice', 4.5);
      result.current.handleInputChange('stock', 0);
    });
    expect(result.current.completedTabs.pricing).toBe(false);
    act(() => result.current.handleInputChange('stock', 10));
    expect(result.current.completedTabs.pricing).toBe(true);
  });
});

describe('useProductForm — la lista de ingredientes no se exige en productos de un solo ingrediente', () => {
  const info = { servingSizeValue: 100, servingSizeUnit: 'g', calories: 140, ingredients: [], storageInstructions: 'Lugar fresco', allergens: [] };

  it('con la subcategoría «huevos» el paso nutricional queda completo sin ingredientes', () => {
    const { result } = renderHook(() => useProductForm());
    act(() => {
      result.current.handleInputChange('subcategorySlug', 'huevos');
      result.current.handleInputChange('nutritionalInfo', info);
    });
    expect(result.current.getStepErrors('nutritional')).toEqual([]);
    expect(result.current.completedTabs.nutritional).toBe(true);
  });

  it('con un queso se siguen pidiendo, y la conservación ya no bloquea', () => {
    const { result } = renderHook(() => useProductForm());
    act(() => {
      result.current.handleInputChange('subcategorySlug', 'quesos');
      result.current.handleInputChange('nutritionalInfo', info);
    });
    expect(result.current.getStepErrors('nutritional').some((e: string) => /Ingredientes/.test(e))).toBe(true);

    const huevos = renderHook(() => useProductForm());
    act(() => {
      huevos.result.current.handleInputChange('subcategorySlug', 'huevos');
      huevos.result.current.handleInputChange('nutritionalInfo', { ...info, storageInstructions: '' });
    });
    expect(huevos.result.current.getStepErrors('nutritional')).toEqual([]);
  });
});
