/**
 * @page Finanzas - Cobros y pagos
 * @version 5.0.0
 * @description Resumen financiero en tres niveles: cifras clave (vendido, cobrado, pendiente), evolución y reparto del dinero, y
 * próximos cobros. Qué va a recibir el productor y si debe algo a Origen. Vive en «Finanzas» (menú lateral), no en «Cuenta»:
 * es dinero del negocio, no un ajuste personal. La configuración de la cuenta de Stripe vive en Cuenta → Cuenta de cobro
 * (/dashboard/settings/payout-account). Dos vistas: «Próximos cobros» (por defecto) e «Historial» (`?view=history`).
 */

'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { AlertCircle, CalendarClock, ChevronRight, CreditCard, Snowflake } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  MobilePullRefresh,
  PageError,
  PageLoader,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  appShellPaddingClass,
  NAV_HEIGHT_MOBILE_DASHBOARD,
} from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { loadProducerProfile } from '@/lib/api/onboarding';
import { fetchSellerPayouts, DEFAULT_PAYOUT_POLICY_DAYS, type PayoutPolicyDays, type SellerPayoutItem } from '@/lib/api/orders';
import { DebtsSection } from './DebtsSection';
import { DebtAlert } from './DebtAlert';
import { PayoutCard } from './PayoutCard';
import { PayoutRulesCard } from './PayoutRulesCard';
import { PayoutGlossary } from './PayoutGlossary';
import { useReadiness } from '@/contexts/ReadinessContext';
import { describeStripeRequirements } from '@/lib/stripe/requirement-labels';
import { PayoutScheduleNotice } from './PayoutScheduleNotice';
import { PayoutHistorySection } from './PayoutHistorySection';
import { FinanceKpis } from './FinanceKpis';
import { EarningsTrend, MoneyBreakdown } from './FinanceCharts';
import { formatEuros, monthlyCollected, splitHistory } from './finance-metrics';
import { useFinanceInsights } from './useFinanceInsights';

const PAYOUTS_LIMIT = 50;
const VISIBLE_PAYOUTS = 5;

const euros = formatEuros;
const day = (iso: string) => format(new Date(iso), "d 'de' MMM", { locale: es });

type AccountStage = 'connected' | 'pending' | 'empty';

function PaymentsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = searchParams.get('view');
  const vista = view === 'history' || (view === null && searchParams.get('vista') === 'historial') ? 'historial' : 'proximos';
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { readiness } = useReadiness();
  const [stage, setStage] = useState<AccountStage>('empty');
  const [debtCents, setDebtCents] = useState(0);
  const [payouts, setPayouts] = useState<SellerPayoutItem[]>([]);
  const [payoutsTotal, setPayoutsTotal] = useState(0);
  const [payoutPolicy, setPayoutPolicy] = useState<PayoutPolicyDays>(DEFAULT_PAYOUT_POLICY_DAYS);
  // El aviso del calendario solo sale con el plazo real de la política (no con el valor por defecto si falla la carga).
  const [policyLoaded, setPolicyLoaded] = useState(false);
  const insights = useFinanceInsights(!isLoading && stage === 'connected');

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const profile = await loadProducerProfile();
      const payment = profile?.data?.payment;
      const connected = !!payment?.stripeConnected;
      setStage(connected ? 'connected' : payment?.stripeAccountId ? 'pending' : 'empty');
      setDebtCents(payment?.hasDebt ? (payment.debtAmountCents ?? 0) : 0);

      if (connected) {
        const res = await fetchSellerPayouts({ page: 1, limit: PAYOUTS_LIMIT });
        if (res.data) {
          setPayouts(res.data.items);
          setPayoutsTotal(res.data.total);
          setPolicyLoaded(true);
          setPayoutPolicy({
            payoutRetentionDays: res.data.payoutRetentionDays,
            disputeWindowDays: res.data.disputeWindowDays,
            returnWindowDays: res.data.returnWindowDays,
          });
        }
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Error al cargar tus cobros');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (isLoading) return <PageLoader className="animate-fade-in" />;

  const releasable = payouts.filter((p) => !p.payoutFreeze?.frozen);
  const held = payouts.filter((p) => p.payoutFreeze?.frozen);
  const next = releasable[0];
  const releasableTotal = releasable.reduce((sum, p) => sum + p.netAmount, 0);
  const heldTotal = held.reduce((sum, p) => sum + p.netAmount, 0);
  const truncated = payoutsTotal > payouts.length;
  const hasDebt = debtCents > 0;
  const historyReady = insights.status === 'ready';
  const split = splitHistory(insights.history);
  const [lastMonth, thisMonth] = monthlyCollected(insights.history, 2);
  const shown = payouts.slice(0, VISIBLE_PAYOUTS);
  const firstFree = shown.findIndex((p) => !p.payoutFreeze?.frozen);
  const openOrder = (p: SellerPayoutItem) => router.push(`/dashboard/orders/${p.orderId}`);
  const payoutBadge = (p: SellerPayoutItem, isNext: boolean) =>
    p.payoutFreeze?.frozen ? (
      <Badge variant="warning" size="xs" icon={<Snowflake className="h-3 w-3" />}>Retenido</Badge>
    ) : isNext ? (
      <Badge variant="success" size="xs">Próximo</Badge>
    ) : (
      <Badge variant="neutral" size="xs">Programado</Badge>
    );
  const payoutDateLine = (p: SellerPayoutItem) =>
    p.payoutFreeze?.frozen
      ? `Retenido · ${p.payoutFreeze.reasonLabel ?? 'incidencia abierta'}`
      : `Se paga el ${day(p.transferScheduledAt)}`;

  return (
    <div className="w-full">
      <div className={`container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
        <PageHeader
          title="Resumen financiero"
          description="Lo que vas a recibir de Origen y lo que tienes pendiente con nosotros"
          badgeIcon={CreditCard}
          badgeText="Finanzas"
        />

        {loadError ? (
          <PageError message={loadError} onRetry={() => { setIsLoading(true); void load(); }} />
        ) : stage !== 'connected' ? (
          <Card variant="section" padding="md" data-testid="payments-setup-required">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-bold text-origen-bosque sm:text-lg">
                    {stage === 'pending' ? 'Termina de activar tu cuenta de cobro' : 'Conecta tu cuenta para empezar a cobrar'}
                  </h2>
                  <p className="mt-1 text-sm text-text-subtle">
                    Sin una cuenta de Stripe activa no podemos transferirte tus ventas.
                  </p>
                  {stage === 'pending' && (() => {
                    const missing = describeStripeRequirements(readiness?.payment.requirementsDue ?? []);
                    if (missing.length > 0) {
                      return (
                        <div className="mt-3" data-testid="stripe-missing-requirements">
                          <p className="text-sm font-semibold text-origen-bosque">Lo que falta:</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-text-subtle">
                            {missing.map((m) => <li key={m}>{m}</li>)}
                          </ul>
                        </div>
                      );
                    }
                    return (
                      <p className="mt-3 text-sm text-text-subtle" data-testid="stripe-verifying">
                        Si ya has enviado tus datos, Stripe los está verificando (puede tardar unas horas). No tienes que
                        hacer nada: te avisaremos cuando tu cuenta esté activa.
                      </p>
                    );
                  })()}
                </div>
              </div>
              <Button className="min-h-11 w-full sm:w-auto" onClick={() => router.push('/dashboard/settings/payout-account')}>
                {stage === 'pending' ? 'Continuar configuración' : 'Configurar cobros'}
              </Button>
            </div>
          </Card>
        ) : (
          <MobilePullRefresh onRefresh={load}>
            <div className="space-y-4 sm:space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ToggleGroup
                  type="single"
                  value={vista}
                  onValueChange={(v) => {
                    const next = Array.isArray(v) ? v[0] : v;
                    if (next === 'historial' || next === 'proximos') {
                      const params = new URLSearchParams(searchParams.toString());
                      params.delete('vista');
                      if (next === 'historial') params.set('view', 'history');
                      else params.delete('view');
                      router.push(params.size ? `${pathname}?${params}` : pathname);
                    }
                  }}
                  aria-label="Vista de cobros y pagos"
                >
                  <ToggleGroupItem className="min-h-11 sm:min-h-0" value="proximos">Próximos cobros</ToggleGroupItem>
                  <ToggleGroupItem className="min-h-11 sm:min-h-0" value="historial">Historial</ToggleGroupItem>
                </ToggleGroup>
              </div>

              {vista === 'historial' ? (
                <PayoutHistorySection />
              ) : (
              <>
              <FinanceKpis
                deliveredSales={insights.deliveredSales}
                deliveredOrders={insights.deliveredOrders}
                collected={historyReady ? split.collected : null}
                collectedThisMonth={historyReady ? thisMonth.cobrado : null}
                collectedLastMonth={historyReady ? lastMonth.cobrado : null}
                truncated={insights.truncated}
                pending={releasableTotal}
                pendingTruncated={truncated}
                pendingHint={
                  next
                    ? `Próximo pago el ${day(next.transferScheduledAt)}`
                    : heldTotal > 0
                      ? 'Todo tu saldo está retenido por incidencias'
                      : 'Sin cobros programados'
                }
                held={heldTotal}
                debt={debtCents / 100}
                hasDebt={hasDebt}
              />

              {hasDebt && <DebtAlert debtAmountCents={debtCents} />}

              <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <EarningsTrend history={insights.history} status={insights.status} onRetry={insights.reload} />
                </div>
                <MoneyBreakdown split={split} status={insights.status} />
              </div>

              <section className="space-y-3" data-testid="upcoming-payouts">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-base font-bold text-origen-bosque sm:text-lg">
                    Próximos cobros
                    <Tooltip
                      content="Pedidos entregados pendientes de pago"
                      detailed="Cada fila es un pedido y muestra el importe neto que recibirás y el día en que se transfiere. Si tiene una incidencia abierta, aparece como retenido."
                      size="sm"
                    />
                  </h2>
                  <Link
                    href="/dashboard/settings/payout-account"
                    className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-origen-bosque underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
                  >
                    Cuenta de cobro
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
                {shown.length === 0 ? (
                  <Card variant="section" padding="md">
                    <EmptyState
                      title="Sin cobros pendientes"
                      description="Cuando entregues pedidos, aquí verás cuándo vas a cobrar cada uno."
                    />
                  </Card>
                ) : (
                  // Una fila por cobro a todo el ancho, igual que las facturas (guía 9)
                  <div className="space-y-3">
                    {shown.map((p, index) => (
                      <PayoutCard
                        key={p.orderId}
                        icon={
                          p.payoutFreeze?.frozen ? (
                            <Snowflake className="h-5 w-5 text-feedback-warning-text" aria-hidden="true" />
                          ) : (
                            <CalendarClock className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
                          )
                        }
                        title={p.orderNumber}
                        ariaLabel={`Pedido ${p.orderNumber}`}
                        badge={payoutBadge(p, index === firstFree)}
                        subtitle={payoutDateLine(p)}
                        amount={euros(p.netAmount)}
                        onPress={() => openOrder(p)}
                      />
                    ))}
                  </div>
                )}
                {payoutsTotal > shown.length && (
                  <p className="text-center text-xs text-muted-foreground">
                    +{payoutsTotal - shown.length} pedido{payoutsTotal - shown.length === 1 ? '' : 's'} más pendiente{payoutsTotal - shown.length === 1 ? '' : 's'} de cobro
                  </p>
                )}
              </section>

              {policyLoaded && <PayoutScheduleNotice days={payoutPolicy.payoutRetentionDays} />}

              <DebtsSection />

              {/* Consulta puntual: cómo y cuándo se cobra cada venta (plegada) */}
              <PayoutRulesCard policy={payoutPolicy} />
              <PayoutGlossary />

              </>
              )}
            </div>
          </MobilePullRefresh>
        )}
      </div>
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <Suspense fallback={<PageLoader className="animate-fade-in" />}>
      <PaymentsContent />
    </Suspense>
  );
}
