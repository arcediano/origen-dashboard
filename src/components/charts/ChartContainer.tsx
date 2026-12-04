/**
 * @component ChartContainer
 * @description Marco común de una gráfica: altura fija (sin saltos de layout), y los estados loading, empty y error.
 */

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface ChartContainerProps {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyMessage?: string;
  /** Alto en px del área de la gráfica. */
  height?: number;
  className?: string;
  children: ReactNode;
}

export function ChartContainer({ loading, error, empty, emptyMessage = 'Todavía no hay datos en este periodo.', height = 220, className, children }: ChartContainerProps) {
  const box = { height };
  if (loading) {
    return (
      <div className={cn('flex animate-pulse items-end gap-1.5 px-1', className)} style={box} role="status" aria-label="Cargando gráfica">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="flex-1 rounded-t-md bg-border-subtle" style={{ height: `${25 + ((i * 17) % 60)}%` }} />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className={cn('flex items-center justify-center rounded-xl bg-feedback-error-bg px-4 text-center text-sm text-feedback-error-text', className)} style={box} role="alert">
        {error}
      </div>
    );
  }
  if (empty) {
    return (
      <div className={cn('flex items-center justify-center rounded-xl bg-origen-pastel/40 px-4 text-center text-sm text-text-subtle', className)} style={box}>
        {emptyMessage}
      </div>
    );
  }
  return (
    <div className={className} style={box}>
      {children}
    </div>
  );
}
