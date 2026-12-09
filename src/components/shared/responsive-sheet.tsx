/**
 * @file responsive-sheet.tsx
 * @description Panel de acción que se adapta al dispositivo: en móvil sube como hoja inferior (gesto natural con el pulgar) y en
 * escritorio se muestra como modal centrado y amplio, para que se vea todo el contenido sin quedar pegado al borde inferior.
 */

'use client';

import type { ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  useIsMobile,
} from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import { DialogHeaderWithClose } from './DialogHeaderWithClose';

interface ResponsiveSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Color/estilo del título (p. ej. `text-feedback-danger`). */
  titleClassName?: string;
  children: ReactNode;
}

export function ResponsiveSheet({ open, onOpenChange, title, titleClassName, children }: ResponsiveSheetProps) {
  const isMobile = useIsMobile(1024);

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-[28px] px-5 pb-8">
          <SheetHeader className="mb-5">
            <SheetTitle className={cn('text-left text-origen-bosque', titleClassName)}>{title}</SheetTitle>
          </SheetHeader>
          {children}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] max-w-2xl overflow-y-auto" data-testid="responsive-sheet-dialog">
        <DialogHeaderWithClose>
          <DialogTitle className={cn('text-origen-bosque', titleClassName)}>{title}</DialogTitle>
        </DialogHeaderWithClose>
        <div className="px-5 pb-5 sm:px-6 sm:pb-6">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
