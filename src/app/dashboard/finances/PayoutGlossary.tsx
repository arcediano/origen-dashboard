'use client';

/**
 * @component PayoutGlossary
 * @description Glosario plegado de los términos de dinero que ve el productor en Cobros y pagos
 * (revisión de salida a clientes, 2026-12-02): retenido, programado, cobrado y deuda. Mismo patrón
 * que PayoutRulesCard (AccordionCard, plegado por defecto: es consulta puntual).
 */

import { BookOpen } from 'lucide-react';
import { AccordionCard } from '@arcediano/ux-library';

const TERMS: Array<{ term: string; meaning: string }> = [
  {
    term: 'Programado',
    meaning: 'El pedido está entregado y Origen te pagará en la fecha indicada. No tienes que hacer nada.',
  },
  {
    term: 'Retenido / Congelado',
    meaning:
      'Hay una disputa, un contracargo o una devolución abierta. El pago espera hasta que se resuelva; te avisamos cuando se libere.',
  },
  {
    term: 'Cobrado',
    meaning:
      'Origen ya ha enviado el importe a tu cuenta de Stripe. Desde ahí, Stripe lo ingresa en tu banco según su calendario.',
  },
  {
    term: 'Deuda',
    meaning:
      'Importe que Origen te reclama (por ejemplo, una devolución ya pagada). Se cobra automáticamente de tu saldo de Stripe; verás de dónde se descontó.',
  },
  {
    term: 'Comisión + IVA',
    meaning:
      'Lo que Origen retiene de los productos de cada venta. El envío no lleva comisión. «Vas a recibir» ya es el importe final.',
  },
];

export function PayoutGlossary({ defaultExpanded = false }: { defaultExpanded?: boolean }) {
  return (
    <AccordionCard
      icon={<BookOpen className="h-5 w-5 text-white" aria-hidden="true" />}
      title="¿Qué significa cada término?"
      description="Programado, retenido, cobrado, deuda y comisión, en pocas palabras."
      defaultExpanded={defaultExpanded}
      data-testid="payout-glossary"
    >
      <dl className="grid gap-3 sm:grid-cols-2">
        {TERMS.map((t) => (
          <div key={t.term} className="rounded-2xl border border-border-subtle bg-surface-alt p-3.5">
            <dt className="text-sm font-semibold text-origen-bosque">{t.term}</dt>
            <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">{t.meaning}</dd>
          </div>
        ))}
      </dl>
    </AccordionCard>
  );
}
