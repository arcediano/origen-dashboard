'use client';

/**
 * @component PayoutCard
 * @description Tarjeta de cobro para la lista móvil (< lg), con la misma anatomía que `OrderCard` de Pedidos: icono en
 * recuadro pastel, título + estado arriba, línea secundaria y meta debajo, importe destacado a la derecha. En escritorio
 * estas mismas filas van en `Table` (patrón «tabla en desktop → tarjetas en móvil», guía de diseño §9).
 */

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export function PayoutCardSkeleton() {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-border bg-surface-alt px-4 py-4 shadow-origen animate-pulse sm:rounded-2xl">
      <div className="h-11 w-11 shrink-0 rounded-2xl bg-origen-pastel/60" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="h-3.5 w-28 rounded-lg bg-origen-pastel" />
          <div className="h-4 w-20 rounded-full bg-origen-pastel/60" />
        </div>
        <div className="h-3.5 w-2/5 rounded-lg bg-origen-pastel" />
        <div className="h-2.5 w-24 rounded-lg bg-origen-pastel/60" />
      </div>
      <div className="h-4 w-16 shrink-0 rounded-lg bg-origen-pastel" />
    </div>
  );
}

interface PayoutCardProps {
  icon: ReactNode;
  /** Número de pedido (ORG-…), como en `OrderCard`: sin prefijo para que quepa junto al estado. */
  title: string;
  /** Nombre accesible completo; por defecto, el título. */
  ariaLabel?: string;
  /** Estado (Badge). Por defecto bajo el importe; `badgeBelowText` lo pone bajo el texto (etiquetas largas). */
  badge?: ReactNode;
  badgeBelowText?: boolean;
  /** Línea principal bajo el título (fecha de pago, motivo de retención…). */
  subtitle?: ReactNode;
  /** Línea pequeña de meta (plazo de disputa…). */
  meta?: ReactNode;
  amount: string;
  onPress?: () => void;
  className?: string;
}

export function PayoutCard({ icon, title, ariaLabel, badge, badgeBelowText, subtitle, meta, amount, onPress, className }: PayoutCardProps) {
  return (
    <div
      className={cn(
        'relative rounded-xl border border-border shadow-origen transition-all duration-300 sm:rounded-2xl',
        'hover:border-origen-pradera hover:shadow-origen-lg',
        className,
      )}
    >
      <motion.button
        type="button"
        whileTap={{ scale: 0.985, backgroundColor: 'hsl(var(--crema) / 0.4)' }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        onClick={onPress}
        aria-label={ariaLabel ?? title}
        className="flex w-full items-center gap-3.5 rounded-xl bg-surface-alt px-4 py-4 text-left focus:outline-none active:bg-origen-crema/40 sm:rounded-2xl"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-origen-pastel shadow-subtle">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <span className="mb-0.5 block break-words text-sm font-bold text-origen-bosque">{title}</span>
          {subtitle && <div className="text-sm text-text-subtle">{subtitle}</div>}
          {meta && <div className="mt-1.5 text-[11px] text-text-subtle">{meta}</div>}
          {badge && badgeBelowText && <div className="mt-2">{badge}</div>}
        </div>
        {/* Importe + estado, como el importe + badge de pago de OrderCard */}
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="text-base font-bold tabular-nums text-origen-bosque">{amount}</span>
          {!badgeBelowText && badge}
        </div>
      </motion.button>
    </div>
  );
}
