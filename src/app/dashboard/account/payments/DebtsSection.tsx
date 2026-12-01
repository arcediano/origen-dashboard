'use client';

/**
 * @component DebtsSection
 * @description «Deudas y contracargos»: lo que el productor debe a Origen, en dos grupos según qué va a pasar con cada
 * importe — «Se descuenta de tus próximos cobros» (deuda confirmada: se resta de las siguientes transferencias, sin cargo
 * en el banco) y «Lo gestionaremos contigo» (p. ej. un contracargo perdido con el pago ya transferido: no se descuenta nada
 * hasta acordarlo). Cada deuda dice de dónde viene (con enlace al pedido). Las ya resueltas quedan al final, en pequeño.
 */

import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { AlertTriangle, CheckCircle2, Scale } from 'lucide-react';
import { Card, EmptyState } from '@arcediano/ux-library';
import type { SellerDebtEntry, SellerDebtStatus } from '@/lib/api/orders';
import { PayoutCard } from './PayoutCard';

const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const day = (iso: string) => {
  try {
    return format(new Date(iso), 'd MMM yyyy', { locale: es });
  } catch {
    return iso;
  }
};

/** Qué la originó, con el pedido. */
export function debtCause(e: Pick<SellerDebtEntry, 'kind' | 'orderNumber'>): string {
  const order = e.orderNumber ? `del pedido ${e.orderNumber}` : 'de un pedido';
  switch (e.kind) {
    case 'STRIPE_FEE':
      return `La tasa de Stripe de una disputa ${order}: se resolvió a favor del comprador por un fallo en el procesamiento del pedido y el equipo de Origen decidió que esa tasa corre a tu cargo.`;
    case 'REVERSAL_FAILED':
      return `Una devolución ${order} que no se pudo compensar en el saldo de tu cuenta de Stripe.`;
    case 'CHARGEBACK_LOST':
      return `Un contracargo perdido ${order}: el banco del comprador le devolvió el dinero.`;
    default:
      return 'Una deuda anterior con Origen.';
  }
}

const KIND_LABEL: Record<SellerDebtEntry['kind'], string> = {
  CHARGEBACK_LOST: 'Contracargo perdido',
  REVERSAL_FAILED: 'Reembolso sin saldo en tu cuenta',
  STRIPE_FEE: 'Tasa de Stripe de una disputa',
  MANUAL: 'Deuda anterior',
};

const RESOLVED: SellerDebtStatus[] = ['SETTLED', 'WAIVED'];
const isActive = (e: SellerDebtEntry) => !RESOLVED.includes(e.status);

/** Tarjeta de deuda: misma anatomía que las de cobros y Pedidos; al pulsar, abre el pedido del que viene. */
function DebtItem({ e, tone }: { e: SellerDebtEntry; tone: 'danger' | 'warning' }) {
  const router = useRouter();
  return (
    <div data-testid="seller-debt">
      <PayoutCard
        icon={
          tone === 'danger' ? (
            <Scale className="h-5 w-5 text-feedback-danger-text" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-feedback-warning-text" aria-hidden="true" />
          )
        }
        title={KIND_LABEL[e.kind]}
        ariaLabel={`${KIND_LABEL[e.kind]}${e.orderNumber ? ` del pedido ${e.orderNumber}` : ''}`}
        subtitle={
          <>
            {e.orderNumber ? `Pedido ${e.orderNumber} · ` : ''}registrada el {day(e.createdAt)}
          </>
        }
        meta={debtCause(e)}
        amount={euros(e.remaining)}
        onPress={e.orderId ? () => router.push(`/dashboard/orders/${e.orderId}`) : undefined}
      />
    </div>
  );
}

function Group({
  testId,
  title,
  explanation,
  entries,
  tone,
}: {
  testId: string;
  title: string;
  explanation: string;
  entries: SellerDebtEntry[];
  tone: 'danger' | 'warning';
}) {
  if (entries.length === 0) return null;
  const total = entries.reduce((sum, e) => sum + e.remaining, 0);
  return (
    <section className="space-y-3" data-testid={testId}>
      <header
        className={`rounded-xl border px-4 py-3.5 sm:rounded-2xl sm:px-5 ${
          tone === 'danger'
            ? 'border-feedback-danger-border bg-feedback-danger-subtle'
            : 'border-feedback-warning-border bg-feedback-warning-subtle'
        }`}
      >
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-bold text-origen-bosque">{title}</h3>
          <span className="text-sm font-bold tabular-nums text-origen-bosque">{euros(total)}</span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-text-subtle">{explanation}</p>
      </header>
      {entries.map((e) => (
        <DebtItem key={e.id} e={e} tone={tone} />
      ))}
    </section>
  );
}

export function DebtsSection({ entries }: { entries: SellerDebtEntry[] }) {
  const open = entries.filter((e) => e.status === 'OPEN' && e.remaining > 0);
  const pending = entries.filter((e) => e.status === 'PENDING_REVIEW');
  const resolved = entries.filter((e) => RESOLVED.includes(e.status));

  if (!entries.some(isActive) && resolved.length === 0) {
    return (
      <Card variant="section" padding="md" data-testid="debts-section">
        <EmptyState
          size="sm"
          icon={<CheckCircle2 className="h-6 w-6" />}
          title="No tienes deudas ni contracargos"
          description="Si un contracargo o una devolución dejara un importe pendiente con Origen, aparecería aquí con el pedido del que viene."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4" data-testid="debts-section">
      <Group
        testId="debts-open"
        title="Se descuenta de tus próximos cobros"
        explanation="Se resta automáticamente de tus siguientes transferencias, de cualquier pedido, hasta quedar a cero. No se te hace ningún cargo en el banco y no tienes que hacer nada."
        entries={open}
        tone="danger"
      />
      <Group
        testId="debts-pending"
        title="Lo gestionaremos contigo"
        explanation="Cuando el banco del comprador gana un contracargo, el dinero se le devuelve; si el pedido ya te lo habíamos pagado, queda pendiente. No se te descuenta nada automáticamente: nos pondremos en contacto contigo para acordar cómo resolverlo."
        entries={pending}
        tone="warning"
      />
      {resolved.length > 0 && (
        <section className="space-y-3" data-testid="debts-resolved">
          <h3 className="px-1 text-sm font-bold text-origen-bosque">Resueltas</h3>
          {resolved.map((e) => (
            <div key={e.id} data-testid="seller-debt-resolved">
              <PayoutCard
                icon={<CheckCircle2 className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />}
                title={KIND_LABEL[e.kind]}
                ariaLabel={`${KIND_LABEL[e.kind]}${e.orderNumber ? ` del pedido ${e.orderNumber}` : ''}`}
                subtitle={
                  <>
                    {e.status === 'SETTLED' ? 'Saldada' : 'Condonada'}
                    {e.resolvedAt ? ` el ${day(e.resolvedAt)}` : ''}
                  </>
                }
                meta={e.orderNumber ? `Pedido ${e.orderNumber}` : undefined}
                amount={euros(e.amount)}
                className="opacity-80"
              />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
