'use client';

/**
 * Condiciones de los créditos, en lenguaje claro. Se muestra al comprar créditos y al reservar publicidad con ellos, para que el
 * productor sepa qué compra, qué factura recibe y cuándo se le devuelven. Debe reflejar siempre el comportamiento real del sistema
 * (precio con IVA incluido, factura en la compra, créditos comprados no reembolsables, devolución de créditos —nunca de dinero— al rechazar o cancelar una reserva).
 */
import { ADS_ENABLED } from '@/lib/ads-enabled';
import { Info } from 'lucide-react';
import { useId } from 'react';

export type CreditsLegalVariant = 'purchase' | 'reservation';

const POINTS: Record<CreditsLegalVariant, { title: string; items: string[] }> = {
  purchase: {
    title: 'Qué estás comprando',
    items: [
      ADS_ENABLED
        ? 'Créditos para usar los servicios de Origen: el asistente de IA (productos, fotos y perfil) y la publicidad dentro de Origen.'
        : 'Créditos para usar el asistente de IA de Origen (productos, fotos y perfil).',
      'El precio de cada pack ya incluye el IVA (21 %). Te mostramos el desglose antes de pagar.',
      'Tu factura es la de esta compra de créditos. La encontrarás en Finanzas → Facturación → Comisiones y servicios. Usar los créditos después no genera otra factura.',
      'Los créditos no caducan y no son dinero. Una vez comprados no se reembolsan, ni se canjean por euros ni se transfieren a otra cuenta.',
      'Solo se descuentan cuando el servicio te entrega el resultado: si la IA falla y no te da nada, no pierdes créditos.',
      'Si te das de baja de Origen, pierdes el saldo que te quede, sin reembolso.',
    ],
  },
  reservation: {
    title: 'Cómo funciona el pago con créditos',
    items: [
      'Los créditos de esta reserva se descuentan de tu saldo en el momento de reservar. No se cobra nada a tu tarjeta.',
      'Antes de publicar, Origen revisa tu banner. Si lo rechazamos, o lo cancelas mientras sigue pendiente de revisión, te devolvemos los mismos créditos a tu saldo.',
      'Una vez aprobada, la reserva ya no se puede cancelar y no se devuelven créditos.',
      'Lo que se devuelve son créditos, no dinero. Los créditos siguen sin caducar.',
      'Tu anuncio se muestra con la etiqueta «Publicidad». No se emite una factura por cada reserva: tu factura es la de la compra de los créditos.',
    ],
  },
};

const SUMMARY: Record<CreditsLegalVariant, string> = {
  purchase: 'IVA incluido · No caducan · No se reembolsan',
  reservation: 'Se devuelven créditos, no dinero · Sin factura por reserva',
};

interface CreditsLegalNoteProps {
  variant: CreditsLegalVariant;
  /** En espacios reducidos (modales): una línea resumen y las condiciones completas plegadas. */
  collapsible?: boolean;
}

export function CreditsLegalNote({ variant, collapsible = false }: CreditsLegalNoteProps) {
  const titleId = useId();
  const { title, items } = POINTS[variant];
  const list = (
    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-text-subtle marker:text-hoja-tinta">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );

  if (collapsible) {
    return (
      <details
        className="group rounded-xl border border-border-subtle bg-surface-alt text-sm text-origen-oscuro"
        data-testid={`credits-legal-${variant}`}
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera [&::-webkit-details-marker]:hidden">
          <Info className="h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-origen-bosque">{title}</span>
            <span className="block text-xs text-text-subtle">{SUMMARY[variant]}</span>
          </span>
          <span className="shrink-0 text-xs font-semibold text-hoja-tinta underline underline-offset-2 group-open:hidden">Ver condiciones</span>
          <span className="hidden shrink-0 text-xs font-semibold text-hoja-tinta underline underline-offset-2 group-open:inline">Ocultar</span>
        </summary>
        <div className="px-3 pb-3">{list}</div>
      </details>
    );
  }

  return (
    <section
      className="rounded-xl border border-border-subtle bg-surface-alt p-3 text-sm text-origen-oscuro"
      aria-labelledby={titleId}
      data-testid={`credits-legal-${variant}`}
    >
      <h3 id={titleId} className="flex items-center gap-2 font-medium text-origen-bosque">
        <Info className="h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
        {title}
      </h3>
      {list}
    </section>
  );
}
