export interface StripePayoutStatus {
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  requirementsDue: string[];
  pendingVerification: boolean;
  disabledReason: string | null;
  bankLast4: string | null;
}

export function getPayoutAccountStage(hasAccount: boolean, status: StripePayoutStatus | null) {
  if (!hasAccount) return 'empty';
  if (!status) return 'unknown';

  const reason = status.disabledReason;
  if (reason && !['requirements.past_due', 'requirements.pending_verification', 'under_review'].includes(reason)) {
    return 'restricted';
  }
  if (!status.detailsSubmitted) return 'incomplete';
  if (status.requirementsDue.length > 0 || reason === 'requirements.past_due') return 'action';
  if (reason === 'requirements.pending_verification' || reason === 'under_review' ||
      (status.pendingVerification && (!status.payoutsEnabled || !status.chargesEnabled))) return 'review';
  if (!status.payoutsEnabled) return 'payouts-disabled';
  if (!status.chargesEnabled) return 'charges-disabled';
  return 'active';
}
