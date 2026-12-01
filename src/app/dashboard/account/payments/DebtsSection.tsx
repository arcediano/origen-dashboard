'use client';

/**
 * @component DebtsSection
 * @description «Deudas y contracargos»: lo que el productor debe a Origen, en dos grupos según qué va a pasar con cada
 * importe — «Se descuenta de tus próximos cobros» (deuda confirmada: se resta de las siguientes transferencias, sin cargo
 * en el banco) y «Lo gestionaremos contigo» (p. ej. un contracargo perdido con el pago ya transferido: no se descuenta nada
 * hasta acordarlo). Cada deuda dice de dónde viene (con enlace al pedido). Las ya resueltas quedan al final, en pequeño.
 */

import Link from 'next/link';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { CheckCircle2 } from 'lucide-react';
import { Card, EmptyState } from '@arcediano/ux-library';
import type { SellerDebtEntry, SellerDebtStatus } from '@/lib/api/orders';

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

function DebtItem({ e }: { e: SellerDebtEntry }) {
  return (
    <li className="px-4 py-3.5 sm:px-5" data-testid="seller-debt">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-origen-bosque">
            {KIND_LABEL[e.kind]}
            {e.orderNumber ? ` · Pedido ${e.orderNumber}` : ''}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">Registrada el {day(e.createdAt)}</p>
        </div>
        <span className="shrink-0 text-base font-bold tabular-nums text-origen-bosque">{euros(e.remaining)}</span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-text-subtle">{debtCause(e)}</p>
      {e.orderId && e.orderNumber && (
        <Link
          href={`/dashboard/orders/${e.orderId}`}
          className="mt-2 inline-flex min-h-9 items-center text-xs font-semibold text-hoja-tinta underline underline-offset-2"
        >
          Ver el pedido {e.orderNumber}
        </Link>
      )}
    </li>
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
    <Card variant="section" padding="none" data-testid={testId}>
      <header
        className={`border-b border-border-subtle px-4 py-3.5 sm:px-5 ${
          tone === 'danger' ? 'bg-feedback-danger-subtle' : 'bg-feedback-warning-subtle'
        }`}
      >
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-sm font-bold text-origen-bosque">{title}</h3>
          <span className="text-sm font-bold tabular-nums text-origen-bosque">{euros(total)}</span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-text-subtle">{explanation}</p>
      </header>
      <ul className="divide-y divide-border-subtle">
        {entries.map((e) => (
          <DebtItem key={e.id} e={e} />
        ))}
      </ul>
    </Card>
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
        <Card variant="section" padding="none" data-testid="debts-resolved">
          <header className="border-b border-border-subtle px-4 py-3 sm:px-5">
            <h3 className="text-sm font-bold text-origen-bosque">Resueltas</h3>
          </header>
          <ul className="divide-y divide-border-subtle">
            {resolved.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5" data-testid="seller-debt-resolved">
                <div className="min-w-0">
                  <p className="text-sm text-origen-bosque">
                    {KIND_LABEL[e.kind]}
                    {e.orderNumber ? ` · Pedido ${e.orderNumber}` : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {e.status === 'SETTLED' ? 'Saldada' : 'Condonada'}
                    {e.resolvedAt ? ` el ${day(e.resolvedAt)}` : ''}
                  </p>
                </div>
                <span className="shrink-0 text-sm tabular-nums text-text-subtle">{euros(e.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
