'use client';

/**
 * Cabecera de diálogo con su botón de cerrar VISIBLE. El botón que trae `DialogContent` queda tapado por la cabecera fija
 * (`DialogHeader` es `sticky` y opaca), así que en los diálogos con cabecera no había dónde cerrar salvo botones sueltos
 * dentro del cuerpo. Se usa SIEMPRE en lugar de `DialogHeader`, junto a `showCloseButton={false}` en su `DialogContent`
 * para no dejar un segundo botón «Cerrar» oculto pero enfocable.
 *
 * Sin `onClose` cierra con el propio contexto del diálogo (equivale al botón de la librería y pasa por el `onOpenChange` del
 * diálogo, así que cualquier confirmación previa sigue funcionando). Con `onClose`, lo llama en su lugar.
 */
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { DialogClose, DialogHeader } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';

interface Props {
  /** Sustituye el cierre por defecto (p. ej. para pedir confirmación antes). */
  onClose?: () => void;
  /** Mientras algo no se puede interrumpir (cargando, guardando). */
  disabled?: boolean;
  className?: string;
  /** Título y descripción del diálogo. */
  children: ReactNode;
}

const CLOSE_CLASS =
  '-mt-1 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-text-subtle transition-colors hover:bg-surface hover:text-origen-bosque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:cursor-not-allowed disabled:opacity-40';

export function DialogHeaderWithClose({ onClose, disabled, className, children }: Props) {
  return (
    <DialogHeader className={cn('flex items-start justify-between gap-2 !pr-3', className)}>
      <div className="min-w-0 flex-1">{children}</div>
      {onClose ? (
        <button type="button" aria-label="Cerrar" onClick={onClose} disabled={disabled} className={CLOSE_CLASS}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : (
        <DialogClose aria-label="Cerrar" disabled={disabled} className={CLOSE_CLASS}>
          <X className="h-5 w-5" aria-hidden="true" />
        </DialogClose>
      )}
    </DialogHeader>
  );
}
