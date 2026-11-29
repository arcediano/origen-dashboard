import { redirect } from 'next/navigation';

/** La publicidad vive ahora dentro de Mi cuenta → Publicidad; esta ruta antigua se conserva para enlaces y marcadores ya existentes. */
export default function CampanasRedirect() {
  redirect('/dashboard/account/publicidad');
}
