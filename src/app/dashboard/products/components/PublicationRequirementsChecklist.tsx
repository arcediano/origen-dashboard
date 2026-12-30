/**
 * @file PublicationRequirementsChecklist.tsx
 * @description Checklist "Requisitos para publicar" -- refleja el estado
 * autoritativo del backend (GET /products/:id/publication-status), petición
 * del humano 2026-10-26 (ver claude-agile/proyectos/diseno-requisitos-publicacion-producto-2026-10-26.md).
 * Reutilizable entre el wizard de creación y el de edición. Si el producto
 * todavía no está persistido (sin id), no hay nada que consultar en servidor
 * -- se usa el checklist local (`clientMissing`, derivado de `getStepErrors`)
 * como aproximación hasta el primer guardado.
 */

'use client';

import Link from 'next/link';
import { Circle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FormStepId } from '@/types/product';
import { FORM_STEPS } from '@/types/product';
import type { PublicationStatus } from '@/lib/api/products';

export interface PublicationRequirementsChecklistProps {
  publicationStatus: PublicationStatus | null;
  /** Mensajes de respaldo (cliente) mientras no hay `publicationStatus` del servidor -- p.ej. producto aún sin guardar. */
  clientMissing: string[];
  onJumpToStep?: (step: FormStepId) => void;
  className?: string;
  /** Cada requisito lleva un enlace explícito «Ir a <paso>» (aviso de error al publicar). */
  explicitLinks?: boolean;
  /** Sustituye el título («Requisitos para publicar (N pendientes)»). */
  title?: string;
}

export function PublicationRequirementsChecklist({
  publicationStatus,
  clientMissing,
  onJumpToStep,
  className,
  explicitLinks = false,
  title,
}: PublicationRequirementsChecklistProps) {
  const items = publicationStatus
    ? publicationStatus.missing.map((req) => ({
        message: req.message,
        stepId: req.stepId as FormStepId,
      }))
    : clientMissing.map((message) => ({ message, stepId: undefined }));

  const restriction = publicationStatus?.restriction ?? null;
  const total = items.length + (restriction ? 1 : 0);
  if (total === 0) return null;

  return (
    <div className={cn('rounded-2xl border border-origen-pradera/20 bg-origen-crema/30 p-4', className)}>
      <p className="text-xs font-semibold text-origen-bosque mb-2">
        {title ?? `Requisitos para publicar (${total} pendiente${total === 1 ? '' : 's'})`}
      </p>
      <ul className="space-y-1.5">
        {items.map((item, i) => {
          const stepLabel = item.stepId ? FORM_STEPS.find((s) => s.id === item.stepId)?.label : undefined;
          const clickable = !!(item.stepId && onJumpToStep);
          return (
            <li key={i}>
              <button
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onJumpToStep!(item.stepId!)}
                className={cn(
                  'flex items-start gap-2 text-xs text-left w-full',
                  clickable ? 'hover:underline cursor-pointer' : 'cursor-default',
                )}
              >
                <Circle className="w-3 h-3 mt-0.5 shrink-0 text-feedback-warning" aria-hidden="true" />
                <span className="text-origen-oscuro">
                  {item.message}
                  {stepLabel && !(explicitLinks && clickable) && <span className="text-text-subtle"> · {stepLabel}</span>}
                  {explicitLinks && clickable && stepLabel && (
                    <span className="block mt-0.5 font-semibold text-origen-bosque underline underline-offset-2">
                      Ir a {stepLabel} →
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
        {restriction && (
          <li>
            <Link
              href="/dashboard/profile/verification"
              className="flex items-start gap-2 text-xs text-left w-full min-h-11 py-1.5 hover:underline"
            >
              <Circle className="w-3 h-3 mt-0.5 shrink-0 text-feedback-warning" aria-hidden="true" />
              <span className="text-origen-oscuro">
                {restriction}
                <span className="block mt-0.5 font-semibold text-origen-bosque underline underline-offset-2">
                  Ir a Verificación →
                </span>
              </span>
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}
