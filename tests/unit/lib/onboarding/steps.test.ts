import { describe, it, expect } from 'vitest';
import {
  ONBOARDING_STEPS,
  getMaxReachableIndex,
  normalizeCompletedSteps,
  parseStepParam,
  resolveInitialStepIndex,
} from '@/lib/onboarding/steps';

describe('pasos del onboarding', () => {
  it('son 3 (ubicación, imagen y envíos): ni documentos ni pagos, que se piden en el panel', () => {
    expect(ONBOARDING_STEPS.map((s) => s.id)).toEqual([1, 2, 3]);
    const titles = ONBOARDING_STEPS.map((s) => s.title).join('|').toLowerCase();
    expect(titles).not.toContain('historia');
    expect(titles).not.toContain('productos');
    expect(titles).not.toContain('capacidad');
    expect(titles).not.toContain('documentaci');
    expect(titles).not.toContain('pagos');
  });
});

describe('parseStepParam', () => {
  it.each([['1', 1], ['2', 2], ['3', 3]])('acepta %s', (raw, expected) => {
    expect(parseStepParam(raw)).toBe(expected);
  });
  it.each(['0', '4', '5', '6', '-1', 'abc', '', '2.5', null, undefined])('rechaza %s', (raw) => {
    expect(parseStepParam(raw as string | null | undefined)).toBeNull();
  });
});

describe('normalizeCompletedSteps', () => {
  it('descarta valores fuera de 1..3 (numeración vieja de 5 pasos), duplicados y ordena', () => {
    expect(normalizeCompletedSteps([5, 1, 1, 6, 7, 0, 3])).toEqual([1, 3]);
    expect(normalizeCompletedSteps(undefined)).toEqual([]);
  });
});

describe('alcance y paso inicial', () => {
  it('máximo alcanzable: siguiente al último completado o currentStep del backend', () => {
    expect(getMaxReachableIndex([], null)).toBe(0);
    expect(getMaxReachableIndex([1, 2], 3)).toBe(2);
    expect(getMaxReachableIndex([1, 2, 3], 3)).toBe(2);
    expect(getMaxReachableIndex([1, 2, 3, 4, 5], 5)).toBe(2);
  });

  it('?step=N manda, pero no más allá de lo alcanzable', () => {
    expect(resolveInitialStepIndex({ urlStep: 2, currentStep: 3, completedSteps: [1, 2] })).toBe(1);
    expect(resolveInitialStepIndex({ urlStep: 3, currentStep: 2, completedSteps: [1] })).toBe(1);
  });

  it('sin ?step= usa currentStep (máx. 3) y sin datos empieza en el 1', () => {
    expect(resolveInitialStepIndex({ urlStep: null, currentStep: 3, completedSteps: [1, 2] })).toBe(2);
    expect(resolveInitialStepIndex({ urlStep: null, currentStep: 9, completedSteps: [1, 2, 3] })).toBe(2);
    expect(resolveInitialStepIndex({ urlStep: null })).toBe(0);
  });
});
