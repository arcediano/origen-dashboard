import type { Page } from '@playwright/test';
import type { StripePayoutStatus } from '../../../src/lib/stripe/payout-account-status';

export async function mockStripePayoutStatus(page: Page, readOverrides: () => Partial<StripePayoutStatus>) {
  await page.route(/\/api\/stripe\/status\?.*[&?]include=payout(?:&|$)/, route =>
    route.fulfill({
      json: {
        success: true,
        data: {
          chargesEnabled: true,
          payoutsEnabled: true,
          detailsSubmitted: true,
          requirementsDue: [],
          pendingVerification: false,
          disabledReason: null,
          bankLast4: '1234',
          ...readOverrides(),
        } satisfies StripePayoutStatus,
      },
    }),
  );
}
