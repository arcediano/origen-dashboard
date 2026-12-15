/**
 * Las áreas de Ventas, Marketing y Finanzas no se abren hasta que la tienda del productor es visible en la web (petición del
 * humano, 2026-12-15): hasta entonces no tiene pedidos, ni a quién ofrecer descuentos o publicidad, ni movimientos que ver.
 *
 * «Visible» = `canSubmitProducts` del informe de readiness. Una vez que el equipo de Origen activa al productor (ACTIVE) las áreas
 * dejan de bloquearse aunque la tienda se oculte después (p. ej. un documento caduca): ahí sí tiene pedidos y cobros que atender.
 */
import type { ProducerReadinessReport } from '@/lib/api/onboarding';

/** Secciones del menú lateral que se ocultan mientras la tienda no es visible. */
export const SALES_AREA_SECTION_IDS: readonly string[] = ['ventas', 'rendimiento', 'finanzas'];

/** Entradas de la barra inferior móvil que pertenecen a esas áreas. */
export const SALES_AREA_TAB_IDS: readonly string[] = ['pedidos', 'resenas'];

const LOCKED_PATH_PREFIXES = [
  '/dashboard/orders',
  '/dashboard/disputas',
  '/dashboard/reviews',
  '/dashboard/ofertas-flash',
  '/dashboard/ofertas-por-cantidad',
  '/dashboard/account/publicidad',
  '/dashboard/finanzas',
  '/dashboard/facturas',
];

/** ¿Está bloqueada el área de ventas? `null` (informe aún no cargado) no bloquea: se evita parpadear con datos desconocidos. */
export function isSalesAreaLocked(
  readiness: Pick<ProducerReadinessReport, 'canSubmitProducts' | 'producerStatus'> | null | undefined,
): boolean {
  if (!readiness) return false;
  if (readiness.canSubmitProducts) return false;
  return readiness.producerStatus !== 'ACTIVE' && readiness.producerStatus !== 'SUSPENDED';
}

export function isSalesAreaPath(pathname: string): boolean {
  return LOCKED_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
