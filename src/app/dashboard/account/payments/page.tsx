/**
 * @page Account - Payments
 * @version 3.0.0
 * @description Vista rápida de Cobros: qué va a recibir el productor y si debe algo a Origen.
 * La gestión de la cuenta de Stripe vive en /stripe y el historial completo en /history.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { AlertCircle, CalendarClock, ChevronRight, CreditCard, History, Landmark, Snowflake } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardIconHeader,
  EmptyState,
  MobilePullRefresh,
  PageError,
  PageLoader,
  appShellPaddingClass,
  NAV_HEIGHT_MOBILE_DASHBOARD,
} from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { loadProducerProfile } from '@/lib/api/onboarding';
import { fetchSellerPayouts, type SellerPayoutItem } from '@/lib/api/orders';
import { DebtsSection } from './DebtsSection';
import { DebtAlert } from './DebtAlert';

const PAYOUTS_LIMIT = 50;
const VISIBLE_PAYOUTS = 5;

const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const day = (iso: string) => format(new Date(iso), "d 'de' MMM", { locale: es });

type AccountStage = 'connected' | 'pending' | 'empty';

function Kpi({ label, value, hint, tone = 'default' }: { label: string; value: string; hint: string; tone?: 'default' | 'danger' | 'success' }) {
  const valueColor = tone === 'danger' ? 'text-feedback-danger-text' : 'text-origen-bosque';
  return (
    <Card padding="md" className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">{label}</p>
      <p className={`mt-1 truncate text-2xl font-extrabold tabular-nums sm:text-3xl ${valueColor}`}>{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </Card>
  );
}

export default function PaymentsPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stage, setStage] = useState<AccountStage>('empty');
  const [debtCents, setDebtCents] = useState(0);
  const [payouts, setPayouts] = useState<SellerPayoutItem[]>([]);
  const [payoutsTotal, setPayoutsTotal] = useState(0);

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

  return (
    <div className="w-full">
      <div className={`container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
        <PageHeader
          title="Cobros"
          description="Lo que vas a recibir de Origen y lo que tienes pendiente con nosotros"
          badgeIcon={CreditCard}
          badgeText="Cobros"
          showBackButton
          onBack={() => router.push('/dashboard/account')}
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
                </div>
              </div>
              <Button className="min-h-11 w-full sm:w-auto" onClick={() => router.push('/dashboard/account/payments/stripe')}>
                {stage === 'pending' ? 'Continuar configuración' : 'Configurar cobros'}
              </Button>
            </div>
          </Card>
        ) : (
          <MobilePullRefresh onRefresh={load}>
            <div className="space-y-4 sm:space-y-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                <Kpi
                  label="Próximo cobro"
                  value={next ? euros(next.netAmount) : '—'}
                  hint={next ? `Pedido ${next.orderNumber} · ${day(next.transferScheduledAt)}` : 'No tienes cobros programados'}
                />
                <Kpi
                  label="Pendiente de cobrar"
                  value={`${euros(releasableTotal)}${truncated ? '+' : ''}`}
                  hint={heldTotal > 0 ? `+ ${euros(heldTotal)} retenidos por incidencias` : `${releasable.length} pedido${releasable.length === 1 ? '' : 's'}`}
                />
                <Kpi
                  label="Deuda con Origen"
                  value={euros(debtCents / 100)}
                  tone={hasDebt ? 'danger' : 'success'}
                  hint={hasDebt ? 'Se descuenta de tus próximos cobros' : 'Estás al día'}
                />
              </div>

              {hasDebt ? <DebtAlert debtAmountCents={debtCents} /> : <DebtsSection />}

              <Card variant="section" padding="none" data-testid="upcoming-payouts">
                <CardHeader className="border-b border-border-subtle p-4 sm:p-5 lg:p-6">
                  <CardIconHeader
                    icon={<CalendarClock className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />}
                    title="Próximos cobros"
                    size="md"
                  />
                </CardHeader>
                <CardContent className="p-0">
                  {shown.length === 0 ? (
                    <EmptyState
                      title="Sin cobros pendientes"
                      description="Cuando entregues pedidos, aquí verás cuándo vas a cobrar cada uno."
                    />
                  ) : (
                    <ul className="divide-y divide-border-subtle">
                      {shown.map((p) => (
                        <li key={p.orderId}>
                          <button
                            type="button"
                            onClick={() => router.push(`/dashboard/orders/${p.orderId}`)}
                            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-alt sm:px-5 lg:px-6"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-origen-bosque">Pedido {p.orderNumber}</p>
                              {p.payoutFreeze?.frozen ? (
                                <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                                  <Snowflake className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span className="truncate">Retenido · {p.payoutFreeze.reasonLabel ?? 'incidencia abierta'}</span>
                                </p>
                              ) : (
                                <p className="mt-0.5 text-xs text-muted-foreground">Se paga el {day(p.transferScheduledAt)}</p>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {p.payoutFreeze?.frozen && <Badge variant="warning" size="xs">Retenido</Badge>}
                              <span className="text-base font-bold tabular-nums text-origen-bosque">{euros(p.netAmount)}</span>
                              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {payoutsTotal > shown.length && (
                    <p className="border-t border-border-subtle px-4 py-3 text-center text-xs text-muted-foreground sm:px-5 lg:px-6">
                      +{payoutsTotal - shown.length} pedido{payoutsTotal - shown.length === 1 ? '' : 's'} más pendiente{payoutsTotal - shown.length === 1 ? '' : 's'} de cobro
                    </p>
                  )}
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                <Button variant="outline" className="min-h-11 justify-start" onClick={() => router.push('/dashboard/account/payments/history')}>
                  <History className="mr-2 h-4 w-4" aria-hidden="true" />
                  Ver historial de cobros
                </Button>
                <Button variant="outline" className="min-h-11 justify-start" onClick={() => router.push('/dashboard/account/payments/stripe')}>
                  <Landmark className="mr-2 h-4 w-4" aria-hidden="true" />
                  Cuenta de cobro y plazos
                </Button>
              </div>
            </div>
          </MobilePullRefresh>
        )}
      </div>
    </div>
  );
}
