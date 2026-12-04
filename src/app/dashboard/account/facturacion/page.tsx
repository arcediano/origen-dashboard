/**
 * @page Redirect: /dashboard/account/facturacion → /dashboard/finanzas/facturacion?tab=comisiones (Facturación)
 * Ruta antigua conservada para enlaces, marcadores y avisos ya enviados.
 */

import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/dashboard/finanzas/facturacion?tab=comisiones');
}
