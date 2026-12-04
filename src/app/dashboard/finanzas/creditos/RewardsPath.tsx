'use client';

/**
 * Camino de premios: primera venta y cada hito por ventas. En escritorio va en horizontal y en móvil en vertical.
 * Estados: conseguido (✓ verde), siguiente (naranja, resaltado) y por llegar (gris). No se usa solo el color: cada estado
 * tiene su icono y un texto accesible.
 */
import { Check, Lock, Flag } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buildPath, formatEuros, type PathNode } from '@/lib/ai-assist/rewards-view';
import type { RewardsProgress } from '@/lib/ai-assist/ai-credits';

const STATE_TEXT: Record<PathNode['state'], string> = { reached: 'conseguido', next: 'el siguiente', locked: 'por conseguir' };

function Badge({ state }: { state: PathNode['state'] }) {
  const base = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full';
  if (state === 'reached') return (
    <span className={cn(base, 'bg-origen-hoja text-white')}><Check className="h-5 w-5" aria-hidden="true" /></span>
  );
  if (state === 'next') return (
    <span className={cn(base, 'h-11 w-11 bg-origen-mandarina text-white ring-4 ring-feedback-warning-subtle')}><Flag className="h-5 w-5" aria-hidden="true" /></span>
  );
  return <span className={cn(base, 'border-2 border-border-strong/40 bg-surface-alt text-text-subtle')}><Lock className="h-4 w-4" aria-hidden="true" /></span>;
}

/**
 * `side`: en pantallas anchas (lg) el camino va en vertical a la derecha del dónut, para no dejar huecos en blanco; en
 * el resto sigue el patrón normal (vertical en móvil, horizontal desde sm).
 */
export function RewardsPath({ progress, side = false }: { progress: RewardsProgress; side?: boolean }) {
  const nodes = buildPath(progress);
  if (nodes.length === 0) return null;
  const rec = progress.recurring;
  return (
    <div data-testid="rewards-path">
      <ol className={cn('flex flex-col gap-1 sm:flex-row sm:gap-0', side && 'lg:flex-col lg:gap-1')}>
        {nodes.map((n, i) => (
          <li
            key={n.key}
            aria-label={`${n.label}: ${n.credits} créditos, ${STATE_TEXT[n.state]}`}
            className={cn(
              'relative flex items-center gap-3 rounded-xl px-2 py-2 sm:flex-1 sm:flex-col sm:gap-1.5 sm:px-1 sm:text-center',
              side && 'lg:flex-none lg:flex-row lg:gap-3 lg:px-2 lg:text-left',
              n.state === 'next' && (side ? 'bg-feedback-warning-subtle sm:bg-transparent lg:bg-feedback-warning-subtle' : 'bg-feedback-warning-subtle sm:bg-transparent'),
              // Línea que une cada nodo con el siguiente (vertical en móvil, horizontal en escritorio).
              i < nodes.length - 1 &&
                'before:absolute before:left-[1.1rem] before:top-[2.6rem] before:h-[calc(100%-1.4rem)] before:w-0.5 before:bg-border sm:before:left-1/2 sm:before:top-[1.1rem] sm:before:h-0.5 sm:before:w-full sm:before:bg-border',
              i < nodes.length - 1 && side &&
                'lg:before:left-[1.1rem] lg:before:top-[2.6rem] lg:before:h-[calc(100%-1.4rem)] lg:before:w-0.5',
            )}
          >
            <span className="relative z-10 sm:order-1"><Badge state={n.state} /></span>
            <span className={cn('text-sm font-bold sm:order-2', n.state === 'locked' ? 'text-text-subtle' : 'text-origen-bosque')}>{n.label}</span>
            <span className={cn('ml-auto text-sm font-extrabold sm:order-3 sm:ml-0', side && 'lg:ml-auto', n.state === 'locked' ? 'text-text-subtle' : n.state === 'next' ? 'text-origen-bosque' : 'text-hoja-tinta')}>
              +{n.credits}
            </span>
          </li>
        ))}
      </ol>
      {rec && (
        <p className="mt-3 text-xs text-text-subtle">
          Después: +{rec.credits} créditos por cada {formatEuros(rec.everyCents)} más de ventas.
        </p>
      )}
    </div>
  );
}
