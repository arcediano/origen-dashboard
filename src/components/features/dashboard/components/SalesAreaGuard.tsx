'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { PageLoader } from '@arcediano/ux-library';
import { useReadiness } from '@/contexts/ReadinessContext';
import { isSalesAreaLocked, isSalesAreaPath } from '@/lib/store-visibility';
import { SalesAreaLocked } from './SalesAreaLocked';

/** Sustituye las páginas de Ventas, Marketing y Finanzas por un aviso mientras la tienda no es visible en la web. */
export function SalesAreaGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { readiness, isLoading } = useReadiness();
  if (!isSalesAreaPath(pathname ?? '')) return <>{children}</>;
  // Mientras se conoce el estado no se pintan (ni se piden los datos de) esas páginas.
  if (isLoading && !readiness) return <PageLoader message="Cargando…" />;
  if (isSalesAreaLocked(readiness)) return <SalesAreaLocked />;
  return <>{children}</>;
}

export default SalesAreaGuard;
