'use client';

/**
 * @component DebtAlert
 * @description Aviso de deuda de la página de Cobros: solo el importe y aclara que NO se resta de los cobros (se cobra del saldo de Stripe). El desglose de cada deuda y cómo se
 * cobra (directamente del saldo de su cuenta de Stripe) viven en `DebtsSection`, que ahora se ve siempre.
 */

import { Alert, AlertDescription } from '@arcediano/ux-library';
import type { SellerDebtEntry } from '@/lib/api/orders';

const euros = (n: number) => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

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

export function DebtAlert({ debtAmountCents }: { debtAmountCents: number }) {
  return (
    <Alert variant="error" data-testid="debt-alert">
      <AlertDescription>
        <p>
          Tienes una deuda de <strong>{euros(debtAmountCents / 100)}</strong> con Origen.{' '}
          <strong>No se resta de tus cobros:</strong> se cobra directamente de tu saldo de Stripe. El detalle de cada
          deuda, con su pedido, está justo debajo.
        </p>
      </AlertDescription>
    </Alert>
  );
}
