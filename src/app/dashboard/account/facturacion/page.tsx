/**
 * @page Redirect: /dashboard/account/facturacion → /dashboard/finanzas/facturas-origen (Facturas de Origen)
 * Ruta antigua conservada para enlaces, marcadores y avisos ya enviados.
 */

import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/dashboard/finanzas/facturas-origen');
}
