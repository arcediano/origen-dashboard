/**
 * @component ReservationPayment
 * @description Último paso de la reserva: paga con la tarjeta guardada (un clic, con 3D Secure si el banco lo pide) o con una
 * tarjeta nueva (Payment Element). El cobro se hace al crear la reserva y los días quedan retenidos 15 minutos; el estado final
 * se confirma siempre contra Stripe en el servidor.
 */

'use client';

import { useEffect, useMemo, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { CreditCard } from 'lucide-react';
import { Alert, AlertDescription, Button } from '@arcediano/ux-library';
import { formatEur } from '@/lib/ad-reservation-flow';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { getAiCreditCards } from '@/lib/api/ai-assist';
import { cardBrandLabel, cardExpiry, isCardExpired, type AiSavedCard } from '@/lib/ai-assist/ai-credits';
import {
  confirmReservation,
  createReservation,
  type CreateReservationInput,
  type ReservationResult,
  type ReservationSummary,
} from '@/lib/api/ad-reservations';

let stripePromise: ReturnType<typeof loadStripe> | null = null;
function getStripe() {
  if (!stripePromise) stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '');
  return stripePromise;
}

export interface ReservationPaymentProps {
  input: CreateReservationInput;
  totalCents: number;
  onPaid: (summary: ReservationSummary) => void;
  onBack: () => void;
}

/** Tarjeta nueva: el PaymentIntent ya existe (reserva retenida); aquí solo se confirma en el navegador. */
function NewCardForm({ reservation, onPaid }: { reservation: ReservationResult; onPaid: (s: ReservationSummary) => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async () => {
    if (!stripe || !elements || paying) return;
    setPaying(true);
    setError(null);
    const { error: confirmError } = await stripe.confirmPayment({ elements, redirect: 'if_required' });
    if (confirmError) {
      setError(confirmError.message ?? 'No se ha podido procesar el pago. Inténtalo de nuevo.');
      setPaying(false);
      return;
    }
    const confirmed = await confirmReservation(reservation.campaignId);
    if (confirmed.error || !confirmed.data) {
      setError(confirmed.error ?? 'No se ha podido confirmar el pago.');
      setPaying(false);
      return;
    }
    onPaid(confirmed.data);
  };

  return (
    <div className="space-y-4">
      <PaymentElement options={{ wallets: { applePay: 'never', googlePay: 'never' } }} />
      <p className="text-sm text-text-subtle">
        Tienes {reservation.holdMinutes} minutos para completar el pago; pasado ese tiempo los días se liberan.
      </p>
      {error && (
        <Alert variant="error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Button type="button" variant="primary" fullWidth disabled={!stripe || paying} loading={paying} loadingText="Procesando…" onClick={() => void pay()}>
        Pagar {formatEur(reservation.totalCents)} (IVA incl.)
      </Button>
    </div>
  );
}

export function ReservationPayment({ input, totalCents, onPaid, onBack }: ReservationPaymentProps) {
  const [cards, setCards] = useState<{ defaultId: string | null; methods: AiSavedCard[] } | null>(null);
  const [useNew, setUseNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<ReservationResult | null>(null);

  useEffect(() => {
    getAiCreditCards()
      .then(setCards)
      .catch(() => setCards({ defaultId: null, methods: [] }));
  }, []);

  const card = cards?.methods.find((m) => m.id === cards.defaultId) ?? cards?.methods[0] ?? null;
  const oneClick = !useNew && card !== null;
  const stripeOptions = useMemo(() => (pending?.clientSecret ? { clientSecret: pending.clientSecret } : undefined), [pending]);

  /** Tarjeta guardada: se cobra en el servidor; solo se interrumpe si el banco pide 3D Secure. */
  const paySaved = async () => {
    if (!card || busy) return;
    setBusy(true);
    setError(null);
    const res = await createReservation({ ...input, paymentMethodId: card.id });
    if (res.error || !res.data) {
      setError(res.error ?? 'No se ha podido crear la reserva.');
      setBusy(false);
      return;
    }
    if (res.data.status === 'requires_action' && res.data.clientSecret) {
      const stripe = await getStripe();
      const next = stripe ? await stripe.handleNextAction({ clientSecret: res.data.clientSecret }) : null;
      if (!next || next.error) {
        setError(next?.error?.message ?? 'No se ha podido autenticar el pago con tu banco. Los días quedan retenidos unos minutos: inténtalo de nuevo.');
        setPending(null);
        setBusy(false);
        return;
      }
    } else if (res.data.status !== 'succeeded') {
      setError('El pago no se ha completado. Prueba con otra tarjeta.');
      setBusy(false);
      return;
    }
    const confirmed = await confirmReservation(res.data.campaignId);
    setBusy(false);
    if (confirmed.error || !confirmed.data) {
      setError(confirmed.error ?? 'No se ha podido confirmar el pago.');
      return;
    }
    onPaid(confirmed.data);
  };

  /** Tarjeta nueva: se crea la reserva (retiene los días) y se pide el pago con el Payment Element. */
  const startNewCard = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await createReservation(input);
    setBusy(false);
    if (res.error || !res.data) {
      setError(res.error ?? 'No se ha podido crear la reserva.');
      return;
    }
    if (res.data.status === 'succeeded') {
      const confirmed = await confirmReservation(res.data.campaignId);
      if (confirmed.data) return onPaid(confirmed.data);
      setError(confirmed.error ?? 'No se ha podido confirmar el pago.');
      return;
    }
    if (!res.data.clientSecret) {
      setError('No se ha podido iniciar el pago. Inténtalo de nuevo.');
      return;
    }
    setPending(res.data);
  };

  return (
    <div className="space-y-4" data-testid="reservation-payment">
      {pending && stripeOptions ? (
        <Elements stripe={getStripe()} options={stripeOptions}>
          <NewCardForm reservation={pending} onPaid={onPaid} />
        </Elements>
      ) : (
        <>
          {cards === null ? (
            <div className="h-16 animate-pulse rounded-xl bg-origen-pastel/40" aria-busy="true" />
          ) : oneClick ? (
            <section aria-label="Método de pago" className="flex items-center gap-3 rounded-xl border border-border-subtle bg-surface-alt p-3" data-testid="saved-card">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-origen-pradera/10 text-hoja-tinta">
                <CreditCard className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-origen-oscuro">
                  {cardBrandLabel(card.brand)} •••• {card.last4}
                </p>
                <p className={isCardExpired(card) ? 'text-xs text-feedback-danger-text' : 'text-xs text-text-subtle'}>
                  {isCardExpired(card) ? 'Caducada' : 'Caduca'} {cardExpiry(card)}
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" className={`${TINTED_BUTTON} !w-auto`} disabled={busy} onClick={() => setUseNew(true)}>
                Otra tarjeta
              </Button>
            </section>
          ) : (
            <p className="text-sm text-text-subtle">
              Pagarás con tarjeta de forma segura con Stripe.{' '}
              {cards.methods.length > 0 && (
                <button type="button" className="font-medium text-hoja-tinta underline underline-offset-2" onClick={() => setUseNew(false)}>
                  Usar mi tarjeta guardada
                </button>
              )}
            </p>
          )}

          {error && (
            <Alert variant="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button type="button" variant="ghost" onClick={onBack} disabled={busy} className="w-full sm:w-auto">
              Atrás
            </Button>
            {oneClick ? (
              <Button
                type="button"
                variant="primary"
                className="w-full sm:w-auto"
                disabled={isCardExpired(card)}
                loading={busy}
                loadingText="Procesando pago…"
                onClick={() => void paySaved()}
                data-testid="pay-saved"
              >
                Pagar {formatEur(totalCents)} (IVA incl.)
              </Button>
            ) : (
              <Button type="button" variant="primary" className="w-full sm:w-auto" disabled={cards === null} loading={busy} loadingText="Reservando…" onClick={() => void startNewCard()}>
                Continuar al pago
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
