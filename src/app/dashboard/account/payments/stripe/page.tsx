/**
 * @page Redirect: /dashboard/account/payments/stripe → /dashboard/configuracion/cobro (Cuenta de cobro)
 * Ruta antigua conservada para enlaces, marcadores y avisos ya enviados.
 */

import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/dashboard/configuracion/cobro');
}
