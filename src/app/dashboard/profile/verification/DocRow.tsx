import type { ComponentType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Lista compacta de documentación: un grupo = una card con filas separadas por una línea (en vez de una card por
 * documento). Cada fila cabe en una sola línea en escritorio (icono, nombre, estado, acciones) y se apila en móvil;
 * el formulario de subida solo se despliega bajo la fila que se está editando.
 */
export function DocList({ children, label, className }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <div
      role="list"
      aria-label={label}
      className={cn('divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface-alt shadow-subtle', className)}
    >
      {children}
    </div>
  );
}

interface DocRowProps {
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  title: string;
  /** Una línea de contexto (emisor, para qué sirve). Se recorta en móvil para no alargar la fila. */
  subtitle?: ReactNode;
  /** Estado (badge). */
  status?: ReactNode;
  /** Dato secundario junto al estado: caducidad, fecha de verificación… */
  meta?: ReactNode;
  /** Botones de la fila (Ver, Reemplazar, Subir). */
  actions?: ReactNode;
  /** Avisos cortos que se ven siempre (rechazado, caducado, en revisión). */
  notes?: ReactNode;
  /** Despliega `children` (formulario de subida / edición) bajo la fila. */
  expanded?: boolean;
  children?: ReactNode;
  testId?: string;
}

export function DocRow({ icon: Icon, title, subtitle, status, meta, actions, notes, expanded = false, children, testId }: DocRowProps) {
  return (
    <div role="listitem" data-testid={testId} className="px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-origen-pastel text-hoja-tinta">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-origen-bosque sm:text-base">{title}</h3>
            {subtitle && <p className="line-clamp-2 text-xs text-text-subtle sm:text-sm">{subtitle}</p>}
          </div>
        </div>
        {(status || meta) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {status && <div role="status">{status}</div>}
            {meta && <div className="text-xs text-text-subtle">{meta}</div>}
          </div>
        )}
        {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto [&_button]:!w-auto [&_a]:!w-auto">{actions}</div>}
      </div>
      {notes && <div className="mt-2 space-y-1.5 sm:pl-[3.25rem]">{notes}</div>}
      {expanded && children && <div className="mt-3 border-t border-border-subtle pt-3 sm:pl-[3.25rem]">{children}</div>}
    </div>
  );
}
