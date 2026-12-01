/**
 * Gráfico de la landing de la Sierra del Rincón (SVG propio): el aro de cifra de los datos clave. Las fotos (portada, etc.) son archivos
 * de `public/sierra-del-rincon/`.
 */

import type { ReactNode } from 'react';

/** Aro con cifra: gráfico de datos clave. `progress` de 0 a 1. */
export function StatRing({ progress, children, label }: { progress: number; children: ReactNode; label: string }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-24 w-24" role="img" aria-label={label}>
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true" focusable="false">
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-origen-pastel" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
          className="text-origen-hoja"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center text-sm font-extrabold leading-tight text-origen-bosque">{children}</div>
    </div>
  );
}
