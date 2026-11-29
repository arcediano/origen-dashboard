/**
 * @component AiProgressSteps
 * @description Espera larga del asistente (30-120 s) como una lista de etapas en vez de un spinner mudo: las ya
 * hechas llevan un tic, la actual un indicador y las siguientes quedan atenuadas. Las etapas avanzan por tiempo
 * (el servidor responde de una vez, no informa del avance), así que son orientativas y la última no se marca como
 * terminada hasta que llega la respuesta. Se anuncia a lectores de pantalla (`aria-live`) solo la etapa actual.
 */

'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Índice de la etapa actual: avanza cada `intervalMs` mientras `active` y se queda en la última. */
export function useStageProgress(count: number, intervalMs: number, active: boolean): number {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!active) {
      setIndex(0);
      return;
    }
    const id = setInterval(() => setIndex((i) => Math.min(i + 1, count - 1)), intervalMs);
    return () => clearInterval(id);
  }, [active, count, intervalMs]);

  return index;
}

export function AiProgressSteps({
  stages,
  current,
  className,
}: {
  stages: string[];
  current: number;
  className?: string;
}) {
  const safe = Math.min(Math.max(current, 0), stages.length - 1);
  return (
    <div className={cn('w-full', className)}>
      <p role="status" aria-live="polite" className="sr-only">
        {stages[safe]}
      </p>
      <ol className="space-y-2.5 text-left" aria-hidden="true" data-testid="ai-progress-steps">
        {stages.map((label, i) => {
          const done = i < safe;
          const active = i === safe;
          return (
            <li
              key={label}
              data-state={done ? 'done' : active ? 'active' : 'pending'}
              className={cn(
                'flex items-center gap-3 text-sm transition-opacity',
                done && 'text-text-subtle',
                active && 'font-semibold text-origen-bosque',
                !done && !active && 'text-text-subtle opacity-50',
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                  done && 'border-origen-pradera/40 bg-origen-pradera/15 text-hoja-tinta',
                  active && 'border-origen-bosque text-origen-bosque',
                  !done && !active && 'border-border-subtle',
                )}
              >
                {done ? (
                  <Check className="h-3.5 w-3.5" />
                ) : active ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <span className="text-xs">{i + 1}</span>
                )}
              </span>
              <span>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
