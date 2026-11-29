import { redirect } from 'next/navigation';

/** Ruta antigua del asistente de reserva (ahora en Mi cuenta → Publicidad → Reservar). */
export default function ReservarRedirect() {
  redirect('/dashboard/account/publicidad/reservar');
}
