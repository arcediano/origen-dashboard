/**
 * Regresión: el motivo de un rechazo (texto largo) no debe quedar recortado en la bandeja de notificaciones.
 * La tarjeta de la librería recorta la descripción a 2 líneas (1 en la campana); NotificationItem lo desactiva
 * en la bandeja y lo amplía a 3 líneas en la campana.
 */
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { NotificationItem } from '@/app/dashboard/components/header/NotificationItem';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const notification = {
  id: 'n1',
  type: 'product',
  category: 'PRODUCT',
  eventType: 'PRODUCT_REJECTED',
  priority: 'HIGH',
  title: 'Producto rechazado',
  description: 'Motivo: '.padEnd(300, 'x'),
  message: 'Motivo: '.padEnd(300, 'x'),
  timestamp: new Date(),
  read: false,
} as never;

describe('NotificationItem — motivo completo', () => {
  it('en la bandeja quita el recorte de la descripción', () => {
    const { container } = render(<NotificationItem notification={notification} />);
    expect((container.firstChild as HTMLElement).className).toContain('[&_p.line-clamp-2]:line-clamp-none');
  });
  it('en la campana permite hasta 3 líneas', () => {
    const { container } = render(<NotificationItem notification={notification} compact />);
    expect((container.firstChild as HTMLElement).className).toContain('[&_p.line-clamp-1]:line-clamp-3');
  });
});
