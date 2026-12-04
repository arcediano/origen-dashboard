'use client';

/**
 * @page Finanzas - Créditos y Rewards
 * @description Todo lo de los créditos en una pantalla: saldo y compra, dónut con el porcentaje hacia el próximo premio de
 * Origen Rewards, camino de premios, cómo funciona en tres pasos y últimos movimientos. Poco texto y esquemas visuales
 * (propuesta A + dónut, elegida por el humano el 2026-12-04). Los datos salen de `GET /ai-assist/credits/wallet` y `/rewards`.
 */

import { useCallback, useEffect, useState } from 'react';
import { Coins } from 'lucide-react';
import { Button, PageError, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { AddCreditsModal } from '@/app/dashboard/products/components/ai-onboarding/AddCreditsModal';
import { CreditsLegalNote } from '@/components/shared/CreditsLegalNote';
import { notifyAiCreditsChanged } from '@/hooks/useAiCredits';
import { getCreditsWallet, getRewardsProgress } from '@/lib/api/ai-assist';
import type { CreditEntry, RewardsProgress } from '@/lib/ai-assist/ai-credits';
import { CreditMovements } from './CreditMovements';
import { HowItWorks } from './HowItWorks';
import { RewardsDonut } from './RewardsDonut';
import { RewardsPath } from './RewardsPath';

export default function CreditosPage() {
  const [balance, setBalance] = useState<number | null>(null);
  const [entries, setEntries] = useState<CreditEntry[]>([]);
  const [rewards, setRewards] = useState<RewardsProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [buying, setBuying] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    const [wallet, progress] = await Promise.all([getCreditsWallet(), getRewardsProgress()]);
    if (!wallet) setError(true);
    else {
      setBalance(wallet.balance);
      setEntries(wallet.entries ?? []);
    }
    setRewards(progress?.enabled ? progress : null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="w-full">
      <PageHeader
        title="Créditos y Rewards"
        description="Tu saldo y los premios por vender"
        badgeIcon={Coins}
        badgeText="Finanzas"
        tooltip="Créditos y Rewards"
        tooltipDetailed="Los créditos sirven para el asistente de IA y para la publicidad. Origen Rewards te regala créditos a medida que vendes: cuando una venta supera el plazo de devolución, suma para el siguiente premio."
      />

      <div className={`container mx-auto space-y-4 px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
        {error ? (
          <PageError title="No hemos podido cargar tus créditos" message="Inténtalo de nuevo en unos segundos." onRetry={() => void load()} />
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
              <section aria-label="Tu saldo" className="flex flex-col justify-center gap-1 rounded-3xl bg-origen-bosque p-6 text-white" data-testid="credits-balance">
                <p className="text-sm font-semibold text-white/85">Tu saldo</p>
                <p className="flex items-baseline gap-2">
                  <span className="text-6xl font-extrabold leading-none tabular-nums" aria-live="polite">{loading ? '–' : balance}</span>
                  <span className="text-lg font-semibold">créditos</span>
                </p>
                <p className="text-sm text-white/85">No caducan</p>
                <Button type="button" variant="secondary" size="lg" fullWidth className="mt-4 bg-origen-sol text-origen-bosque hover:bg-origen-sol/90" onClick={() => setBuying(true)} disabled={loading}>
                  Comprar créditos
                </Button>
              </section>

              {rewards && (
                <section aria-labelledby="rewards-path-title" className="rounded-3xl border border-border bg-surface-alt p-5 sm:p-6">
                  <h2 id="rewards-path-title" className="text-base font-bold text-origen-bosque">Tu camino de premios</h2>
                  <div className="mt-4 lg:grid lg:grid-cols-2 lg:items-center lg:gap-8">
                    <RewardsDonut progress={rewards} centered />
                    <div className="mt-6 lg:mx-auto lg:mt-0 lg:w-full lg:max-w-xs"><RewardsPath progress={rewards} side /></div>
                  </div>
                </section>
              )}
            </div>

            <div className="rounded-3xl border border-border bg-surface-alt p-5 sm:p-6">
              <HowItWorks settleDays={rewards?.settleDays ?? 14} />
            </div>

            <div className="rounded-3xl border border-border bg-surface-alt p-5 sm:p-6">
              <CreditMovements entries={entries} />
            </div>

            <CreditsLegalNote variant="purchase" />
          </>
        )}
      </div>

      <AddCreditsModal
        open={buying}
        onOpenChange={setBuying}
        onCreditsPurchased={() => {
          setBuying(false);
          notifyAiCreditsChanged();
          void load();
        }}
      />
    </div>
  );
}
