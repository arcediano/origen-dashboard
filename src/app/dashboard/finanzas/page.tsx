/**
 * @page Finanzas - Cobros y pagos
 * @version 4.0.0
 * @description Qué va a recibir el productor y si debe algo a Origen. Vive en «Finanzas» (menú lateral), no en «Cuenta»:
 * es dinero del negocio, no un ajuste personal. La configuración de la cuenta de Stripe vive en Cuenta → Cuenta de cobro
 * (/dashboard/account/cobro). Dos vistas en la misma pantalla (`?vista=`): «Próximos cobros» (por defecto) e «Historial».
 */

'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
<<<<<<< HEAD
import { AlertCircle, CalendarClock, ChevronRight, CreditCard, Receipt, Settings, Snowflake } from 'lucide-react';
=======
import { AlertCircle, CalendarClock, ChevronRight, Coins, CreditCard, FileText, Receipt, Settings, Snowflake } from 'lucide-react';
>>>>>>> b8483e954937465ed7f6f227d2004c62bee7a1d4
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

const PAYOUTS_LIMIT = 50;
const VISIBLE_PAYOUTS = 5;

const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const day = (iso: string) => format(new Date(iso), "d 'de' MMM", { locale: es });

type AccountStage = 'connected' | 'pending' | 'empty';

/** Atajos de Finanzas: todo el dinero y los documentos a un toque. Icono pastel sobre card blanca (guía 1.3). */
const SHORTCUTS = [
<<<<<<< HEAD
  { href: '/dashboard/finanzas/facturacion', icon: Receipt, title: 'Facturación', hint: 'Tus ventas, comisiones y servicios' },
=======
  { href: '/dashboard/finanzas/creditos', icon: Coins, title: 'Créditos y Rewards', hint: 'Saldo, premios por vender y movimientos' },
  { href: '/dashboard/finanzas/facturas-origen', icon: Receipt, title: 'Facturas de Origen', hint: 'Comisión, publicidad y créditos de IA' },
  { href: '/dashboard/facturas', icon: FileText, title: 'Facturas de venta', hint: 'Las de tus pedidos' },
>>>>>>> b8483e954937465ed7f6f227d2004c62bee7a1d4
  { href: '/dashboard/account/cobro', icon: Settings, title: 'Cuenta de cobro', hint: 'Tu cuenta de Stripe' },
] as const;

function Shortcuts() {
  return (
<<<<<<< HEAD
    <nav aria-label="Accesos de Finanzas" className="grid gap-3 sm:grid-cols-2" data-testid="finance-shortcuts">
=======
    <nav aria-label="Accesos de Finanzas" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="finance-shortcuts">
>>>>>>> b8483e954937465ed7f6f227d2004c62bee7a1d4
      {SHORTCUTS.map(({ href, icon: Icon, title, hint }) => (
        <Link
          key={href}
          href={href}
          className="group flex min-h-16 items-center gap-3.5 rounded-xl border border-border bg-surface-alt px-4 py-3.5 shadow-origen transition-colors hover:border-origen-pradera focus:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera sm:rounded-2xl"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-origen-pastel shadow-subtle">
            <Icon className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-origen-bosque">{title}</span>
            <span className="block truncate text-xs text-text-subtle">{hint}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-text-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      ))}
    </nav>
  );
}

/** Resumen: una cifra principal (lo que vas a cobrar) y, debajo, lo secundario en bloques tintados. */
function SummaryHero({
  pending,
  hint,
  held,
  debt,
  hasDebt,
}: {
  pending: string;
  hint: string;
  held: number;
  debt: number;
  hasDebt: boolean;
}) {
  return (
    <section
      className="rounded-2xl border border-border bg-surface-alt p-5 shadow-subtle sm:rounded-[28px] sm:p-6 lg:p-8"
      data-testid="finance-summary"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">Pendiente de cobrar</p>
      <p className="mt-1 truncate text-4xl font-extrabold tabular-nums text-origen-bosque sm:text-5xl">{pending}</p>
      <p className="mt-1.5 text-sm text-text-subtle">{hint}</p>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-origen-pastel/40 px-4 py-3.5">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-text-subtle">
            <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
            Retenido por incidencias
          </dt>
          <dd className="mt-0.5 text-lg font-bold tabular-nums text-origen-bosque">{euros(held)}</dd>
        </div>
        <div className={`rounded-2xl px-4 py-3.5 ${hasDebt ? 'bg-feedback-danger-subtle' : 'bg-origen-pastel/40'}`}>
          <dt className="text-xs font-semibold text-text-subtle">Deuda con Origen</dt>
          <dd className={`mt-0.5 text-lg font-bold tabular-nums ${hasDebt ? 'text-feedback-danger-text' : 'text-origen-bosque'}`}>
            {euros(debt)}
            <span className="ml-2 text-xs font-medium text-text-subtle">
              {hasDebt ? 'Se cobra de tu cuenta de Stripe' : 'Estás al día'}
            </span>
          </dd>
        </div>
      </dl>
    </section>
  );
}

function PaymentsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const vista: 'proximos' | 'historial' = searchParams.get('vista') === 'historial' ? 'historial' : 'proximos';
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
              <Button className="min-h-11 w-full sm:w-auto" onClick={() => router.push('/dashboard/account/cobro')}>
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
                      router.push(next === 'historial' ? `${pathname}?vista=historial` : pathname);
                    }
                  }}
                  aria-label="Vista de cobros y pagos"
                >
                  <ToggleGroupItem value="proximos">Próximos cobros</ToggleGroupItem>
                  <ToggleGroupItem value="historial">Historial</ToggleGroupItem>
                </ToggleGroup>
              </div>

              {vista === 'historial' ? (
                <PayoutHistorySection />
              ) : (
              <>
              <SummaryHero
                pending={`${euros(releasableTotal)}${truncated ? '+' : ''}`}
                hint={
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

              <Shortcuts />

              {policyLoaded && <PayoutScheduleNotice days={payoutPolicy.payoutRetentionDays} />}

              {hasDebt && <DebtAlert debtAmountCents={debtCents} />}
              <DebtsSection />

              <section className="space-y-3" data-testid="upcoming-payouts">
                <h2 className="text-base font-bold text-origen-bosque sm:text-lg">Próximos cobros</h2>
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
