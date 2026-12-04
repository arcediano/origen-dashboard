/**
 * @component RadialProgress
 * @description Indicador radial (anillo) con valor central. SVG sin dependencias; el trazo se anima con CSS y se
 * desactiva con «reducir movimiento».
 */

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface RadialProgressProps {
  /** 0–100 */
  value: number;
  size?: number;
  stroke?: number;
  label: string;
  /** Contenido central (valor y unidad). */
  children?: ReactNode;
  className?: string;
}

export function RadialProgress({ value, size = 96, stroke = 10, label, children, className }: RadialProgressProps) {
  const pct = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-origen-pastel" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className="stroke-origen-hoja motion-safe:transition-[stroke-dashoffset] motion-safe:duration-700 motion-safe:ease-out"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
