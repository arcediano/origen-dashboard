/**
 * @page Redirect: /dashboard/facturas → /dashboard/finanzas/facturacion?tab=ventas
 * «Facturas de venta» es ahora la pestaña «Mis ventas» de Facturación (2026-12-04).
 */
import { redirect } from 'next/navigation';

export default function FacturasRedirect() {
  redirect('/dashboard/finanzas/facturacion?tab=ventas');
}
