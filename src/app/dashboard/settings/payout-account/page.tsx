'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert, AlertDescription, Badge, Button, Card, CardContent, CheckboxWithLabel, MobilePullRefresh,
  NAV_HEIGHT_MOBILE_DASHBOARD, PageError, PageLoader, appShellPaddingClass,
} from '@arcediano/ux-library';
import { ArrowUpRight, CreditCard, Loader2, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { StripeConnectOnboarding } from '@/components/features/stripe/stripe-connect-onboarding';
import { useReadiness } from '@/contexts/ReadinessContext';
import { loadProducerProfile } from '@/lib/api/onboarding';
import { openStripeDashboard } from '@/lib/stripe/connect-client';
import { getPayoutAccountStage, type StripePayoutStatus } from '@/lib/stripe/payout-account-status';
import { describeStripeRequirements } from '@/lib/stripe/requirement-labels';
import { useStripeConnectPolling } from '@/lib/stripe/use-stripe-connect-polling';

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_PRODUCER_SUPPORT_EMAIL || 'dev@origen.es';
const TITLE_CHANGE_HREF = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Solicitud de cambio de titular de Stripe')}`;

const COPY = {
  empty: {
    label: 'Sin cuenta de cobro',
    title: 'Conecta Stripe para empezar a cobrar',
    description: 'Completa el alta aquí mismo. Ten a mano tus datos fiscales y tu cuenta bancaria.',
  },
  incomplete: {
    label: 'Alta pendiente',
    title: 'Completa el alta de Stripe',
    description: 'Continúa con la misma cuenta para enviar a Stripe los datos que faltan.',
  },
  review: {
    label: 'En revisión',
    title: 'Stripe está revisando tus datos',
    description: 'No tienes que reenviar el formulario. Puedes consultar el estado desde aquí.',
  },
  action: {
    label: 'Acción necesaria',
    title: 'Stripe necesita que revises tus datos',
    description: 'Consulta en Stripe qué debes aportar para evitar o resolver interrupciones en los pagos.',
  },
  restricted: {
    label: 'Cuenta restringida',
    title: 'Stripe ha restringido la cuenta',
    description: 'Revisa el aviso en Stripe. Si no puedes acceder, contacta con soporte de Origen.',
  },
  'payouts-disabled': {
    label: 'Liquidaciones no disponibles',
    title: 'Stripe no puede transferir dinero a tu banco',
    description: 'Abre Stripe para comprobar el estado de la cuenta bancaria y si hay alguna acción pendiente.',
  },
  'charges-disabled': {
    label: 'Cobros no disponibles',
    title: 'Stripe no tiene habilitados los cobros',
    description: 'Consulta en Stripe el estado de tu cuenta antes de dar los cobros por activos.',
  },
  active: {
    label: 'Cobros y liquidaciones activos',
    title: 'Tu cuenta de cobro está lista',
    description: 'Puedes cambiar de banco en Stripe sin volver a conectar tu cuenta.',
  },
  unknown: {
    label: 'Estado sin confirmar',
    title: 'No pudimos comprobar el estado en Stripe',
    description: 'Actualiza el estado para comprobar si puedes recibir dinero en tu banco.',
  },
} satisfies Record<ReturnType<typeof getPayoutAccountStage>, { label: string; title: string; description: string }>;

interface PaymentState {
  accountId: string | null;
  onboardingContext: { businessName?: string; website?: string };
  stripe: StripePayoutStatus | null;
  /** Ya hay una aceptación de los términos del productor registrada en el servidor. */
  termsAccepted: boolean;
}

export default function PaymentsPage() {
  const router = useRouter();
  const { refetch: refetchReadiness } = useReadiness();
  const embeddedPanel = useRef<HTMLDivElement>(null);
  const actionButton = useRef<HTMLButtonElement>(null);
  const refreshInFlight = useRef<Promise<void> | null>(null);
  const [payment, setPayment] = useState<PaymentState | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [stripeError, setStripeError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [isOpeningStripe, setIsOpeningStripe] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [termsChecked, setTermsChecked] = useState(false);

  const refresh = useCallback(() => {
    if (refreshInFlight.current) return refreshInFlight.current;
    setIsRefreshing(true);
    setLoadError(false);
    const request = (async () => {
      try {
        const { data } = await loadProducerProfile();
        const accountId = data?.payment?.stripeAccountId ?? null;
        const onboardingContext = {
          businessName: data?.story?.businessName ?? data?.fiscal?.businessName ?? undefined,
          website: data?.story?.website ?? undefined,
        };
        let stripe: StripePayoutStatus | null = null;
        if (accountId) {
          try {
            const response = await fetch(
              `/api/stripe/status?accountId=${encodeURIComponent(accountId)}&include=payout`,
              { cache: 'no-store' },
            );
            if (!response.ok) throw new Error(`Stripe status: ${response.status}`);
            const result = await response.json() as { success: boolean; data?: StripePayoutStatus };
            if (!result.success || !Array.isArray(result.data?.requirementsDue)) {
              throw new Error('Stripe status response missing payout details');
            }
            stripe = result.data;
          } catch (error) {
            console.warn('No se pudo consultar el estado de liquidaciones:', error);
          }
        }
        setPayment({ accountId, onboardingContext, stripe, termsAccepted: Boolean(data?.payment?.acceptedTermsAt) });
        void refetchReadiness();
      } catch (error) {
        console.warn('No se pudo cargar el perfil de cobros:', error);
        setLoadError(true);
        setPayment(current => current ? { ...current, stripe: null } : null);
      } finally {
        refreshInFlight.current = null;
        setIsRefreshing(false);
      }
    })();
    refreshInFlight.current = request;
    return request;
  }, [refetchReadiness]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const accountId = payment?.accountId;
  useEffect(() => {
    if (!accountId) return;
    const refreshVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      window.removeEventListener('focus', refreshVisible);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [accountId, refresh]);

  const stage = getPayoutAccountStage(Boolean(accountId), payment?.stripe ?? null);
  const active = stage === 'active';
  useStripeConnectPolling({
    active: stage === 'review',
    fastTier: false,
    onTick: refresh,
  });

  useEffect(() => {
    if (showOnboarding) embeddedPanel.current?.scrollIntoView({ block: 'nearest' });
  }, [showOnboarding]);

  const closeOnboarding = useCallback(async () => {
    setShowOnboarding(false);
    await refresh();
    actionButton.current?.focus();
  }, [refresh]);

  const openDashboard = async () => {
    if (!accountId) return;
    setIsOpeningStripe(true);
    setStripeError(null);
    try {
      await openStripeDashboard(accountId);
    } catch (error) {
      setStripeError(error instanceof Error ? error.message : 'No se pudo abrir Stripe. Inténtalo de nuevo.');
      void refresh();
    } finally {
      setIsOpeningStripe(false);
    }
  };

  if (!payment && !loadError) return <PageLoader className="animate-fade-in" />;

  const content = COPY[stage];
  const canStartOnboarding = stage === 'empty' || stage === 'incomplete';
  const requirements = stage === 'action' ? describeStripeRequirements(payment?.stripe?.requirementsDue ?? []) : [];
  const actionLabel = showOnboarding ? 'Cerrar formulario' :
    stage === 'empty' ? 'Crear cuenta de cobro' :
      stage === 'incomplete' ? 'Continuar alta en Stripe' :
        active || stage === 'payouts-disabled' ? 'Cambiar cuenta bancaria en Stripe' :
          stage === 'action' ? 'Revisar requisitos en Stripe' : 'Abrir Stripe';

  return (
    <div className={`container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
      <PageHeader
        title="Cuenta de cobro"
        description="Gestiona la cuenta bancaria donde recibes tus liquidaciones."
        badgeIcon={CreditCard}
        badgeText="Stripe"
        showBackButton
        onBack={() => router.push('/dashboard/settings')}
      />
      {loadError ? (
        <PageError message="No se pudo cargar la cuenta de cobro." onRetry={() => void refresh()} />
      ) : payment && (
        <MobilePullRefresh onRefresh={refresh}>
          <Card variant="section" padding="none">
            <CardContent className="space-y-5 p-4 sm:p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="space-y-2" aria-live="polite">
                  <Badge variant={active ? 'success' : stage === 'empty' || stage === 'unknown' ? 'neutral' : 'warning'} size="sm">
                    {content.label}
                  </Badge>
                  <h2 className="text-xl font-semibold text-origen-bosque">{content.title}</h2>
                  <p className="max-w-2xl text-sm text-text-subtle">{content.description}</p>
                  {requirements.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-text-subtle">
                      {requirements.map(requirement => <li key={requirement}>{requirement}</li>)}
                    </ul>
                  )}
                </div>
                <div className="flex flex-col items-stretch gap-2 md:shrink-0 md:items-end">
                  {(showOnboarding || stage !== 'review') && (
                    <Button
                      ref={actionButton}
                      className="min-h-[44px] whitespace-normal"
                      variant={showOnboarding ? 'outline' : 'primary'}
                      disabled={isOpeningStripe}
                      onClick={() => {
                        if (showOnboarding) void closeOnboarding();
                        else if (canStartOnboarding) setShowOnboarding(true);
                        else void openDashboard();
                      }}
                    >
                      {isOpeningStripe ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> :
                        !canStartOnboarding && !showOnboarding && <ArrowUpRight className="mr-2 h-4 w-4" aria-hidden="true" />}
                      {isOpeningStripe ? 'Abriendo Stripe…' : actionLabel}
                    </Button>
                  )}
                  {accountId && (
                    <Button variant="ghost" className="min-h-[44px]" disabled={isRefreshing} onClick={() => void refresh()}>
                      <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                      {isRefreshing ? 'Actualizando…' : 'Actualizar estado'}
                    </Button>
                  )}
                </div>
              </div>
              {stripeError && (
                <Alert variant="default" role="alert">
                  <AlertDescription>{stripeError}</AlertDescription>
                </Alert>
              )}
              {showOnboarding && (
                <div ref={embeddedPanel} className="border-t border-border-subtle pt-5">
                  {payment.termsAccepted || termsChecked ? (
                    <StripeConnectOnboarding
                      stripeAccountId={accountId}
                      source="account_payments"
                      onboardingContext={payment.onboardingContext}
                      onVerified={closeOnboarding}
                    />
                  ) : (
                    <div className="space-y-3">
                      <CheckboxWithLabel
                        checked={termsChecked}
                        onCheckedChange={(v) => setTermsChecked(v === true)}
                        label="He leído y acepto los términos y condiciones del productor"
                      />
                      <a className="inline-flex min-h-[44px] items-center text-sm font-medium text-hoja-tinta underline underline-offset-4" href="/terms" target="_blank" rel="noopener noreferrer">
                        Leer los términos y condiciones
                      </a>
                      <p className="text-sm text-text-subtle">Los necesitamos para activar tus cobros en Origen. Después podrás conectar tu cuenta de Stripe.</p>
                    </div>
                  )}
                </div>
              )}
              {accountId && !showOnboarding && (
                <div className="space-y-4 border-t border-border-subtle pt-4 text-sm">
                  {!canStartOnboarding && (
                    <dl>
                      <dt className="font-medium">Cuenta bancaria de liquidación</dt>
                      <dd className="mt-1 text-text-subtle">
                        {payment.stripe?.bankLast4
                          ? `Terminada en ${payment.stripe.bankLast4}`
                          : 'Consulta los datos bancarios en Stripe.'}
                      </dd>
                    </dl>
                  )}
                  <div>
                    <a className="inline-flex min-h-[44px] items-center font-medium text-hoja-tinta underline underline-offset-4" href={TITLE_CHANGE_HREF}>
                      Solicitar cambio de titular o de cuenta Stripe
                    </a>
                    <p className="text-text-subtle">Origen revisará el cambio sin desconectar tu cuenta actual. No envíes el IBAN ni documentos por correo.</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </MobilePullRefresh>
      )}
    </div>
  );
}
