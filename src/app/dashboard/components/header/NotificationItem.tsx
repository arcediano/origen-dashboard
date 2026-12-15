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
      className="cursor-pointer transition-colors"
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