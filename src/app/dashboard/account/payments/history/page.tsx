/**
 * @page Redirect: /dashboard/account/payments/history → /dashboard/finanzas?vista=historial
 * Ruta antigua conservada para enlaces, marcadores y avisos ya enviados.
 */

import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/dashboard/finanzas?vista=historial');
}
