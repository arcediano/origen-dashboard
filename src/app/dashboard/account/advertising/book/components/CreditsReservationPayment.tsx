/**
 * @component CreditsReservationPayment
 * @description Último paso de la reserva cuando se paga con créditos (sin tarjeta): muestra el saldo, avisa si faltan créditos
 * (con acceso a comprarlos) y confirma. El débito es atómico en el servidor; si no alcanza, los días no quedan retenidos.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import { Coins } from 'lucide-react';
import { Alert, AlertDescription, Button } from '@arcediano/ux-library';
import { CreditsLegalNote } from '@/components/shared/CreditsLegalNote';
import { formatCredits } from '@/lib/ad-reservation-flow';
import { getCreditsWallet } from '@/lib/api/ai-assist';
import { confirmReservation, createReservation, type CreateReservationInput, type ReservationSummary } from '@/lib/api/ad-reservations';
import { AddCreditsModal } from '@/app/dashboard/products/components/ai-onboarding/AddCreditsModal';

export interface CreditsReservationPaymentProps {
  input: CreateReservationInput;
  totalCredits: number;
  onPaid: (summary: ReservationSummary) => void;
  onBack: () => void;
}

export function CreditsReservationPayment({ input, totalCredits, onPaid, onBack }: CreditsReservationPaymentProps) {
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);

  const load = useCallback(() => {
    getCreditsWallet().then((w) => setBalance(w ? w.balance : null));
  }, []);
  useEffect(load, [load]);

  const missing = balance === null ? 0 : Math.max(0, totalCredits - balance);

  const pay = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await createReservation(input);
    if (res.error || !res.data) {
      setError(res.error ?? 'No se ha podido crear la reserva.');
      setBusy(false);
      load();
      return;
    }
    const confirmed = await confirmReservation(res.data.campaignId);
    setBusy(false);
    if (confirmed.error || !confirmed.data) {
      setError(confirmed.error ?? 'No se ha podido confirmar la reserva.');
      return;
    }
    onPaid(confirmed.data);
  };

  return (
    <div className="space-y-4" data-testid="credits-payment">
      <div className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface-alt p-4">
        <Coins className="h-5 w-5 shrink-0 text-hoja-tinta" aria-hidden="true" />
        <p className="text-sm text-origen-oscuro">
          {balance === null ? (
            'Comprobando tu saldo…'
          ) : (
            <>Tu saldo: <strong className="text-origen-bosque">{formatCredits(balance)}</strong>. Esta reserva cuesta <strong className="text-origen-bosque">{formatCredits(totalCredits)}</strong>.</>
          )}
        </p>
      </div>

      <CreditsLegalNote variant="reservation" />

      {missing > 0 && (
        <Alert variant="warning">
          <AlertDescription>
            Te {missing === 1 ? 'falta' : 'faltan'} {formatCredits(missing)}.{' '}
            <button type="button" className="font-medium underline underline-offset-2" onClick={() => setBuying(true)}>
              Añadir créditos
            </button>
          </AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <Button type="button" variant="outline" onClick={onBack} disabled={busy}>Volver</Button>
        <Button type="button" variant="primary" disabled={busy || missing > 0 || balance === null} loading={busy} loadingText="Reservando…" onClick={() => void pay()}>
          Reservar por {formatCredits(totalCredits)}
        </Button>
      </div>

      <AddCreditsModal open={buying} onOpenChange={setBuying} onCreditsPurchased={load} />
    </div>
  );
}
