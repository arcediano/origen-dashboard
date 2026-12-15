/**
 * @component AddCreditsModal
 * @description Compra de créditos (sirven para el asistente de IA y la publicidad) con cobro REAL de tarjeta vía Stripe
 * (Payment Element) o tarjeta guardada en un clic. Se venden solo los packs de la configuración vigente (por defecto 1, 10 y 20
 * créditos); el backend es la autoridad de precio y aquí solo se muestran los importes que calcula (ai-credits.pricing.ts).
 */

'use client';

import { ADS_ENABLED } from '@/lib/ads-enabled';
import { useEffect, useMemo, useRef, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { Check, Coins, CreditCard, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@arcediano/ux-library';
import { creditsLabel, splitVatIncluded, whatCreditsCover } from '@/lib/ai-assist/credit-costs';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { notifyAiCreditsChanged } from '@/hooks/useAiCredits';
import { RewardsProgressCard } from './RewardsProgressCard';
import { CreditsLegalNote } from '@/components/shared/CreditsLegalNote';
import { DialogHeaderWithClose } from '@/components/shared/DialogHeaderWithClose';
import {
  checkoutAiCredits,
  checkoutAiCreditsWithSavedCard,
  deleteAiCreditCard,
  getAiCreditCards,
  getAiCreditPurchaseStatus,
  getAiCreditsPricing,
  setAiCreditDefaultCard,
} from '@/lib/api/ai-assist';
import {
  cardBrandLabel,
  cardExpiry,
  formatEurCents,
  isCardExpired,
  type AiCreditPriceQuote,
  type AiCreditsCheckoutResult,
  type AiCreditsPricingInfo,
  type AiSavedCard,
  type AiSavedCardsInfo,
} from '@/lib/ai-assist/ai-credits';

const STRIPE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
let stripePromise: ReturnType<typeof loadStripe> | null = null;
function getStripe() {
  if (!stripePromise) stripePromise = loadStripe(STRIPE_PUBLISHABLE_KEY ?? '');
  return stripePromise;
}

/** Cuántas veces se consulta el estado tras confirmar el pago, antes de darlo por "en proceso". */
const STATUS_POLL_ATTEMPTS = 6;
const STATUS_POLL_DELAY_MS = 1500;

const DIALOG_CONTENT_CLASSNAME =
  'max-h-[calc(100dvh_-_2rem)] sm:max-w-xl max-md:fixed max-md:inset-0 max-md:h-dvh max-md:max-h-none max-md:max-w-none max-md:rounded-none max-md:pt-[env(safe-area-inset-top)] max-md:pb-[env(safe-area-inset-bottom)]';
const CONTENT_AREA_CLASSNAME = 'space-y-4 px-4 py-4 sm:px-6';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * El webhook de Stripe es quien acredita los créditos: se consulta el estado hasta que llegue, en vez
 * de darlo por hecho solo porque Stripe confirmó el cobro. `TIMEOUT` = cobrado pero aún sin acreditar
 * (los créditos aparecerán en cuanto se procese; nunca se pierde el cobro).
 */
async function waitForPurchase(purchaseId: string): Promise<'SUCCEEDED' | 'FAILED' | 'TIMEOUT'> {
  for (let attempt = 0; attempt < STATUS_POLL_ATTEMPTS; attempt += 1) {
    try {
      const status = await getAiCreditPurchaseStatus(purchaseId);
      if (status.status === 'SUCCEEDED') return 'SUCCEEDED';
      if (status.status === 'FAILED') return 'FAILED';
    } catch {
      // Un fallo de red puntual no debe cortar el sondeo.
    }
    await sleep(STATUS_POLL_DELAY_MS);
  }
  return 'TIMEOUT';
}

/** Tarjeta guardada: «Visa •••• 4242 · caduca 08/30». */
function cardLabel(card: AiSavedCard): string {
  return `${cardBrandLabel(card.brand)} •••• ${card.last4}`;
}

/**
 * Pago de un clic: resumen de la tarjeta guardada con «Cambiar». El panel lista las tarjetas
 * guardadas (con «Predeterminada» y «Caducada» a la vista), permite eliminarlas y añadir otra nueva.
 * Nunca se muestra el número completo: Stripe es quien guarda la tarjeta.
 */
function SavedCardPicker({
  cards,
  selectedId,
  disabled,
  onSelect,
  onRemove,
  onUseNewCard,
}: {
  cards: AiSavedCardsInfo;
  selectedId: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => Promise<void>;
  onUseNewCard: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const selected = cards.methods.find((m) => m.id === selectedId) ?? cards.methods[0];
  if (!selected) return null;
  const expired = isCardExpired(selected);

  const remove = async (id: string) => {
    setRemovingId(id);
    setRemoveError(null);
    try {
      await onRemove(id);
      setConfirmId(null);
    } catch {
      setRemoveError('No se ha podido eliminar la tarjeta. Inténtalo de nuevo.');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section
      aria-label="Método de pago"
      className="rounded-xl border border-border-subtle bg-surface-alt p-3"
      data-testid="saved-card"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-origen-pradera/10 text-origen-bosque">
          <CreditCard className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-origen-oscuro">{cardLabel(selected)}</p>
          <p className={cn('text-xs', expired ? 'text-feedback-danger-text' : 'text-text-subtle')}>
            {expired ? 'Caducada' : 'Caduca'} {cardExpiry(selected)}
          </p>
        </div>
        <div className="shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(TINTED_BUTTON, '!w-auto')}
            disabled={disabled}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            data-testid="change-card"
          >
            {open ? 'Cerrar' : 'Cambiar'}
          </Button>
        </div>
      </div>
      {expired && (
        <p className="mt-2 text-xs text-feedback-danger-text" role="alert">
          Esta tarjeta ha caducado. Elige otra o añade una nueva.
        </p>
      )}

      {open && (
        <div className="mt-3 border-t border-border-subtle pt-3" data-testid="card-list">
          <h3 className="text-sm font-semibold text-origen-oscuro">Tus tarjetas guardadas</h3>
          <p className="mt-0.5 text-xs text-text-subtle">
            Se guardan de forma segura en Stripe: Origen nunca ve el número completo. Toca una para
            usarla; puedes eliminarla cuando quieras.
          </p>
          <ul role="radiogroup" aria-label="Tarjetas guardadas" className="mt-2.5 space-y-2">
            {cards.methods.map((card) => {
              const checked = card.id === selected.id;
              const cardExpired = isCardExpired(card);
              const confirming = confirmId === card.id;
              return (
                <li
                  key={card.id}
                  className={cn(
                    'rounded-lg border bg-surface',
                    checked ? 'border-origen-bosque' : 'border-border-subtle',
                  )}
                >
                  <div className="flex items-center">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      onClick={() => {
                        onSelect(card.id);
                        setOpen(false);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
                          checked ? 'border-origen-bosque bg-origen-bosque text-white' : 'border-border-subtle',
                        )}
                      >
                        {checked && <Check className="h-2.5 w-2.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-medium text-origen-oscuro">{cardLabel(card)}</span>
                          {checked && !cardExpired && (
                            <span className="rounded-full bg-feedback-success-subtle px-2 py-0.5 text-[11px] font-medium text-feedback-success-text">
                              Predeterminada
                            </span>
                          )}
                          {cardExpired && (
                            <span className="rounded-full bg-feedback-danger-subtle px-2 py-0.5 text-[11px] font-medium text-feedback-danger-text">
                              Caducada
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-text-subtle">
                          {cardExpired ? 'Caducó' : 'Caduca'} {cardExpiry(card)}
                        </span>
                      </span>
                    </button>
                    {!confirming && (
                      <button
                        type="button"
                        aria-label={`Eliminar tarjeta ${cardLabel(card)}`}
                        onClick={() => {
                          setRemoveError(null);
                          setConfirmId(card.id);
                        }}
                        className="mr-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-subtle hover:bg-feedback-danger-subtle hover:text-feedback-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
                        data-testid={`remove-card-${card.id}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {confirming && (
                    <div
                      className="flex flex-col gap-2 border-t border-border-subtle px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                      role="group"
                      aria-label={`Confirmar eliminar ${cardLabel(card)}`}
                    >
                      <p className="text-xs text-origen-oscuro">
                        ¿Eliminar <strong>{cardLabel(card)}</strong>? Tendrás que volver a introducirla para usarla.
                      </p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={cn(TINTED_BUTTON, '!w-auto')}
                          disabled={removingId === card.id}
                          onClick={() => setConfirmId(null)}
                        >
                          Cancelar
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="!w-auto"
                          loading={removingId === card.id}
                          loadingText="Eliminando…"
                          onClick={() => void remove(card.id)}
                          data-testid={`confirm-remove-${card.id}`}
                        >
                          Eliminar
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {removeError && (
            <p role="alert" className="mt-2 text-xs text-feedback-danger-text">
              {removeError}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onUseNewCard();
            }}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-subtle px-3 py-2.5 text-sm font-medium text-hoja-tinta hover:border-origen-pradera/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
            data-testid="use-new-card"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Añadir otra tarjeta
          </button>
        </div>
      )}
    </section>
  );
}

/** Tarjeta de cantidad (p. ej. 5 / 10 / 20 / 50 créditos), con el precio ya calculado por el backend. */
function PresetCard({
  quote,
  selected,
  onSelect,
}: {
  quote: AiCreditPriceQuote;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        // Móvil: una fila por pack (nombre y equivalencia a la izquierda, precio a la derecha);
        // escritorio: columnas centradas (tres, o dos si hay cuatro o más packs).
        'relative flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors',
        'sm:flex-col sm:justify-start sm:gap-1 sm:px-3 sm:py-4 sm:text-center',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera',
        selected
          ? 'border-origen-bosque bg-origen-pradera/5'
          : 'border-border-subtle bg-surface-alt hover:border-origen-pradera/60',
      )}
    >
      {selected && (
        <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-origen-bosque text-white sm:right-2 sm:top-2">
          <Check className="h-3 w-3" aria-hidden="true" />
        </span>
      )}
      <span className="flex min-w-0 flex-col gap-0.5 sm:items-center">
        <span className="text-lg font-bold text-origen-bosque">
          {quote.credits} {quote.credits === 1 ? 'crédito' : 'créditos'}
        </span>
        <span className="text-sm text-text-subtle">≈ {whatCreditsCover(quote.credits)}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5 sm:items-center">
        <span className="text-lg font-semibold text-origen-oscuro">{formatEurCents(quote.totalCents)}</span>
        <span className="text-sm text-text-subtle">
          {formatEurCents(Math.round(quote.totalCents / quote.credits))}/crédito
        </span>
        {quote.discountPct > 0 ? (
          <Badge variant="success" size="xs">
            -{quote.discountPct}%
          </Badge>
        ) : (
          <span className="text-sm text-text-subtle">Sin descuento</span>
        )}
      </span>
    </button>
  );
}

/** Paso 2: Payment Element de Stripe ya montado sobre el `clientSecret` del checkout. */
function PaymentStep({
  checkout,
  onSucceeded,
  onBack,
}: {
  checkout: AiCreditsCheckoutResult;
  onSucceeded: () => void;
  onBack: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [isPaying, setIsPaying] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePay = async () => {
    if (!stripe || !elements || isPaying) return;
    setIsPaying(true);
    setError(null);
    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
    });
    if (confirmError) {
      setError(confirmError.message ?? 'No se ha podido procesar el pago. Inténtalo de nuevo.');
      setIsPaying(false);
      return;
    }
    if (paymentIntent?.status === 'succeeded' || paymentIntent?.status === 'processing') {
      setIsConfirming(true);
      // La tarjeta nueva queda como predeterminada para que la próxima compra sea de un clic.
      if (typeof paymentIntent.payment_method === 'string') {
        void setAiCreditDefaultCard(paymentIntent.payment_method).catch(() => undefined);
      }
      const outcome = await waitForPurchase(checkout.purchaseId);
      if (outcome === 'FAILED') {
        setError('El pago no se ha podido confirmar. Inténtalo de nuevo.');
        setIsConfirming(false);
        setIsPaying(false);
        return;
      }
      onSucceeded();
      return;
    }
    setError('El pago no se ha completado. Inténtalo de nuevo.');
    setIsPaying(false);
  };

  return (
    <>
      <div className={CONTENT_AREA_CLASSNAME}>
        {/* Tarjeta + Stripe Link (petición del humano, 2026-11-09: pago más
            rápido, sin volver a introducir la tarjeta en compras
            siguientes) -- el PaymentIntent del backend ya admite `link`.
            Sin Apple/Google Pay. */}
        <PaymentElement options={{ wallets: { applePay: 'never', googlePay: 'never' } }} />
        <p className="text-sm text-text-subtle">
          Guardaremos tu tarjeta de forma segura en Stripe para que la próxima compra sea de un clic.
          Podrás cambiarla cuando quieras.
        </p>
        {error && (
          <Alert variant="error">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>
      <DialogFooter className="justify-between sm:justify-between">
        <Button type="button" variant="ghost" size="sm" className={TINTED_BUTTON} onClick={onBack} disabled={isPaying}>
          Atrás
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={!stripe || isPaying}
          loading={isPaying}
          loadingText={isConfirming ? 'Confirmando…' : 'Procesando…'}
          onClick={() => void handlePay()}
        >
          Pagar {formatEurCents(checkout.totalCents)} (IVA incl.)
        </Button>
      </DialogFooter>
    </>
  );
}

export interface AddCreditsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tras acreditar los créditos (webhook confirmado): refresca el cupo del productor. */
  onCreditsPurchased: () => void;
}

export function AddCreditsModal({ open, onOpenChange, onCreditsPurchased }: AddCreditsModalProps) {
  const [pricing, setPricing] = useState<AiCreditsPricingInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedCredits, setSelectedCredits] = useState<number | null>(null);
  const [isStartingCheckout, setIsStartingCheckout] = useState(false);
  const [checkout, setCheckout] = useState<AiCreditsCheckoutResult | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);
  const [showConditions, setShowConditions] = useState(false);
  const conditionsButtonRef = useRef<HTMLButtonElement>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const restoreConditionsFocus = useRef(false);
  // Pago de un clic con la tarjeta guardada.
  const [cards, setCards] = useState<AiSavedCardsInfo | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);
  const [useNewCard, setUseNewCard] = useState(false);
  const [isPayingSaved, setIsPayingSaved] = useState(false);
  const [savedError, setSavedError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // Cada apertura empieza de cero: no arrastrar la selección/pago de una compra anterior.
    setPricing(null);
    setLoadError(null);
    setSelectedCredits(null);
    setCheckout(null);
    setCheckoutError(null);
    setSucceeded(false);
    setShowConditions(false);
    restoreConditionsFocus.current = false;
    setCards(null);
    setCardId(null);
    setUseNewCard(false);
    setSavedError(null);
    getAiCreditsPricing()
      .then(setPricing)
      .catch(() => setLoadError('No se han podido cargar los precios. Inténtalo de nuevo.'));
    // Sin tarjetas guardadas (o si falla la consulta) se paga con tarjeta nueva, como siempre.
    getAiCreditCards()
      .then((info) => {
        setCards(info);
        setCardId(info.defaultId);
      })
      .catch(() => setCards({ defaultId: null, methods: [] }));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (showConditions) backButtonRef.current?.focus();
    else if (restoreConditionsFocus.current) {
      restoreConditionsFocus.current = false;
      conditionsButtonRef.current?.focus();
    }
  }, [open, showConditions]);

  const handleStartCheckout = async () => {
    if (!selectedCredits || isStartingCheckout) return;
    setIsStartingCheckout(true);
    setCheckoutError(null);
    try {
      const result = await checkoutAiCredits(selectedCredits);
      setCheckout(result);
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'No se ha podido iniciar la compra. Inténtalo de nuevo.',
      );
    } finally {
      setIsStartingCheckout(false);
    }
  };

  const savedCard = cards?.methods.find((m) => m.id === cardId) ?? cards?.methods[0] ?? null;
  const oneClick = !useNewCard && savedCard !== null;
  const selectedQuote = pricing?.presets.find((q) => q.credits === selectedCredits) ?? null;

  const handleSelectCard = (id: string) => {
    setCardId(id);
    setSavedError(null);
    // La elegida pasa a ser la predeterminada de las próximas compras (si falla no bloquea el pago).
    void setAiCreditDefaultCard(id).catch(() => undefined);
  };

  /** Elimina la tarjeta en Stripe y la quita de la lista; si era la elegida pasa a la siguiente (o a tarjeta nueva). */
  const handleRemoveCard = async (id: string) => {
    await deleteAiCreditCard(id);
    setCards((prev) => {
      if (!prev) return prev;
      const methods = prev.methods.filter((m) => m.id !== id);
      return { methods, defaultId: methods.some((m) => m.id === prev.defaultId) ? prev.defaultId : (methods[0]?.id ?? null) };
    });
    setCardId((current) => {
      if (current !== id) return current;
      const next = cards?.methods.find((m) => m.id !== id);
      return next?.id ?? null;
    });
    setSavedError(null);
  };

  /** Pago de un clic: cobra la tarjeta guardada en el servidor; solo pide algo si el banco exige 3D Secure. */
  const handlePaySaved = async () => {
    if (!selectedCredits || !savedCard || isPayingSaved) return;
    setIsPayingSaved(true);
    setSavedError(null);
    try {
      const result = await checkoutAiCreditsWithSavedCard(selectedCredits, savedCard.id);
      if (result.status === 'requires_action' && result.clientSecret) {
        const stripe = await getStripe();
        if (!stripe) throw new Error('No se ha podido cargar el pago seguro. Inténtalo de nuevo.');
        const { error } = await stripe.handleNextAction({ clientSecret: result.clientSecret });
        if (error) {
          throw new Error(error.message ?? 'No se ha podido autenticar el pago con tu banco.');
        }
      } else if (result.status === 'succeeded') {
        handleSucceeded();
        return;
      }
      const outcome = await waitForPurchase(result.purchaseId);
      if (outcome === 'FAILED') {
        throw new Error('El pago no se ha podido confirmar. Prueba con otra tarjeta.');
      }
      handleSucceeded();
    } catch (err) {
      setSavedError(
        err instanceof Error ? err.message : 'No se ha podido procesar el pago. Inténtalo de nuevo.',
      );
    } finally {
      setIsPayingSaved(false);
    }
  };

  const handleSucceeded = () => {
    setSucceeded(true);
    notifyAiCreditsChanged();
    onCreditsPurchased();
  };

  const stripeOptions = useMemo(
    () => (checkout ? { clientSecret: checkout.clientSecret } : undefined),
    [checkout],
  );
  const choosingPack = pricing && !loadError && !checkout && !succeeded;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className={cn(DIALOG_CONTENT_CLASSNAME, choosingPack && 'md:max-w-6xl')}>
        <DialogHeaderWithClose>
          <div className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
            <DialogTitle>Añadir créditos</DialogTitle>
          </div>
          <DialogDescription>
            {succeeded
              ? 'Créditos añadidos a tu cuenta.'
              : pricing
                ? `Para el asistente de IA (foto: ${creditsLabel(pricing.costs.image)}, perfil: ${pricing.costs.profileAndHeader}, producto: ${pricing.costs.product})${ADS_ENABLED ? ' y para publicidad' : ''}. No caducan.`
                : (ADS_ENABLED ? 'Úsalos en el asistente de IA y en publicidad. No caducan.' : 'Úsalos en el asistente de IA. No caducan.')}
          </DialogDescription>
        </DialogHeaderWithClose>

        {succeeded ? (
          <div className={cn(CONTENT_AREA_CLASSNAME, 'flex flex-col items-center py-4 text-center')}>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-origen-pradera/10 text-origen-bosque">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-base font-medium text-origen-oscuro">
              ¡Listo! Ya puedes seguir usando el asistente de IA.
            </p>
            <p className="text-sm text-text-subtle">Tus créditos no caducan: úsalos cuando los necesites.</p>
            <Button type="button" variant="primary" size="sm" onClick={() => onOpenChange(false)}>
              Continuar
            </Button>
          </div>
        ) : loadError ? (
          <div className={CONTENT_AREA_CLASSNAME}>
            <Alert variant="error">
              <AlertDescription>{loadError}</AlertDescription>
            </Alert>
          </div>
        ) : !pricing ? (
          <div className={cn(CONTENT_AREA_CLASSNAME, 'flex items-center justify-center py-10')}>
            <Loader2 className="h-6 w-6 animate-spin text-origen-bosque" aria-hidden="true" />
          </div>
        ) : checkout ? (
          <Elements stripe={getStripe()} options={stripeOptions}>
            <PaymentStep
              checkout={checkout}
              onSucceeded={handleSucceeded}
              onBack={() => setCheckout(null)}
            />
          </Elements>
        ) : (
          <>
            <div className="md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <div className={cn(CONTENT_AREA_CLASSNAME, showConditions && 'hidden md:block')}>
                <Button
                  ref={conditionsButtonRef}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 md:hidden"
                  onClick={() => setShowConditions(true)}
                >
                  Ver condiciones
                </Button>
                <div className={cn('grid gap-2 sm:grid-cols-2', pricing.presets.length <= 3 && 'lg:grid-cols-3')} data-testid="credit-presets">
                  {pricing.presets.map((quote) => (
                    <PresetCard
                      key={quote.credits}
                      quote={quote}
                      selected={selectedCredits === quote.credits}
                      onSelect={() => setSelectedCredits(quote.credits)}
                    />
                  ))}
                </div>

                <p className="text-sm text-text-subtle" data-testid="credits-vat-note">
                  {selectedQuote ? (
                    <>
                      Pagas <strong className="text-origen-bosque">{formatEurCents(selectedQuote.totalCents)}</strong> con IVA
                      incluido: {formatEurCents(splitVatIncluded(selectedQuote.totalCents, pricing.vatRatePct).baseCents)} + {formatEurCents(splitVatIncluded(selectedQuote.totalCents, pricing.vatRatePct).vatCents)} de IVA ({pricing.vatRatePct} %).
                    </>
                  ) : (
                    <>Precios con IVA incluido ({pricing.vatRatePct} %).</>
                  )}
                </p>

                <RewardsProgressCard compact />

                {pricing.purchasedCredits > 0 && (
                  <p className="text-sm text-text-subtle">
                    Ya tienes {pricing.purchasedCredits} crédito{pricing.purchasedCredits === 1 ? '' : 's'} comprado
                    {pricing.purchasedCredits === 1 ? '' : 's'} disponible{pricing.purchasedCredits === 1 ? '' : 's'}.
                  </p>
                )}

                {cards && oneClick && (
                  <SavedCardPicker
                    cards={cards}
                    selectedId={savedCard?.id ?? null}
                    disabled={isPayingSaved}
                    onSelect={handleSelectCard}
                    onRemove={handleRemoveCard}
                    onUseNewCard={() => {
                      setUseNewCard(true);
                      setSavedError(null);
                    }}
                  />
                )}
                {cards && !oneClick && cards.methods.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setUseNewCard(false)}
                    className="text-sm font-medium text-hoja-tinta underline underline-offset-2"
                  >
                    Usar mi tarjeta guardada
                  </button>
                )}

                {(oneClick ? savedError : checkoutError) && (
                  <Alert variant="error">
                    <AlertDescription>{oneClick ? savedError : checkoutError}</AlertDescription>
                  </Alert>
                )}
              </div>
              <div className={cn('px-4 py-4 sm:px-6 md:border-l md:border-border-subtle', !showConditions && 'hidden md:block')}>
                <Button
                  ref={backButtonRef}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mb-3 min-h-11 md:hidden"
                  onClick={() => {
                    restoreConditionsFocus.current = true;
                    setShowConditions(false);
                  }}
                >
                  Volver a los packs
                </Button>
                <CreditsLegalNote variant="purchase" />
              </div>
            </div>

            <DialogFooter className={cn(showConditions && 'max-md:hidden')}>
              {oneClick ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  fullWidth
                  disabled={!selectedCredits || (savedCard !== null && isCardExpired(savedCard))}
                  loading={isPayingSaved}
                  loadingText="Procesando pago…"
                  onClick={() => void handlePaySaved()}
                  data-testid="pay-saved"
                >
                  {selectedQuote ? `Pagar ${formatEurCents(selectedQuote.totalCents)} (IVA incl.)` : 'Elige una cantidad'}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  fullWidth
                  disabled={!selectedCredits}
                  loading={isStartingCheckout}
                  onClick={() => void handleStartCheckout()}
                >
                  Continuar al pago
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
