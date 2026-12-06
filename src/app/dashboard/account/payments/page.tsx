/**
 * @page Account - Payments
 * @version 3.0.0
 * @description Cobros del productor, ordenado por la pregunta que viene a resolver:
 * 1) ¿cuánto voy a cobrar y cuándo? y ¿qué debo a Origen? (dos StatCard arriba),
 * 2) el detalle en pestañas (Próximos cobros · Deudas y contracargos · Historial),
 * 3) consulta puntual plegada (cómo se cobra) y 4) la cuenta de Stripe, discreta, al final.
 * Sin la cuenta conectada, la pantalla se reduce al alta de Stripe.
 */

import { redirect } from 'next/navigation';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { Button, Badge, Card, CardIconHeader, PageLoader, PageError, MobilePullRefresh, StatCard, Tabs, TabsList, TabsTrigger, TabsContent, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD, toast } from '@arcediano/ux-library';
import { CreditCard, CheckCircle2, AlertCircle, ArrowUpRight, ShieldCheck, CircleEllipsis, Loader2, X, CalendarClock, Scale } from 'lucide-react';
import { loadProducerProfile } from '@/lib/api/onboarding';
import { fetchSellerPayouts, fetchSellerDebts, DEFAULT_PAYOUT_POLICY_DAYS, type PayoutPolicyDays, type SellerPayoutItem, type SellerDebtEntry } from '@/lib/api/orders';
import { PayoutRulesCard } from './PayoutRulesCard';
import { openStripeDashboard } from '@/lib/stripe/connect-client';
import { useReadiness } from '@/contexts/ReadinessContext';
import { useStripeConnectPolling } from '@/lib/stripe/use-stripe-connect-polling';
import { StripeConnectOnboarding } from '@/components/features/stripe/stripe-connect-onboarding';
import { PayoutHistorySection } from './PayoutHistorySection';
import { DebtsSection } from './DebtsSection';
import { UpcomingPayouts } from './UpcomingPayouts';

interface StripeStatusResponse {
  success: boolean;
  data?: {
    chargesEnabled?: boolean;
    detailsSubmitted?: boolean;
  };
  error?: string;
}

export default function PaymentsPage() {
  const router = useRouter();
  const isFirstLoad = useRef(true);
  const embeddedPanelRef = useRef<HTMLDivElement>(null);
  const prevConnectedRef = useRef<boolean | null>(null);
  const [payoutPolicy, setPayoutPolicy] = useState<PayoutPolicyDays>(DEFAULT_PAYOUT_POLICY_DAYS);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOpeningStripe, setIsOpeningStripe] = useState(false);
  const [showEmbeddedOnboarding, setShowEmbeddedOnboarding] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [stripeAccountId, setStripeAccountId] = useState<string | null>(null);
  const [acceptedTermsAt, setAcceptedTermsAt] = useState<string | null>(null);
  const [debts, setDebts] = useState<SellerDebtEntry[]>([]);
  const [tab, setTab] = useState<'proximos' | 'deudas' | 'historial'>('proximos');
  const [businessName, setBusinessName] = useState<string | null>(null);
  const [website, setWebsite] = useState<string | null>(null);
  const [firstName, setFirstName] = useState<string | null>(null);
  const [lastName, setLastName] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [payouts, setPayouts] = useState<SellerPayoutItem[]>([]);
  const [payoutsTotal, setPayoutsTotal] = useState(0);

  // Extraer loadPaymentState a useCallback para reutilizar en múltiples efectos
  const { readiness, refetch: refetchReadiness } = useReadiness();
  const isValidating = readiness?.payment.status === 'PENDING_VERIFICATION' && readiness.payment.requirementsDue.length === 0;

  const loadPaymentState = useCallback(async () => {
    try {
      const response = await loadProducerProfile();
      const story = response?.data?.story;
      const fiscal = response?.data?.fiscal;
      const payment = response?.data?.payment;

      setIsConnected(!!payment?.stripeConnected);
      setStripeAccountId(payment?.stripeAccountId ?? null);
      setAcceptedTermsAt(payment?.acceptedTermsAt ?? null);
      setBusinessName(story?.businessName ?? fiscal?.businessName ?? null);
      setWebsite(story?.website ?? null);
      // Nota: firstName, lastName, email no están disponibles en OnboardingData
      // Se obtienen del contexto de autenticación si es necesario
      setFirstName(null);
      setLastName(null);
      setUserEmail(null);
      // Mantener el dashboard y el menú del avatar en sincronía con lo que muestra esta página.
      void refetchReadiness();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Error al cargar estado de cobros');
    }
  }, [refetchReadiness]);

  const paymentStage = isConnected
    ? 'connected'
    : stripeAccountId
      ? 'pending'
      : 'empty';

  // Efecto de montaje inicial
  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      setIsLoading(true);
      setLoadError(null);
      await loadPaymentState();
      if (mounted) {
        setIsLoading(false);
        isFirstLoad.current = false;
      }
    };

    void initialize();

    return () => {
      mounted = false;
    };
  }, [loadPaymentState]);

  // Efecto para refresco automático al volver de Stripe
  useEffect(() => {
    let mounted = true;

    const handleVisibilityChange = async () => {
      // Solo actuar si la pestaña es visible y existe una cuenta Stripe asociada
      if (document.visibilityState === 'visible' && stripeAccountId) {
        if (!mounted) return;

        setIsRefreshing(true);

        try {
          // Recargar el perfil del productor
          await loadPaymentState();

          // Adicionalmente, verificar el estado actual de la cuenta en Stripe
          const statusRes = await fetch(
            `/api/stripe/status?accountId=${encodeURIComponent(stripeAccountId)}`
          );

          if (!mounted) return;

          if (statusRes.ok) {
            const json = await statusRes.json() as StripeStatusResponse;
            if (json.success && json.data?.chargesEnabled !== undefined) {
              // Reflejar el nuevo estado de forma optimista
              setIsConnected(json.data.chargesEnabled);
            }
          } else {
            // Si el endpoint falla, degradar silenciosamente (no mostrar error)
            console.warn('No se pudo refrescar el estado de Stripe:', statusRes.statusText);
          }
        } catch (error) {
          // Degradar silenciosamente en caso de error en el refresco en segundo plano
          console.warn(
            'Error refrescando estado de Stripe:',
            error instanceof Error ? error.message : String(error)
          );
        } finally {
          if (mounted) setIsRefreshing(false);
        }
      }
    };

    // Registrar listener de visibilidad
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [stripeAccountId, loadPaymentState]);

  // Próximos cobros: los 10 Transfers pendientes más cercanos (ya vienen ordenados por fecha
  // ascendente desde el backend); el resto se ve en el Historial.
  useEffect(() => {
    if (paymentStage !== 'connected') return;
    let mounted = true;

    void (async () => {
      const res = await fetchSellerPayouts({ page: 1, limit: 10 });
      if (!mounted) return;
      if (res.data) {
        setPayouts(res.data.items);
        setPayoutsTotal(res.data.total);
        setPayoutPolicy({
          payoutRetentionDays: res.data.payoutRetentionDays,
          disputeWindowDays: res.data.disputeWindowDays,
          returnWindowDays: res.data.returnWindowDays,
        });
      }
    })();

    return () => {
      mounted = false;
    };
  }, [paymentStage]);

  // Deudas y contracargos: se cargan una vez con la cuenta activa (alimentan el resumen y la pestaña).
  useEffect(() => {
    if (paymentStage !== 'connected') return;
    let mounted = true;
    void fetchSellerDebts().then((r) => {
      if (mounted && !r.error) setDebts(r.data ?? []);
    });
    return () => {
      mounted = false;
    };
  }, [paymentStage]);

  // Refresco real del estado embebido — no depende de visibilitychange.
  // Nivel rápido mientras el panel está abierto, nivel lento (más
  // espaciado) mientras la cuenta sigue "pending" con el panel cerrado,
  // para cubrir verificaciones de Stripe que se completan en segundo
  // plano. Ver D1 del plan de desarrollo para la justificación de por
  // qué se consulta loadPaymentState() (BD) y no /api/stripe/status
  // (Stripe en vivo) en cada tick.
  //
  // La mecánica vive en useStripeConnectPolling porque el paso 6 del
  // wizard de onboarding sufre exactamente el mismo problema y usa el
  // mismo hook (Etapa 5 del plan de desarrollo).
  const isFastTier = showEmbeddedOnboarding && paymentStage !== 'connected';
  const isSlowTier = !showEmbeddedOnboarding && paymentStage === 'pending';

  useStripeConnectPolling({
    active: isFastTier || isSlowTier,
    fastTier: isFastTier,
    onTick: loadPaymentState,
  });

  // Aviso explícito cuando la cuenta pasa a activa mientras el usuario
  // sigue en la página (heurística de Nielsen "visibilidad del estado
  // del sistema") — solo en una transición real false -> true, nunca en
  // la carga inicial (isConnected arranca en null, no en false).
  useEffect(() => {
    if (prevConnectedRef.current === false && isConnected === true) {
      setShowEmbeddedOnboarding(false);
      toast({
        title: 'Tu cuenta de Stripe está activa',
        description: 'Ya puedes recibir pagos en tu cuenta.',
        variant: 'success',
      });
    }
    prevConnectedRef.current = isConnected;
  }, [isConnected]);

  // Red de seguridad para scrollIntoView del panel embebido (Etapa 3, 3.3)
  useEffect(() => {
    if (showEmbeddedOnboarding && paymentStage !== 'connected') {
      embeddedPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [showEmbeddedOnboarding]);

  const handleOpenStripe = async () => {
    setIsOpeningStripe(true);
    setLoadError(null);
    setShowEmbeddedOnboarding(true);
    setIsOpeningStripe(false);
  };

  const handleCloseEmbedded = () => {
    setShowEmbeddedOnboarding(false);
  };

  const handleEmbeddedVerified = async () => {
    // El componente se encargó de verificar y guardar
    // Ahora recargamos el estado para reflejar los cambios
    setShowEmbeddedOnboarding(false);
    await loadPaymentState();
  };

  const handleOpenDashboard = async () => {
    setIsOpeningStripe(true);
    setLoadError(null);

    try {
      if (stripeAccountId) {
        await openStripeDashboard(stripeAccountId);
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'No se pudo abrir el panel de Stripe');
      setIsOpeningStripe(false);
    }
  };

  // Resumen: lo que voy a cobrar y lo que debo, calculado de lo ya cargado (sin cifras inventadas).
  const nextPayout = payouts.find((p) => !p.payoutFreeze?.frozen) ?? null;
  const frozenCount = payouts.filter((p) => p.payoutFreeze?.frozen).length;
  const openDebts = debts.filter((d) => d.status === 'OPEN' && d.remaining > 0);
  const pendingDebts = debts.filter((d) => d.status === 'PENDING_REVIEW');
  const owedTotal = [...openDebts, ...pendingDebts].reduce((sum, d) => sum + d.remaining, 0);
  const activeDebtCount = openDebts.length + pendingDebts.length;
  const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

  if (isFirstLoad.current && isLoading) {
    return <PageLoader className="animate-fade-in" />;
  }

  return (
    <div className="w-full">
      <div className={`container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
        <PageHeader
          title="Cobros"
          description="Cuánto vas a cobrar, qué debes a Origen y el historial de tus pagos"
          badgeIcon={CreditCard}
          badgeText="Cobros"
          tooltip="Cobros"
          tooltipDetailed="Aquí ves tus próximos cobros, las deudas o contracargos pendientes con Origen y el historial de pagos. La cuenta de Stripe, para cobrar, se gestiona al final de la página."
          showBackButton
          onBack={() => router.push('/dashboard/account')}
        />

        {loadError && !isLoading ? (
          <PageError
            message={loadError}
            onRetry={() => {
              setLoadError(null);
              setIsLoading(true);
              void loadPaymentState();
            }}
          />
        ) : (
          <MobilePullRefresh
            onRefresh={async () => {
              setIsRefreshing(true);
              try {
                await loadPaymentState();
              } catch (error) {
                console.warn('Error refrescando datos:', error);
              } finally {
                setIsRefreshing(false);
              }
            }}
          >
            <div className="space-y-4 sm:space-y-6">
              {/* Alta de Stripe: solo mientras la cuenta no está activa. Con la cuenta activa, la pantalla es de dinero. */}
              {paymentStage !== 'connected' && (
              <Card variant="section" padding="none">
                <div className="p-4 sm:p-5 lg:p-6">
                  <div className="flex flex-col gap-3 sm:gap-4 lg:gap-5 lg:flex-row lg:items-end lg:justify-between">
                    <div className="max-w-2xl">
                      <CardIconHeader
                        icon={<CreditCard className="h-6 w-6 text-hoja-tinta" aria-hidden="true" />}
                        title="Cuenta de cobro"
                        size="md"
                      />
                      <h2 className="mt-3 text-lg sm:text-xl lg:text-2xl font-bold text-origen-bosque leading-tight">
                        {paymentStage === 'pending'
                          ? (isValidating ? 'Stripe está validando tu cuenta' : 'Te queda un paso para activar los cobros')
                          : 'Conecta Stripe para empezar a cobrar'}
                      </h2>
                      <p className="mt-2 max-w-xl text-sm sm:text-base leading-relaxed text-text-subtle">
                        {paymentStage === 'pending' && isValidating
                          ? 'Has completado el alta. Stripe está comprobando tus datos: suele tardar unos minutos y, como máximo, 1-2 días laborables. Esta página se actualiza sola y te avisaremos cuando los cobros estén activos.'
                          : 'Ten a mano tu IBAN, tu DNI/NIE o CIF y tu móvil: Stripe te enviará un código por SMS para verificar tu identidad (solo la primera vez). El formulario se abre aquí mismo, sin salir de Origen.'}
                      </p>
                    </div>

                    <div className="flex w-full flex-col gap-3 sm:w-auto lg:min-w-[300px]">
                      <div className="flex flex-wrap gap-2 items-center">
                        <Badge
                          variant={paymentStage === 'pending' ? 'warning' : 'neutral'}
                          size="sm"
                          className="flex items-center gap-1.5"
                        >
                          {paymentStage === 'pending' ? <CircleEllipsis className="h-3.5 w-3.5" aria-hidden="true" /> : <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                          {paymentStage === 'pending' ? (isValidating ? 'En validación por Stripe' : 'Alta pendiente') : 'Sin cuenta de cobro'}
                        </Badge>
                        {acceptedTermsAt && (
                          <Badge variant="outline" size="sm" className="flex items-center gap-1.5">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Terminos aceptados
                          </Badge>
                        )}
                        {isRefreshing && (
                          <span className="inline-flex items-center gap-1.5">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-hoja-tinta" aria-hidden="true" />
                          </span>
                        )}
                      </div>

                      <Button
                        onClick={showEmbeddedOnboarding ? handleCloseEmbedded : handleOpenStripe}
                        variant={showEmbeddedOnboarding ? 'outline' : 'primary'}
                        disabled={isOpeningStripe}
                        className="w-full sm:w-auto min-h-[44px]"
                      >
                        <span className="inline-flex items-center gap-2">
                          {isOpeningStripe ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : showEmbeddedOnboarding ? (
                            <X className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>
                            {isOpeningStripe
                              ? 'Abriendo Stripe...'
                              : showEmbeddedOnboarding
                                ? 'Cerrar formulario'
                                : paymentStage === 'pending'
                                  ? 'Continuar el alta en Stripe'
                                  : 'Crear cuenta de cobro'}
                          </span>
                        </span>
                      </Button>
                    </div>
                  </div>

                  {showEmbeddedOnboarding && (
                    <div
                      ref={embeddedPanelRef}
                      className="mt-4 sm:mt-5 lg:mt-6 border-t border-border-subtle pt-4 sm:pt-5"
                      aria-live="polite"
                    >
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-subtle">
                        {paymentStage === 'pending' ? 'Continuar onboarding' : 'Crear cuenta Stripe'}
                      </p>
                      <StripeConnectOnboarding
                        stripeAccountId={stripeAccountId}
                        source="account_payments"
                        onboardingContext={{
                          email: userEmail ?? undefined,
                          firstName: firstName ?? undefined,
                          lastName: lastName ?? undefined,
                          businessName: businessName ?? undefined,
                          website: website ?? undefined,
                        }}
                        onVerified={handleEmbeddedVerified}
                      />
                    </div>
                  )}
                </div>
              </Card>
              )}

              {paymentStage === 'connected' && (
                <>
                  {/* 1 · Lo que el productor viene a mirar: cuánto cobra y qué debe */}
                  <section aria-label="Resumen de cobros y deudas" className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => setTab('proximos')}
                      className="text-left"
                      aria-label="Ver próximos cobros"
                      data-testid="summary-next-payout"
                    >
                      <StatCard
                        label="Próximo cobro"
                        value={nextPayout ? euros(nextPayout.netAmount) : '—'}
                        icon={<CalendarClock className="h-5 w-5" />}
                        variant="bosque"
                        subtitle={
                          nextPayout
                            ? `${format(new Date(nextPayout.transferScheduledAt), "d 'de' MMMM", { locale: es })} · Pedido ${nextPayout.orderNumber}${
                                frozenCount > 0 ? ` · ${frozenCount} retenido${frozenCount === 1 ? '' : 's'}` : ''
                              }`
                            : frozenCount > 0
                              ? `${frozenCount} cobro${frozenCount === 1 ? '' : 's'} retenido${frozenCount === 1 ? '' : 's'} por una incidencia`
                              : 'No tienes cobros pendientes'
                        }
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('deudas')}
                      className="text-left"
                      aria-label="Ver deudas y contracargos"
                      data-testid="summary-debts"
                    >
                      <StatCard
                        label="Pendiente con Origen"
                        value={euros(owedTotal)}
                        icon={<Scale className="h-5 w-5" />}
                        variant={owedTotal > 0 ? 'mandarina' : 'neutral'}
                        subtitle={
                          activeDebtCount > 0
                            ? `${activeDebtCount} deuda${activeDebtCount === 1 ? '' : 's'} o contracargo${activeDebtCount === 1 ? '' : 's'}`
                            : 'Sin deudas ni contracargos'
                        }
                      />
                    </button>
                  </section>

                  {/* 2 · Detalle, cada cosa en su sitio */}
                  <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
                    <TabsList fullWidth>
                      <TabsTrigger value="proximos">Próximos cobros</TabsTrigger>
                      <TabsTrigger value="deudas">
                        Deudas
                        {activeDebtCount > 0 && (
                          <Badge variant="warning" size="xs" className="ml-1.5">{activeDebtCount}</Badge>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="historial">Historial</TabsTrigger>
                    </TabsList>
                    <TabsContent value="proximos" className="mt-4">
                      <UpcomingPayouts payouts={payouts} total={payoutsTotal} onSeeHistory={() => setTab('historial')} />
                    </TabsContent>
                    <TabsContent value="deudas" className="mt-4">
                      <DebtsSection entries={debts} />
                    </TabsContent>
                    <TabsContent value="historial" className="mt-4">
                      <PayoutHistorySection />
                    </TabsContent>
                  </Tabs>

                  {/* 3 · Consulta puntual, plegada */}
                  <PayoutRulesCard policy={payoutPolicy} />

                  {/* 4 · La cuenta de Stripe: necesaria, pero no es lo principal */}
                  <Card variant="section" padding="none" data-testid="account-bar">
                    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <CardIconHeader
                          icon={<CreditCard className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />}
                          title="Cuenta de cobro en Stripe"
                          description={stripeAccountId ?? undefined}
                          size="sm"
                        />
                        <Badge variant="success" size="sm" className="hidden shrink-0 items-center gap-1.5 sm:flex">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Cobros activos
                        </Badge>
                        {isRefreshing && <Loader2 className="h-3.5 w-3.5 animate-spin text-hoja-tinta" aria-hidden="true" />}
                      </div>
                      <Button onClick={handleOpenDashboard} variant="outline" disabled={isOpeningStripe} className="min-h-[44px] w-full sm:w-auto">
                        <span className="inline-flex items-center gap-2">
                          {isOpeningStripe ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
                          {isOpeningStripe ? 'Abriendo Stripe...' : 'Modificar cuenta en Stripe'}
                        </span>
                      </Button>
                    </div>
                    <p className="border-t border-border-subtle px-4 py-3 text-xs text-muted-foreground sm:px-5">
                      Para cambiar tu cuenta bancaria o tus datos de pago, se abre Stripe en una pestaña nueva; no pierdes
                      esta página ni tu historial.
                    </p>
                  </Card>
                </>
              )}
            </div>
          </MobilePullRefresh>
        )}
      </div>
    </div>
  );
}
