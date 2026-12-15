'use client';

/** «Cómo funciona» en tres pasos con icono: vendes → esperas el plazo → ganas créditos. Poco texto, flechas entre pasos. */
import { ADS_ENABLED } from '@/lib/ads-enabled';
import { ArrowDown, ArrowRight, Clock, Coins, ShoppingBag, Sparkles, Megaphone } from 'lucide-react';

export function HowItWorks({ settleDays }: { settleDays: number }) {
  const steps = [
    { icon: ShoppingBag, title: 'Vendes', hint: 'Solo cuenta lo cobrado' },
    { icon: Clock, title: `${settleDays} días`, hint: 'Sin devolución' },
    { icon: Coins, title: 'Ganas créditos', hint: 'Se suman solos' },
  ];
  return (
    <section aria-labelledby="how-title" data-testid="credits-how">
      <h2 id="how-title" className="text-base font-bold text-origen-bosque">Cómo funciona</h2>
      <ol className="mt-4 flex flex-col items-stretch gap-1 sm:flex-row sm:items-center sm:gap-2">
        {steps.map(({ icon: Icon, title, hint }, i) => (
          <li key={title} className="contents">
            <div className={`flex flex-1 items-center gap-3 rounded-2xl px-4 py-3.5 sm:flex-col sm:gap-1 sm:py-4 sm:text-center ${i === 2 ? 'bg-feedback-warning-subtle' : 'bg-surface'}`}>
              <Icon className="h-9 w-9 shrink-0 text-origen-bosque sm:h-10 sm:w-10" strokeWidth={1.6} aria-hidden="true" />
              <div>
                <p className="font-bold text-origen-oscuro">{title}</p>
                <p className="text-xs text-text-subtle">{hint}</p>
              </div>
            </div>
            {i < steps.length - 1 && (
              <>
                <ArrowDown className="mx-auto h-5 w-5 text-origen-hoja sm:hidden" aria-hidden="true" />
                <ArrowRight className="hidden h-5 w-5 shrink-0 text-origen-hoja sm:block" aria-hidden="true" />
              </>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-origen-oscuro">
        <strong className="text-origen-bosque">Úsalos en:</strong>
        <span className="inline-flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />Asistente de IA</span>
        {ADS_ENABLED && <span className="inline-flex items-center gap-1.5"><Megaphone className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />Publicidad</span>}
      </p>
    </section>
  );
}
