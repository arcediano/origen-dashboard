import { describe, expect, it } from 'vitest';
import { splitVerificationSteps, type VerificationStep } from '@/app/dashboard/profile/verification/verification-utils';

describe('splitVerificationSteps', () => {
  const mk = (key: VerificationStep['key'], state: VerificationStep['state']): VerificationStep => ({ key, title: key, description: '', state });

  it('destaca el primer error antes que un pendiente anterior y agrupa lo hecho', () => {
    const { next, rest, done } = splitVerificationSteps([mk('activity', 'done'), mk('censal', 'todo'), mk('declaration', 'error'), mk('payments', 'waiting')]);
    expect(next?.key).toBe('declaration');
    expect(rest.map((s) => s.key)).toEqual(['censal', 'payments']);
    expect(done.map((s) => s.key)).toEqual(['activity']);
  });

  it('sin nada que hacer por el productor no hay paso destacado', () => {
    const { next, rest } = splitVerificationSteps([mk('activity', 'done'), mk('censal', 'waiting')]);
    expect(next).toBeNull();
    expect(rest.map((s) => s.key)).toEqual(['censal']);
  });
});
