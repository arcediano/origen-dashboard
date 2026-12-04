import { describe, expect, it } from 'vitest';
import { buildPath, formatSigned, movementLabel, percentToNext } from '@/lib/ai-assist/rewards-view';
import type { RewardsProgress } from '@/lib/ai-assist/ai-credits';

const progress: RewardsProgress = {
  enabled: true,
  netSalesCents: 31200,
  granted: [],
  next: { code: 'SALES_50000', thresholdCents: 50000, credits: 5, remainingCents: 18800 },
  firstSale: { credits: 2, reached: true },
  milestones: [
    { code: 'SALES_25000', thresholdCents: 25000, credits: 3, reached: true },
    { code: 'SALES_50000', thresholdCents: 50000, credits: 5, reached: false },
    { code: 'SALES_100000', thresholdCents: 100000, credits: 10, reached: false },
  ],
  recurring: { afterCents: 1000000, everyCents: 100000, credits: 5 },
  settleDays: 14,
};

describe('rewards-view', () => {
  it('porcentaje hacia el próximo premio, acotado a 0–100', () => {
    expect(percentToNext(progress)).toBe(62);
    expect(percentToNext({ ...progress, netSalesCents: 0 })).toBe(0);
    expect(percentToNext({ ...progress, netSalesCents: 999999 })).toBe(100);
  });

  it('el camino marca alcanzados, el siguiente y los bloqueados', () => {
    const path = buildPath(progress);
    expect(path.map((n) => [n.label, n.state])).toEqual([
      ['1.ª venta', 'reached'],
      [expect.stringContaining('250'), 'reached'],
      [expect.stringContaining('500'), 'next'],
      [expect.stringContaining('1.000'), 'locked'],
    ]);
    expect(path[2].credits).toBe(5);
  });

  it('sin primera venta ni hitos, el camino está vacío', () => {
    expect(buildPath({ ...progress, firstSale: undefined, milestones: undefined })).toEqual([]);
  });

  it('etiquetas y signos de los movimientos', () => {
    expect(movementLabel('REWARD')).toBe('Premio de Origen Rewards');
    expect(movementLabel('XYZ')).toBe('Movimiento de créditos');
    expect(formatSigned(3)).toBe('+3');
    expect(formatSigned(-1)).toBe('−1');
    expect(formatSigned(0)).toBe('0');
  });
});
