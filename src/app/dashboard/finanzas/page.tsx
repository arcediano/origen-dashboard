/**
 * @page Finanzas - Cobros y pagos
 * @version 4.0.0
 * @description Qué va a recibir el productor y si debe algo a Origen. Vive en «Finanzas» (menú lateral), no en «Cuenta»:
 * es dinero del negocio, no un ajuste personal. La configuración de la cuenta de Stripe vive en Cuenta → Cuenta de cobro
 * (/dashboard/account/cobro) y el historial completo en /dashboard/finanzas/historial.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { AlertCircle, CalendarClock, ChevronRight, CreditCard, History, Receipt, Settings, Snowflake } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardIconHeader,
  EmptyState,
  MobilePullRefresh,
  PageError,
  PageLoader,
  Table,
  appShellPaddingClass,
  NAV_HEIGHT_MOBILE_DASHBOARD,
  type Column,
} from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { loadProducerProfile } from '@/lib/api/onboarding';
import { fetchSellerPayouts, DEFAULT_PAYOUT_POLICY_DAYS, type PayoutPolicyDays, type SellerPayoutItem } from '@/lib/api/orders';
import { DebtsSection } from './DebtsSection';
import { DebtAlert } from './DebtAlert';
import { PayoutCard } from './PayoutCard';
import { PayoutRulesCard } from './PayoutRulesCard';
import { PayoutScheduleNotice } from './PayoutScheduleNotice';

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
  const payoutColumns: Column<SellerPayoutItem>[] = [
    { key: 'order', header: 'Pedido', accessor: (p) => <span className="text-sm font-medium text-origen-bosque">{p.orderNumber}</span> },
    { key: 'status', header: 'Estado', accessor: (p) => payoutBadge(p, shown.indexOf(p) === firstFree) },
    { key: 'date', header: 'Fecha de pago', accessor: (p) => <span className="text-sm text-text-subtle">{payoutDateLine(p)}</span> },
    { key: 'amount', header: 'Importe', className: 'text-right', accessor: (p) => <span className="text-sm font-bold tabular-nums text-origen-bosque">{euros(p.netAmount)}</span> },
  ];

  return (
    <div className="w-full">
      <div className={`container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
        <PageHeader
          title="Cobros y pagos"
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
                  hint={hasDebt ? 'Se cobra de tu cuenta de Stripe' : 'Estás al día'}
                />
              </div>

              {policyLoaded && <PayoutScheduleNotice days={payoutPolicy.payoutRetentionDays} />}

              {hasDebt && <DebtAlert debtAmountCents={debtCents} />}
              <DebtsSection />

              <section className="space-y-3" data-testid="upcoming-payouts">
                <CardIconHeader
                  icon={<CalendarClock className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />}
                  title="Próximos cobros"
                  size="md"
                />
                {shown.length === 0 ? (
                  <Card variant="section" padding="md">
                    <EmptyState
                      title="Sin cobros pendientes"
                      description="Cuando entregues pedidos, aquí verás cuándo vas a cobrar cada uno."
                    />
                  </Card>
                ) : (
                  <>
                    {/* Móvil: tarjetas, como Pedidos */}
                    <div className="block space-y-3 lg:hidden">
                      {shown.map((p, index) => (
                        <PayoutCard
                          key={p.orderId}
                          icon={
                            p.payoutFreeze?.frozen ? (
                              <Snowflake className="h-5 w-5 text-feedback-warning-text" aria-hidden="true" />
                            ) : (
                              <CalendarClock className="h-5 w-5 text-origen-pino" aria-hidden="true" />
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
                    {/* Escritorio: tabla */}
                    <div className="hidden lg:block">
                      <Table
                        data={shown}
                        columns={payoutColumns}
                        keyExtractor={(p) => p.orderId}
                        onRowClick={openOrder}
                      />
                    </div>
                  </>
                )}
                {payoutsTotal > shown.length && (
                  <p className="text-center text-xs text-muted-foreground">
                    +{payoutsTotal - shown.length} pedido{payoutsTotal - shown.length === 1 ? '' : 's'} más pendiente{payoutsTotal - shown.length === 1 ? '' : 's'} de cobro
                  </p>
                )}
              </section>

              {/* Consulta puntual: cómo y cuándo se cobra cada venta (plegada) */}
              <PayoutRulesCard policy={payoutPolicy} />

              {/* Hub de subsecciones (guía §7.4): una fila por destino, con qué encontrarás en cada una */}
              <Card padding="none" data-testid="payments-links">
                <ul className="divide-y divide-border-subtle">
                  {[
                    {
                      href: '/dashboard/finanzas/historial',
                      icon: History,
                      title: 'Historial de cobros',
                      description: 'Todo lo cobrado, programado, revertido o reembolsado',
                    },
                    {
                      href: '/dashboard/finanzas/facturas-origen',
                      icon: Receipt,
                      title: 'Facturas de Origen',
                      description: 'Comisión mensual, publicidad y créditos de IA que Origen te factura',
                    },
                    {
                      href: '/dashboard/account/cobro',
                      icon: Settings,
                      title: 'Cuenta de cobro (Stripe)',
                      description: 'Datos bancarios y verificación: está en Cuenta',
                    },
                  ].map(({ href, icon: Icon, title, description }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-origen-pastel/40 sm:px-5"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-origen-pradera/10">
                          <Icon className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-origen-bosque">{title}</span>
                          <span className="block text-xs text-muted-foreground line-clamp-1">{description}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </MobilePullRefresh>
        )}
      </div>
    </div>
  );
}
