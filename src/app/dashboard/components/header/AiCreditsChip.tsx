/**
 * @component AiCreditsChip
 * @description Saldo de créditos siempre visible en la cabecera, con recarga en un toque (así el productor no descubre que
 * no tiene créditos justo al intentar usar el asistente o reservar publicidad). Solo para productores con el asistente
 * activo. Área táctil de 44 px. Tono verde suave de la marca, con el icono de monedas + «créditos» para que no se
 * confunda con un saldo de dinero.
 */

'use client';

import { ADS_ENABLED } from '@/lib/ads-enabled';
import { useState } from 'react';
import { Coins } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useAiCredits, notifyAiCreditsChanged } from '@/hooks/useAiCredits';
import { creditsLabel } from '@/lib/ai-assist/credit-costs';
import { AddCreditsModal } from '@/app/dashboard/products/components/ai-onboarding/AddCreditsModal';

/** Botón del saldo (presentacional): en pantallas estrechas solo muestra el número. */
export function AiCreditsChipButton({
  remaining,
  low,
  onClick,
  className,
}: {
  remaining: number;
  low: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="ai-credits-chip"
      aria-label={`${creditsLabel(remaining)}. Añadir créditos`}
      title={ADS_ENABLED ? 'Créditos (asistente de IA y publicidad) · Añadir créditos' : 'Créditos del asistente de IA · Añadir créditos'}
      className={cn(
        'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera',
        low
          ? 'border-origen-mandarina/50 bg-origen-mandarina/10 text-feedback-warning-text hover:bg-origen-mandarina/20'
          : 'border-origen-pradera/40 bg-origen-pradera/15 text-hoja-tinta hover:bg-origen-pradera/25',
        className,
      )}
    >
      <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="tabular-nums">{remaining}</span>
      <span aria-hidden="true" className="hidden text-xs font-medium sm:inline">
        {remaining === 1 ? 'crédito' : 'créditos'}
      </span>
    </button>
  );
}

export function AiCreditsChip({ className }: { className?: string }) {
  const { user } = useAuth();
  const isProducer = user?.role === 'PRODUCER';
  const { quota, remaining } = useAiCredits(isProducer);
  const [open, setOpen] = useState(false);

  if (!isProducer || !quota?.enabled || remaining === null) return null;

  return (
    <>
      <AiCreditsChipButton remaining={remaining} low={remaining < 3} onClick={() => setOpen(true)} className={className} />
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
