import { describe, expect, it } from 'vitest';
import { monthlyCollected, splitHistory } from '@/app/dashboard/finanzas/finance-metrics';
import type { SellerPayoutHistoryItem } from '@/lib/api/orders';

const item = (over: Partial<SellerPayoutHistoryItem>): SellerPayoutHistoryItem => ({
  orderId: 'o',
  orderNumber: 'ORG-1',
  createdAt: '2026-11-01T00:00:00Z',
  netAmount: 10,
  status: 'executed',
  transferScheduledAt: null,
  transferExecutedAt: null,
  transferReversedAt: null,
  refundedAt: null,
  refundedAmount: null,
  ...over,
});

describe('finance-metrics', () => {
  it('reparte el neto por estado: cobrado, programado y retenido; revertidos y reembolsados no cuentan', () => {
    const split = splitHistory([
      item({ status: 'executed', netAmount: 100 }),
      item({ status: 'scheduled', netAmount: 20 }),
      item({ status: 'scheduled', netAmount: 5, payoutFreeze: { frozen: true } as SellerPayoutHistoryItem['payoutFreeze'] }),
      item({ status: 'reversed', netAmount: 50 }),
      item({ status: 'refunded', netAmount: 30 }),
    ]);
    expect(split).toEqual({ collected: 100, scheduled: 20, held: 5 });
  });

  it('agrupa lo cobrado por mes natural y rellena con ceros los meses sin cobros', () => {
    const now = new Date(2026, 11, 4);
    const points = monthlyCollected(
      [
        item({ netAmount: 10.1, transferExecutedAt: '2026-12-02T10:00:00' }),
        item({ netAmount: 5.2, transferExecutedAt: '2026-12-03T10:00:00' }),
        item({ netAmount: 40, transferExecutedAt: '2026-10-15T10:00:00' }),
        item({ netAmount: 99, transferExecutedAt: '2025-01-15T10:00:00' }),
        item({ status: 'scheduled', netAmount: 70, transferScheduledAt: '2026-12-20T10:00:00' }),
      ],
      3,
      now,
    );
    expect(points).toEqual([
      { month: '2026-10', cobrado: 40 },
      { month: '2026-11', cobrado: 0 },
      { month: '2026-12', cobrado: 15.3 },
    ]);
  });
});
