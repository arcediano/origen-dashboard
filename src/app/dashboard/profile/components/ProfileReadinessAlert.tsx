'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight, Clock } from 'lucide-react';
import { getBlockerAction, mapBlockerToText, splitStatusBlocker, type BlockerAction } from '@/lib/readiness-blockers';
import { cn } from '@/lib/utils';

interface Props {
  blockers: string[];
  paymentStatus?: string;
  /** Si el motivo se arregla en una pestaña de esta misma pantalla, se cambia de pestaña en vez de navegar. */
  onSelectTab?: (tab: NonNullable<BlockerAction['tab']>) => void;
  className?: string;
}

const ACTION_CLASS =
  'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-origen-pradera/60 bg-origen-pastel/60 px-3 text-sm font-semibold text-origen-bosque transition-colors hover:bg-origen-pastel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera sm:min-h-9';

/**
 * «Tu perfil no está listo para ser público»: cada motivo lleva su acción directa al sitio donde se resuelve
 * (pestaña de Mi negocio, envíos, pagos, documentación). La revisión manual del equipo se muestra aparte porque no
 * depende del productor.
 */
export function ProfileReadinessAlert({ blockers, paymentStatus, onSelectTab, className }: Props) {
  const { statusBlocker, fieldBlockers } = splitStatusBlocker(blockers);
  if (fieldBlockers.length === 0 && !statusBlocker) return null;

  return (
    <section
      role="status"
      aria-labelledby="profile-readiness-title"
      data-testid="profile-readiness-alert"
      className={cn('rounded-2xl border border-feedback-warning/40 border-l-4 border-l-feedback-warning bg-surface-alt p-4 shadow-subtle sm:p-5', className)}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-feedback-warning-text" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 id="profile-readiness-title" className="font-semibold text-origen-bosque">
            Tu perfil aún no es público
            {fieldBlockers.length > 0 && (
              <span className="ml-2 text-sm font-normal text-text-subtle">
                {fieldBlockers.length === 1 ? 'Te falta 1 cosa' : `Te faltan ${fieldBlockers.length} cosas`}
              </span>
            )}
          </h2>

          {fieldBlockers.length > 0 && (
            <ul className="mt-2 divide-y divide-border-subtle">
              {fieldBlockers.map((blocker) => {
                const action = getBlockerAction(blocker);
                return (
                  <li key={blocker} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-2">
                    <span className="min-w-0 flex-1 basis-60 text-sm text-origen-bosque">{mapBlockerToText(blocker, paymentStatus)}</span>
                    {action &&
                      (action.tab && onSelectTab ? (
                        <button type="button" className={ACTION_CLASS} onClick={() => onSelectTab(action.tab!)}>
                          {action.label}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : (
                        <Link href={action.href} className={ACTION_CLASS}>
                          {action.label}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      ))}
                  </li>
                );
              })}
            </ul>
          )}

          {statusBlocker && (
            <p className="mt-2 flex items-start gap-2 text-sm text-text-subtle">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {mapBlockerToText(statusBlocker)}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
