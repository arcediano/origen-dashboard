/**
 * @page Redirect: /dashboard/account/cobro → /dashboard/configuracion/cobro
 * La cuenta de cobro vive ahora en Configuraciones; se mantiene la ruta antigua por enlaces y marcadores existentes.
 */
import { redirect } from 'next/navigation';

export default function CuentaCobroRedirect() {
  redirect('/dashboard/configuracion/cobro');
}
