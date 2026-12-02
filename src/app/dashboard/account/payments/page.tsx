/**
 * @page Redirect: /dashboard/account/payments → /dashboard/finanzas (Cobros y pagos)
 * Ruta antigua conservada para enlaces, marcadores y avisos ya enviados.
 */

import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/dashboard/finanzas');
}
