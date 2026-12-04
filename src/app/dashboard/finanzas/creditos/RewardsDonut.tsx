'use client';

/**
 * Dónut con el porcentaje completado hacia el próximo premio de Origen Rewards. El importe que falta y el premio van al
 * lado en texto grande; el SVG lleva nombre accesible con el mismo dato.
 */
import { Gift } from 'lucide-react';
import { formatEuros, percentToNext } from '@/lib/ai-assist/rewards-view';
import type { RewardsProgress } from '@/lib/ai-assist/ai-credits';

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** `centered`: desde lg el texto va bajo el dónut y centrado (columna estrecha junto al camino de premios). */
export function RewardsDonut({ progress, centered = false }: { progress: RewardsProgress; centered?: boolean }) {
  const pct = percentToNext(progress);
  const { next, netSalesCents } = progress;
  return (
    <div className={`flex flex-wrap items-center gap-5 ${centered ? 'lg:flex-col lg:justify-center lg:text-center' : ''}`} data-testid="rewards-donut">
      <div className="relative h-32 w-32 shrink-0 sm:h-36 sm:w-36">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label={`${pct} % del camino hacia el próximo premio`}>
          <circle cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="12" className="stroke-origen-pastel" />
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            strokeWidth="12"
            strokeLinecap="round"
            className="stroke-origen-hoja transition-[stroke-dasharray] duration-700"
            strokeDasharray={`${(pct / 100) * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold leading-none text-origen-bosque">{pct} %</span>
          <span className="mt-1 text-[11px] text-text-subtle">del siguiente</span>
        </div>
      </div>
      <div className={`min-w-0 flex-1 basis-40 ${centered ? 'lg:flex-none lg:basis-auto' : ''}`}>
        <p className="text-sm text-text-subtle">
          Llevas <strong className="text-origen-bosque">{formatEuros(netSalesCents)}</strong> en ventas
        </p>
        <p className="mt-1 text-3xl font-extrabold leading-tight text-origen-bosque">{formatEuros(next.remainingCents)} más</p>
        <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-feedback-warning-subtle px-3.5 py-1.5 text-sm font-bold text-origen-bosque">
          <Gift className="h-4 w-4" aria-hidden="true" />+{next.credits} {next.credits === 1 ? 'crédito' : 'créditos'}
        </p>
      </div>
    </div>
  );
}
