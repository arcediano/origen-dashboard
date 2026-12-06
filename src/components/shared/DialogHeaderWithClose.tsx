'use client';

/**
 * Cabecera de diálogo con su botón de cerrar VISIBLE. El botón que trae `DialogContent` queda tapado por la cabecera fija
 * (`DialogHeader` es `sticky` y opaca), así que en estos diálogos no había dónde cerrar salvo botones sueltos dentro del
 * cuerpo. Se usa junto a `showCloseButton={false}` para no dejar un segundo botón «Cerrar» oculto pero enfocable.
 */
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { DialogHeader } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';

interface Props {
  onClose: () => void;
  /** Mientras algo no se puede interrumpir (cargando, guardando). */
  disabled?: boolean;
  className?: string;
  /** Título y descripción del diálogo. */
  children: ReactNode;
}

export function DialogHeaderWithClose({ onClose, disabled, className, children }: Props) {
  return (
    <DialogHeader className={cn('flex items-start justify-between gap-2 !pr-3', className)}>
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onClose}
        disabled={disabled}
        className="-mt-1 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-text-subtle transition-colors hover:bg-surface hover:text-origen-bosque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:cursor-not-allowed disabled:opacity-40"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </DialogHeader>
  );
}
