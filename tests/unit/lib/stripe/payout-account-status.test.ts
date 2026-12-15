import { describe, expect, it } from 'vitest';
import { getPayoutAccountStage, type StripePayoutStatus } from '../../../../src/lib/stripe/payout-account-status';

const enabled: StripePayoutStatus = {
  chargesEnabled: true,
  payoutsEnabled: true,
  detailsSubmitted: true,
  requirementsDue: [],
  pendingVerification: false,
  disabledReason: null,
  bankLast4: '1234',
};

describe('getPayoutAccountStage', () => {
  it('distinguishes no account from a linked account whose status could not be loaded', () => {
    expect(getPayoutAccountStage(false, null)).toBe('empty');
    expect(getPayoutAccountStage(true, null)).toBe('unknown');
  });

  it.each([
    ['active', {}],
    ['payouts-disabled', { payoutsEnabled: false }],
    ['charges-disabled', { chargesEnabled: false }],
    ['incomplete', { detailsSubmitted: false }],
    ['action', { requirementsDue: ['external_account'] }],
    ['action', { disabledReason: 'requirements.past_due' }],
    ['review', { disabledReason: 'requirements.pending_verification', payoutsEnabled: false }],
    ['review', { pendingVerification: true, payoutsEnabled: false }],
    ['restricted', { disabledReason: 'rejected.other' }],
  ] satisfies Array<[string, Partial<StripePayoutStatus>]>)('returns %s for the Stripe status', (stage, patch) => {
    expect(getPayoutAccountStage(true, { ...enabled, ...patch })).toBe(stage);
  });
});
