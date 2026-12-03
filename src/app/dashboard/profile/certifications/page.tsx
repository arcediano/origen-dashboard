import { redirect } from 'next/navigation';

/**
 * «Certificaciones» y «Verificación» eran dos pantallas para lo mismo: poder vender. Ahora es una sola,
 * «Documentación y verificación»; esta ruta se mantiene para los enlaces antiguos (notificaciones, correos…).
 */
export default function CertificationsRedirect() {
  redirect('/dashboard/profile/verification#documentos-obligatorios');
}
