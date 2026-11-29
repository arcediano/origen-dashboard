// components/register/AiAssistantSection.tsx
/**
 * Escaparate del asistente de IA de Origen en la landing de captación (2026-11-29): es el diferencial del portal y
 * quita la barrera de «no sé hacer fichas ni fotos». Sin precios ni cupos: el detalle se ve ya dentro del panel.
 */
'use client';

import { ArrowRight, Camera, ScanText, Sparkles, SquarePen } from 'lucide-react';
import { Button } from '@arcediano/ux-library';
import { scrollToRegistration } from '../../scroll-to-registration';

const STEPS = [
  { icon: Camera, title: 'Haz una foto', text: 'De tu producto, tal como lo tienes en el obrador o en la huerta.' },
  { icon: Sparkles, title: 'El asistente prepara la ficha', text: 'Nombre, descripción, categoría y etiquetas, escritos para vender.' },
  { icon: SquarePen, title: 'Tú revisas y publicas', text: 'Cambias lo que quieras: la última palabra siempre es tuya.' },
];

export function AiAssistantSection() {
  return (
    <section className="py-10 md:py-16 lg:py-20 bg-origen-bosque text-white" aria-labelledby="ai-assistant-heading">
      <div className="container mx-auto px-4 md:px-6">
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-2 lg:gap-14">
          <div>
            <div className="mb-3 md:mb-5 inline-flex items-center gap-2 rounded-full border border-white/30 bg-surface-alt/15 px-4 py-2">
              <ScanText className="h-4 w-4 text-origen-pradera" aria-hidden="true" />
              <span className="text-sm font-semibold">Asistente con IA</span>
            </div>
            <h2 id="ai-assistant-heading" className="mb-3 md:mb-5 text-2xl font-bold leading-tight sm:text-3xl md:text-5xl">
              Publica tus productos
              <span className="block text-origen-pradera">en minutos, no en horas</span>
            </h2>
            <p className="mb-6 max-w-xl text-sm leading-relaxed text-white/85 md:text-lg">
              No hace falta saber de fotografía ni de redacción. El asistente te ayuda a crear las fichas,
              mejora tus fotos y te propone cómo contar tu historia a quien te compra.
            </p>
            <Button
              size="lg"
              variant="secondary"
              className="w-full sm:w-auto"
              rightIcon={<ArrowRight className="h-5 w-5 shrink-0" />}
              onClick={scrollToRegistration}
            >
              Quiero probarlo
            </Button>
          </div>

          <ol className="space-y-3 md:space-y-4" aria-label="Cómo funciona el asistente">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex items-start gap-4 rounded-2xl border border-white/15 bg-surface-alt/10 p-4 md:p-5">
                <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface-alt text-origen-bosque">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                  <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-origen-pradera text-xs font-bold text-origen-bosque">{i + 1}</span>
                </span>
                <div>
                  <h3 className="text-base font-bold md:text-lg">{title}</h3>
                  <p className="text-sm text-white/80 md:text-base">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
