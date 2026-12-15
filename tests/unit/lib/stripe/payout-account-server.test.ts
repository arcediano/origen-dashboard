import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkAccountStatus } from '../../../../src/lib/stripe/server';

const retrieve = vi.hoisted(() => vi.fn());
vi.mock('stripe', () => ({
  default: class {
    accounts = { retrieve };
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  retrieve.mockReset();
});

describe('checkAccountStatus payout details', () => {
  it('only exposes the default settlement bank suffix and deduplicated requirements', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_mock');
    retrieve.mockResolvedValue({
      charges_enabled: true,
      payouts_enabled: false,
      details_submitted: true,
      default_currency: 'eur',
      requirements: { currently_due: ['external_account'], past_due: ['external_account'] },
      external_accounts: {
        data: [
          { object: 'card', currency: 'eur', default_for_currency: true, last4: '0011' },
          { object: 'bank_account', currency: 'usd', default_for_currency: true, last4: '2233' },
          { object: 'bank_account', currency: 'eur', default_for_currency: false, last4: '4455' },
          { object: 'bank_account', currency: 'eur', default_for_currency: true, last4: '6677', account_holder_name: 'Test' },
        ],
      },
    });

    expect(await checkAccountStatus('acct_test', true)).toEqual({
      chargesEnabled: true,
      payoutsEnabled: false,
      detailsSubmitted: true,
      requiresAction: false,
      requirementsDue: ['external_account'],
      pendingVerification: false,
      disabledReason: null,
      bankLast4: '6677',
    });
    expect(await checkAccountStatus('acct_test')).toEqual({
      chargesEnabled: true,
      payoutsEnabled: false,
      detailsSubmitted: true,
      requiresAction: false,
    });
  });

  it('does not infer a bank when Stripe does not expose a default one', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_mock');
    retrieve.mockResolvedValue({
      default_currency: 'eur',
      external_accounts: { data: [{ object: 'bank_account', currency: 'eur', last4: '1234' }] },
    });

    expect(await checkAccountStatus('acct_test', true)).toMatchObject({ bankLast4: null });
  });
});
