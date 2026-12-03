'use client';

/**
 * @file ReturnReceiptCard.tsx
 * @description «Devolución recibida»: cuando el comprador devuelve un pedido, el productor confirma aquí que ha recibido
 * el producto sin tocar, o reporta un problema. Origen solo aprueba el reembolso tras esa confirmación.
 */

import { useState } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { CheckCircle2, PackageCheck, AlertTriangle, Truck } from 'lucide-react';
import { Alert, Button, Textarea } from '@arcediano/ux-library';
import { confirmReturnReceived } from '@/lib/api/orders';
import type { ReturnReceipt } from '@/types/order';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';

const day = (iso: string) => format(new Date(iso), "d 'de' MMMM", { locale: es });

export function ReturnReceiptCard({
  orderId,
  receipt,
  onChanged,
  className,
}: {
  orderId: string;
  receipt: ReturnReceipt;
  /** Recarga el pedido tras confirmar. */
  onChanged: () => void | Promise<void>;
  className?: string;
}) {
  const [reporting, setReporting] = useState(false);
  const [issue, setIssue] = useState('');
  const [busy, setBusy] = useState<null | 'ok' | 'issue'>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(payload: Parameters<typeof confirmReturnReceived>[1], kind: 'ok' | 'issue') {
    setBusy(kind);
    setError(null);
    const res = await confirmReturnReceived(orderId, payload);
    setBusy(null);
    if (res.error || !res.data) {
      setError(res.error ?? 'No se pudo guardar. Inténtalo de nuevo.');
      return;
    }
    await onChanged();
  }

  const closed = receipt.step === 'RECEIVED' || receipt.step === 'ISSUE';

  return (
    <div
      className={cn('rounded-2xl border border-border bg-surface-alt p-4 shadow-subtle space-y-3', className)}
      data-testid="return-receipt-card"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-origen-pradera/15 text-origen-bosque" aria-hidden="true">
          <PackageCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">Devolución del comprador</h3>
          <p className="text-sm text-text-subtle">
            Origen reembolsa al comprador cuando confirmes que has recibido el producto sin tocar. Hasta entonces, tu cobro de este pedido
            queda en espera.
          </p>
        </div>
      </div>

      {receipt.step === 'AWAITING_SHIPMENT' && (
        <Alert variant="info" data-testid="return-awaiting-shipment">
          <span className="flex items-start gap-2">
            <Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>El comprador aún no ha enviado el producto (tiene hasta el {day(receipt.shipDeadlineAt)}). Te avisaremos cuando lo envíe.</span>
          </span>
        </Alert>
      )}

      {receipt.step !== 'AWAITING_SHIPMENT' && receipt.shippedAt && (
        <p className="flex items-start gap-2 text-sm text-foreground" data-testid="return-shipped-info">
          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
          <span>
            El comprador avisó del envío el {day(receipt.shippedAt)}
            {receipt.shippedNote ? <> · <span className="font-medium break-words">{receipt.shippedNote}</span></> : null}.
          </span>
        </p>
      )}

      {receipt.step === 'AWAITING_RECEIPT' && !reporting && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="primary"
            size="md"
            className="min-h-11 w-full sm:w-auto"
            onClick={() => void send({ outcome: 'OK' }, 'ok')}
            loading={busy === 'ok'}
            loadingText="Guardando..."
            data-testid="return-received-ok"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            He recibido el producto sin tocar
          </Button>
          <Button variant="outline" size="md" className={cn(TINTED_BUTTON, 'min-h-11 w-full sm:w-auto')} onClick={() => setReporting(true)} data-testid="return-report-issue">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Hay un problema
          </Button>
        </div>
      )}

      {receipt.step === 'AWAITING_RECEIPT' && reporting && (
        <div className="space-y-3 rounded-xl border border-border-subtle bg-surface p-3">
          <Textarea
            label="¿Qué problema tiene la devolución?"
            rows={3}
            value={issue}
            onChange={(e) => setIssue(e.target.value)}
            placeholder="Ej.: ha llegado abierto, usado o incompleto…"
            maxLength={1000}
            showCharCount
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="primary"
              size="md"
              className="min-h-11 w-full sm:w-auto"
              disabled={issue.trim().length < 10}
              onClick={() => void send({ outcome: 'ISSUE', issue: issue.trim() }, 'issue')}
              loading={busy === 'issue'}
              loadingText="Enviando..."
              data-testid="return-issue-send"
            >
              Reportar el problema
            </Button>
            <Button variant="outline" size="md" className={cn(TINTED_BUTTON, 'min-h-11 w-full sm:w-auto')} onClick={() => setReporting(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {receipt.step === 'RECEIVED' && (
        <Alert variant="success" data-testid="return-received-done">
          Has confirmado la recepción{receipt.receivedAt ? ` el ${day(receipt.receivedAt)}` : ''}. El equipo de Origen está resolviendo el reembolso.
        </Alert>
      )}
      {receipt.step === 'ISSUE' && (
        <Alert variant="warning" data-testid="return-issue-done">
          Has reportado un problema{receipt.issue ? `: «${receipt.issue}»` : ''}. El equipo de Origen lo revisará contigo antes de decidir el reembolso.
        </Alert>
      )}

      {error && <Alert variant="error">{error}</Alert>}
      {closed ? null : receipt.confirmDeadlineAt && receipt.step === 'AWAITING_RECEIPT' ? (
        <p className="text-xs text-text-subtle">Confírmalo antes del {day(receipt.confirmDeadlineAt)}; pasada esa fecha lo revisará el equipo de Origen.</p>
      ) : null}
    </div>
  );
}
