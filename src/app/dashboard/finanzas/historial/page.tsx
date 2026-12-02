/**
 * @page Redirect: /dashboard/finanzas/historial → /dashboard/finanzas?vista=historial
 * El historial es ahora una vista de Cobros y pagos (pestaña «Historial»); la ruta antigua se conserva para enlaces y marcadores.
 */

import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/dashboard/finanzas?vista=historial');
}
