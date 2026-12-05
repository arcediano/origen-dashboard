/**
 * @page Redirect: /dashboard/finanzas/facturas-origen → /dashboard/finanzas/facturacion?tab=comisiones
 * «Facturas de Origen» es ahora la pestaña «Comisiones y servicios» de Facturación (2026-12-04).
 */
import { redirect } from 'next/navigation';

export default function FacturasOrigenRedirect() {
  redirect('/dashboard/finanzas/facturacion?tab=comisiones');
}
