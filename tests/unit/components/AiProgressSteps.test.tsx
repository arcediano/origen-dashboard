import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import { AiProgressSteps, useStageProgress } from '@/app/dashboard/products/components/ai-onboarding/AiProgressSteps';

afterEach(() => vi.useRealTimers());

describe('AiProgressSteps', () => {
  const stages = ['Leyendo', 'Redactando', 'Comprobando'];

  it('marca las etapas hechas, la actual y las pendientes, y anuncia solo la actual', () => {
    render(<AiProgressSteps stages={stages} current={1} />);
    const items = screen.getByTestId('ai-progress-steps').querySelectorAll('li');
    expect(Array.from(items).map((li) => li.getAttribute('data-state'))).toEqual(['done', 'active', 'pending']);
    expect(screen.getByRole('status')).toHaveTextContent('Redactando');
  });

  it('acota el índice a las etapas existentes', () => {
    render(<AiProgressSteps stages={stages} current={99} />);
    expect(screen.getByRole('status')).toHaveTextContent('Comprobando');
  });
});

describe('useStageProgress', () => {
  it('avanza cada intervalo mientras está activo y se queda en la última etapa', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useStageProgress(3, 1000, true));
    expect(result.current).toBe(0);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(1);
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current).toBe(2);
  });

  it('vuelve a la primera etapa al dejar de estar activo', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ active }) => useStageProgress(3, 1000, active), {
      initialProps: { active: true },
    });
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current).toBe(2);
    rerender({ active: false });
    expect(result.current).toBe(0);
  });
});
