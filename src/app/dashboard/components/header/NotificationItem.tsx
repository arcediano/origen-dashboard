/**
 * @component NotificationItem
 * @description Elemento individual de notificación — wrapper que usa NotificationCard
 */

'use client';

import { useRouter } from 'next/navigation';
import { NotificationCard } from '@arcediano/ux-library';
import type { Notification } from '@/types/notification';
import { resolvePortalLink } from '@/lib/portal-links';

interface NotificationItemProps {
  notification: Notification;
  onMarkAsRead?: (id: string) => void;
  onClose?: () => void;
  /**
   * Vista previa densa para dropdown/panel de campana (avatar y tipografía
   * más pequeños, sin badges de categoría/prioridad, sin botón explícito de
   * "marcar como leída" — el clic en toda la tarjeta ya marca y navega).
   * La bandeja completa (`/dashboard/notifications`) no la usa: ahí cada
   * notificación necesita su detalle completo y el control explícito.
   */
  compact?: boolean;
}

export function NotificationItem({
  notification,
  onMarkAsRead,
  onClose,
  compact = false,
}: NotificationItemProps) {
  const router = useRouter();
  const actionUrl = notification.action?.url ?? notification.actionUrl;
  const safeUrl = actionUrl ? resolvePortalLink(actionUrl) : undefined;

  /**
   * Maneja el clic en la tarjeta de notificación
   */
  const handleClick = () => {
    // Marcar como leída si no está leída
    if (!notification.read) {
      onMarkAsRead?.(notification.id);
    }

    // Navegar si hay URL segura
    if (safeUrl) {
      router.push(safeUrl);
    }

    // Cerrar el dropdown si aplica
    onClose?.();
  };

  /**
   * Delega el render visual a NotificationCard
   * Pasa los handlers como props para que el componente pueda invocarlos sin "use client"
   */
  return (
    <div
      role="button"
      tabIndex={0}
      // La librería recorta la descripción (2 líneas en la bandeja, 1 en la campana): un motivo de rechazo
      // largo quedaba cortado y el productor no veía qué corregir. En la bandeja se muestra entero; en la
      // campana, hasta 3 líneas (el clic abre el detalle).
      className={
        compact
          ? 'cursor-pointer transition-colors [&_p.line-clamp-1]:line-clamp-3'
          : 'cursor-pointer transition-colors [&_p.line-clamp-2]:line-clamp-none'
      }
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleClick();
        }
      }}
    >
      <NotificationCard
        notification={notification}
        onMarkAsRead={onMarkAsRead}
        onClose={onClose}
        compact={compact}
      />
    </div>
  );
}