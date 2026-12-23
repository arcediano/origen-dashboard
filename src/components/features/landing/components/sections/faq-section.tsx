// components/register/FaqSection.tsx
/**
 * Preguntas frecuentes de la landing de captación (2026-11-29): resuelve dudas de arranque con datos ya publicados
 * en esta misma página. No trata importes ni condiciones económicas: eso se explica cuando el productor se suscribe.
 */
'use client';

import { ChevronDown } from 'lucide-react';

export const LANDING_FAQS = [
  { q: '¿Cuánto tarda en aprobarse mi cuenta?', a: 'Una persona de nuestro equipo revisa cada solicitud y te responde en 24-48 horas.' },
  {
    q: '¿Qué necesito para empezar a vender?',
    a: 'Registrarte es el primer paso. La venta se activa cuando completas tu verificación como vendedor: el certificado de situación censal de la AEAT, tu cuenta de cobro verificada en Stripe, una declaración responsable y, según lo que produzcas, el registro sanitario que te corresponda (por ejemplo, agricultores y apicultores no siempre lo necesitan). Mientras tanto puedes preparar tu perfil y tus productos; no se publican ni reciben pedidos hasta que la verificación esté completa.',
  },
  { q: '¿Tengo que pagar para registrarme?', a: 'No. El alta es gratuita y no tiene permanencia.' },
  { q: '¿Y si no sé hacer fichas ni fotos?', a: 'El asistente con IA te prepara la ficha a partir de una foto y mejora tus imágenes. Tú revisas y publicas.' },
  { q: '¿Cómo cobro mis ventas?', a: 'El cliente paga con tarjeta a través de Stripe, un sistema de pago seguro, y el importe llega a tu cuenta.' },
  { q: '¿Cómo se envían los pedidos?', a: 'Puedes usar el sistema de envíos integrado, con seguimiento, o encargarte tú del reparto si lo prefieres.' },
  { q: '¿Con quién hablo si tengo dudas?', a: 'Con personas reales: llámanos al 658 603 506 de lunes a viernes, de 9:00 a 18:00.' },
];

export function FaqSection() {
  return (
    <section className="py-10 md:py-16" aria-labelledby="faq-heading">
      <div className="container mx-auto px-4 md:px-6">
        <div className="mx-auto mb-7 max-w-3xl text-center md:mb-12">
          <h2 id="faq-heading" className="text-2xl font-bold text-origen-bosque sm:text-3xl md:text-4xl">
            Lo que suelen preguntarnos
          </h2>
        </div>
        <div className="mx-auto max-w-3xl space-y-3">
          {LANDING_FAQS.map(({ q, a }) => (
            <details key={q} className="group rounded-2xl border border-border bg-surface-alt shadow-sm open:border-origen-hoja/50 open:shadow-md">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-sm font-semibold text-origen-bosque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera md:text-base [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown className="h-5 w-5 shrink-0 text-origen-hoja transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="px-5 pb-4 text-sm leading-relaxed text-muted-foreground md:text-base">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
