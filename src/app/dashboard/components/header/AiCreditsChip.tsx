/**
 * @component AiCreditsChip
 * @description Saldo de créditos del asistente de IA siempre visible en la cabecera, con recarga en un toque (así el
 * productor no descubre que no tiene créditos justo al intentar usar el asistente). Solo para productores con el
 * asistente activo. Área táctil de 44 px.
 */

'use client';

import { useState } from 'react';
import { Coins } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useAiCredits, notifyAiCreditsChanged } from '@/hooks/useAiCredits';
import { creditsLabel } from '@/lib/ai-assist/credit-costs';
import { AddCreditsModal } from '@/app/dashboard/products/components/ai-onboarding/AddCreditsModal';

export function AiCreditsChip({ className }: { className?: string }) {
  const { user } = useAuth();
  const isProducer = user?.role === 'PRODUCER';
  const { quota, remaining } = useAiCredits(isProducer);
  const [open, setOpen] = useState(false);

  if (!isProducer || !quota?.enabled || remaining === null) return null;

  const low = remaining < 3;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="ai-credits-chip"
        aria-label={`${creditsLabel(remaining)} del asistente de IA. Añadir créditos`}
        title="Créditos del asistente de IA · Añadir créditos"
        className={cn(
          'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera',
          low
            ? 'border-origen-mandarina/50 bg-origen-mandarina/10 text-feedback-warning-text hover:bg-origen-mandarina/20'
            : 'border-border-subtle bg-surface text-origen-bosque hover:bg-origen-pradera/10',
          className,
        )}
      >
        <Coins className="h-4 w-4" aria-hidden="true" />
        <span className="tabular-nums">{remaining}</span>
        <span className="sr-only">créditos</span>
      </button>
      <AddCreditsModal
        open={open}
        onOpenChange={setOpen}
        onCreditsPurchased={() => {
          setOpen(false);
          notifyAiCreditsChanged();
        }}
      />
    </>
  );
}
