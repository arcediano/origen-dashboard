'use client';

/**
 * @component DebtsSection
 * @description Deudas y contracargos del productor con el pedido que los origina. Solo se muestra si
 * hay alguna. Las deudas confirmadas se cobran directamente del saldo de su cuenta de Stripe (no se
 * descuentan de sus pagos) con un concepto que identifica disputa y pedido. Un contracargo perdido
 * lo gestiona Origen con el productor antes de cobrarlo.
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, Badge, Card, CardContent, CardHeader, CardIconHeader, type BadgeProps } from '@arcediano/ux-library';
import { PayoutCard } from './PayoutCard';
import { debtCause } from './DebtAlert';
import { fetchSellerDebts, type SellerDebtEntry } from '@/lib/api/orders';

const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const day = (iso: string) => {
  try {
    return format(new Date(iso), 'd MMM yyyy', { locale: es });
  } catch {
    return iso;
  }
};

const KIND_LABEL: Record<SellerDebtEntry['kind'], string> = {
  CHARGEBACK_LOST: 'Contracargo perdido',
  REVERSAL_FAILED: 'Reembolso sin saldo en tu cuenta',
  STRIPE_FEE: 'Tasa de Stripe de un reembolso por un fallo en tu pedido',
  MANUAL: 'Deuda anterior',
};

/** Línea principal: el mismo concepto que ve el productor en el cargo de su cuenta de Stripe. */
export function debtTitle(e: Pick<SellerDebtEntry, 'concept' | 'kind' | 'orderNumber'>): string {
  if (e.concept) return e.concept;
  return `${KIND_LABEL[e.kind]}${e.orderNumber ? ` · Pedido ${e.orderNumber}` : ''}`;
}

export function debtStatusMeta(
  e: Pick<SellerDebtEntry, 'status' | 'chargedAt' | 'chargeFailedAt'>,
): { label: string; variant: BadgeProps['variant'] } {
  switch (e.status) {
    case 'PENDING_REVIEW':
      return { label: 'Lo gestionaremos contigo', variant: 'warning' };
    case 'OPEN':
      return e.chargeFailedAt
        ? { label: 'Vencida: no hay saldo en tu cuenta de Stripe', variant: 'danger' }
        : { label: 'Cobro en curso', variant: 'danger' };
    case 'SETTLED':
      return e.chargedAt
        ? { label: 'Cobrada de tu cuenta de Stripe', variant: 'success' }
        : { label: 'Saldada', variant: 'success' };
    default:
      return { label: 'Condonada', variant: 'neutral' };
  }
}

export function DebtsSection() {
  const router = useRouter();
  const [entries, setEntries] = useState<SellerDebtEntry[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchSellerDebts().then((r) => {
      if (!cancelled && !r.error) setEntries(r.data ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!entries || entries.length === 0) return null;
  const hasPending = entries.some((e) => e.status === 'PENDING_REVIEW');
  const hasOpen = entries.some((e) => e.status === 'OPEN');
  const hasOverdue = entries.some((e) => e.status === 'OPEN' && e.chargeFailedAt);

  return (
    <Card data-testid="debts-section">
      <CardHeader>
        <CardIconHeader
          icon={<AlertTriangle className="h-5 w-5" />}
          title="Deudas y contracargos"
          description="Importes pendientes con Origen y el pedido del que vienen."
        />
      </CardHeader>
      <CardContent className="space-y-4">
        {hasPending && (
          <Alert variant="warning">
            <AlertDescription>
              Cuando el banco del comprador gana un contracargo, el dinero se devuelve al comprador. Si ese pedido ya
              te lo habíamos pagado, el importe queda pendiente de regularizar. <strong>No se te cobra nada
              todavía</strong>: nos pondremos en contacto contigo para acordar cómo resolverlo.
            </AlertDescription>
          </Alert>
        )}
        {hasOpen && (
          <Alert variant={hasOverdue ? 'error' : 'info'}>
            <AlertDescription>
              {hasOverdue
                ? 'No hemos podido cobrar alguna deuda del saldo de tu cuenta de Stripe. Tus pagos siguen llegando con normalidad, pero la deuda sigue vencida: te contactaremos para regularizarla.'
                : 'Las deudas confirmadas se cobran directamente del saldo de tu cuenta de Stripe, sin que tengas que hacer nada. El concepto del cargo indica la disputa y el pedido.'}
            </AlertDescription>
          </Alert>
        )}
        {/* Tarjetas, como cobros y Pedidos: al pulsar, abre el pedido del que viene la deuda */}
        <div className="space-y-3">
          {entries.map((e) => {
            const meta = debtStatusMeta(e);
            return (
              <div key={e.id} data-testid="seller-debt">
                <PayoutCard
                  icon={<AlertTriangle className="h-5 w-5 text-feedback-warning-text" aria-hidden="true" />}
                  title={debtTitle(e)}
                  badge={<Badge variant={meta.variant} size="xs">{meta.label}</Badge>}
                  badgeBelowText
                  subtitle={
                    <>
                      Registrada el {day(e.createdAt)}
                      {e.chargedAt ? ` · Cobrada el ${day(e.chargedAt)}` : ''}
                    </>
                  }
                  meta={debtCause(e)}
                  amount={euros(e.status === 'SETTLED' || e.status === 'WAIVED' ? e.amount : e.remaining)}
                  onPress={e.orderId ? () => router.push(`/dashboard/orders/${e.orderId}`) : undefined}
                />
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
