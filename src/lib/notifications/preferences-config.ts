/**
 * Notification preferences configuration — todos los eventos que recibe el productor (más 2 de su faceta de comprador).
 * Source of truth for groups, labels, and always-active rules.
 * Consumed by NotificationsPreferencesPanel.
 */

import {
  Award,
  Bell,
  Briefcase,
  Megaphone,
  Package,
  Scale,
  Settings,
  ShoppingCart,
  Star,
  UserCheck,
} from 'lucide-react';
import type { ElementType } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface NotificationEventMeta {
  eventType:    string;
  title:        string;
  description:  string;
  icon:         ElementType;
  /**
   * When true, the event cannot be disabled by the user.
   * Rendered as "Siempre activo" instead of channel toggles.
   */
  alwaysActive?: boolean;
}

export interface NotificationEventGroup {
  id:     string;
  label:  string;
  icon:   ElementType;
  events: NotificationEventMeta[];
}

// ─── Always-active events (security / transactional) ─────────────────────────

/** Event types the user cannot disable — shown as "Siempre activo". */
export const ALWAYS_ACTIVE_EVENTS = new Set([
  'ACCOUNT_SUSPENDED',
  'PASSWORD_CHANGED',
  'WELCOME',
  'DOCUMENT_EXPIRED',
  'ORDER_RETURN_REQUESTED',
]);

// ─── Groups ───────────────────────────────────────

export const NOTIFICATION_GROUPS: NotificationEventGroup[] = [
  // ── Pedidos (2) ────────────────────────────────────────────────────────────
  {
    id:    'orders',
    label: 'Pedidos',
    icon:  ShoppingCart,
    events: [
      {
        eventType:   'NEW_ORDER',
        title:       'Nuevo pedido recibido',
        description: 'Aviso inmediato cuando un cliente completa un pedido.',
        icon:        ShoppingCart,
      },
      {
        eventType:   'ORDER_CANCELLED',
        title:       'Pedido cancelado',
        description: 'Alerta cuando un pedido es cancelado por el cliente o el sistema.',
        icon:        ShoppingCart,
      },
      {
        eventType:   'ORDER_RETURN_REQUESTED',
        title:       'Devolución solicitada por el comprador',
        description: 'Un comprador pide devolver un pedido. Tu cobro de ese pedido queda en espera hasta que se resuelva.',
        icon:        ShoppingCart,
        alwaysActive: true,
      },
      {
        eventType:   'ORDER_RETURN_SHIPPED',
        title:       'Devolución en camino',
        description: 'El comprador ha enviado la devolución. Cuando te llegue, confirma en el pedido que la has recibido.',
        icon:        ShoppingCart,
      },
    ],
  },

  // ── Reseñas (3) ────────────────────────────────────────────────────────────
  {
    id:    'reviews',
    label: 'Reseñas',
    icon:  Star,
    events: [
      {
        eventType:   'NEW_REVIEW',
        title:       'Nueva reseña recibida',
        description: 'Un comprador ha valorado uno de tus productos.',
        icon:        Star,
      },
      {
        eventType:   'REVIEW_REPLY',
        title:       'Respuesta a tu reseña',
        description: 'Como comprador: el productor ha respondido a una reseña que escribiste en una compra tuya.',
        icon:        Star,
      },
      {
        eventType:   'REVIEW_REQUEST',
        title:       'Solicitud de reseña',
        description: 'Como comprador: recordatorio automático a los 3 días de la entrega de una compra tuya pidiendo tu valoración.',
        icon:        Star,
      },
    ],
  },

  // ── Productos (6) ──────────────────────────────────────────────────────────
  {
    id:    'products',
    label: 'Productos',
    icon:  Package,
    events: [
      {
        eventType:   'PRODUCT_LOW_STOCK',
        title:       'Stock bajo',
        description: 'Aviso cuando el inventario cae por debajo del umbral configurado.',
        icon:        Package,
      },
      {
        eventType:   'PRODUCT_OUT_OF_STOCK',
        title:       'Producto agotado',
        description: 'Aviso cuando un producto se queda sin stock y deja de poder comprarse.',
        icon:        Package,
      },
      {
        eventType:   'PRODUCT_APPROVED',
        title:       'Producto aprobado',
        description: 'Tu producto ha pasado la revisión y está publicado en el catálogo.',
        icon:        Package,
      },
      {
        eventType:   'PRODUCT_REJECTED',
        title:       'Producto rechazado',
        description: 'Notificación con motivo cuando un producto no supera la revisión.',
        icon:        Package,
      },
      {
        eventType:   'PRODUCT_REVISION_APPROVED',
        title:       'Cambios de producto aprobados',
        description: 'Los cambios que propusiste sobre un producto ya publicado han sido aprobados.',
        icon:        Package,
      },
      {
        eventType:   'PRODUCT_REVISION_PARTIALLY_APPROVED',
        title:       'Cambios de producto aprobados en parte',
        description: 'Hemos publicado parte de tus cambios y otros campos necesitan tu acción.',
        icon:        Package,
      },
      {
        eventType:   'PRODUCT_REVISION_REJECTED',
        title:       'Cambios de producto no aprobados',
        description: 'Los cambios que propusiste no han sido aprobados; el producto sigue publicado con sus datos anteriores.',
        icon:        Package,
      },
      {
        eventType:   'PRODUCT_AI_CORRECTION_NEEDED',
        title:       'Producto con datos por corregir',
        description: 'La revisión automática ha encontrado datos incorrectos en tu producto que debes corregir para publicarlo.',
        icon:        Package,
      },
      {
        eventType:   'PRODUCT_AUTO_UNPUBLISHED',
        title:       'Producto despublicado automáticamente',
        description: 'Un producto ya publicado deja de cumplir los criterios mínimos de moderación y se despublica.',
        icon:        Package,
      },
    ],
  },

  // ── Cuenta y Productor (14) ────────────────────────────────────────────────
  {
    id:    'account',
    label: 'Cuenta y Productor',
    icon:  UserCheck,
    events: [
      {
        eventType:   'ACCOUNT_VERIFIED',
        title:       'Cuenta verificada',
        description: 'Confirmación cuando la verificación de identidad se completa.',
        icon:        UserCheck,
      },
      {
        eventType:   'ACCOUNT_SUSPENDED',
        title:       'Cuenta suspendida',
        description: 'Aviso de seguridad inmediato sobre el estado de tu cuenta.',
        icon:        UserCheck,
        alwaysActive: true,
      },
      {
        eventType:   'PASSWORD_CHANGED',
        title:       'Contraseña actualizada',
        description: 'Alerta de seguridad cuando tu contraseña es modificada.',
        icon:        UserCheck,
        alwaysActive: true,
      },
      {
        eventType:   'PRODUCER_REQUEST_RECEIVED',
        title:       'Solicitud de alta recibida',
        description: 'Confirmación de que hemos recibido tu solicitud de productor.',
        icon:        Briefcase,
      },
      {
        eventType:   'PRODUCER_REQUEST_APPROVED',
        title:       'Solicitud de productor aprobada',
        description: 'Tu solicitud de alta como productor ha sido aprobada.',
        icon:        Briefcase,
      },
      {
        eventType:   'PRODUCER_REQUEST_REJECTED',
        title:       'Solicitud de productor rechazada',
        description: 'Tu solicitud fue rechazada. Puedes volver a solicitarla en 30 días.',
        icon:        Briefcase,
      },
      {
        eventType:   'ONBOARDING_REMINDER',
        title:       'Recordatorio de onboarding',
        description: 'Aviso para completar los pasos pendientes de configuración.',
        icon:        Briefcase,
      },
      {
        eventType:   'ONBOARDING_COMPLETED',
        title:       'Onboarding completado',
        description: 'Confirmación de que has finalizado el proceso de alta como productor.',
        icon:        Briefcase,
      },
      {
        eventType:   'PROFILE_UNDER_REVIEW',
        title:       'Perfil en revisión',
        description: 'El equipo de Origen está revisando tu perfil de productor.',
        icon:        Briefcase,
      },
      {
        eventType:   'PROFILE_ACTIVATED',
        title:       'Perfil activado',
        description: 'Tu perfil de productor ha sido verificado y ya puedes vender.',
        icon:        Briefcase,
      },
      {
        eventType:   'PAYMENT_ACCOUNT_ACTION_REQUIRED',
        title:       'Tu cuenta de pagos necesita atención',
        description: 'Stripe pide información adicional para mantener tus cobros activos.',
        icon:        UserCheck,
      },
      {
        eventType:   'PAYMENT_ACCOUNT_RESTRICTED',
        title:       'Cobros pausados',
        description: 'Tu cuenta de pagos ha sido restringida y no puedes recibir pagos.',
        icon:        UserCheck,
      },
      {
        eventType:   'CERTIFICATION_PENDING',
        title:       'Certificación en revisión',
        description: 'Confirmación de que tu certificación de producto fue enviada y está en revisión.',
        icon:        Briefcase,
      },
      {
        eventType:   'PRODUCER_DEBT_PENDING',
        title:       'Saldo negativo por una devolución',
        description: 'Tu saldo en Stripe no cubrió una devolución y se te generó una deuda pendiente que se cobra directamente del saldo de tu cuenta de Stripe.',
        icon:        UserCheck,
      },
      {
        eventType:   'PRODUCER_PAYOUT_SENT',
        title:       'Cobro enviado a tu cuenta',
        description: 'Te avisamos cuando enviamos a tu cuenta de Stripe el cobro de un pedido, con el nº de pedido como concepto.',
        icon:        UserCheck,
      },
      {
        eventType:   'PRODUCER_PAYOUT_FAILED',
        title:       'Pago a tu banco fallido',
        description: 'Stripe no ha podido ingresar un pago en tu cuenta bancaria: revisa tus datos bancarios. Siempre te avisamos.',
        icon:        UserCheck,
      },
      {
        eventType:   'PRODUCER_PAYOUT_HELD',
        title:       'Cobro congelado temporalmente',
        description: 'El cobro de un pedido queda en espera por una devolución, disputa o contracargo abierto. Siempre te avisamos.',
        icon:        UserCheck,
      },
      {
        eventType:   'PRODUCER_PAYOUT_RELEASED',
        title:       'Cobro liberado',
        description: 'La incidencia se ha resuelto y el cobro del pedido deja de estar congelado.',
        icon:        UserCheck,
      },
      {
        eventType:   'PRODUCER_REFUND_DEDUCTED',
        title:       'Reembolso descontado de tu cobro',
        description: 'Se ha hecho un reembolso parcial o total al comprador y se descuenta de tu cobro de ese pedido. Siempre te avisamos.',
        icon:        UserCheck,
      },
      {
        eventType:   'PRODUCER_STRIPE_FEE_CHARGED',
        title:       'Tasa de Stripe repercutida por una disputa',
        description: 'Una disputa se resolvió a favor del comprador por un fallo en tu pedido y la tasa de Stripe del reembolso corre a tu cargo: se cobra del saldo de tu cuenta de Stripe. Siempre te avisamos.',
        icon:        UserCheck,
      },
      {
        eventType:   'PRODUCER_CHARGEBACK_LOST',
        title:       'Contracargo perdido',
        description: 'El banco del comprador ha ganado una disputa sobre un pedido tuyo. Te explicamos qué ocurre con el cobro de ese pedido. Siempre te avisamos.',
        icon:        UserCheck,
      },
    ],
  },

  // ── Documentos y Certificaciones (4) ───────────────────────────────────────
  {
    id:    'documents',
    label: 'Documentos y Certificaciones',
    icon:  Award,
    events: [
      {
        eventType:   'DOCUMENT_APPROVED',
        title:       'Documento aprobado',
        description: 'Tu documento o renovación ha sido aprobado por el equipo de Origen.',
        icon:        Award,
      },
      {
        eventType:   'DOCUMENT_REJECTED',
        title:       'Documento rechazado',
        description: 'Tu documento fue rechazado. Puedes enviar una nueva versión.',
        icon:        Award,
      },
      {
        eventType:   'DOCUMENT_EXPIRING_SOON',
        title:       'Documento próximo a vencer',
        description: 'Tu documento vencerá en menos de 30 días. Renuévalo para mantener tu perfil activo.',
        icon:        Award,
      },
      {
        eventType:   'DOCUMENT_EXPIRED',
        title:       'Documento caducado',
        description: 'Tu perfil ha sido ocultado del marketplace. Renueva tu documento inmediatamente.',
        icon:        Award,
        alwaysActive: true,
      },
    ],
  },

  // ── Mediaciones (5) ────────────────────────────────────────────────────────
  {
    id:    'disputes',
    label: 'Mediaciones',
    icon:  Scale,
    events: [
      {
        eventType:   'DISPUTE_OPENED',
        title:       'Mediación abierta',
        description: 'Un comprador ha abierto una mediación sobre uno de tus pedidos.',
        icon:        Scale,
      },
      {
        eventType:   'DISPUTE_ASSIGNED',
        title:       'Mediación asignada',
        description: 'El equipo de Origen ya está gestionando la mediación.',
        icon:        Scale,
      },
      {
        eventType:   'DISPUTE_MESSAGE',
        title:       'Nuevo mensaje en una mediación',
        description: 'Hay un mensaje nuevo en la conversación de una mediación.',
        icon:        Scale,
      },
      {
        eventType:   'DISPUTE_STATUS_CHANGED',
        title:       'Te toca responder en una mediación',
        description: 'La mediación espera tu respuesta o ha cambiado de estado.',
        icon:        Scale,
      },
      {
        eventType:   'DISPUTE_RESOLVED',
        title:       'Mediación resuelta',
        description: 'El equipo de Origen ha dado el veredicto de una mediación.',
        icon:        Scale,
      },
    ],
  },

  // ── Sistema (1 alwaysActive) ──────────────────────────────────────────────
  {
    id:    'system',
    label: 'Sistema',
    icon:  Settings,
    events: [
      // SYSTEM_MAINTENANCE y SYSTEM_ALERT tienen soporte en el backend.
      // Los toggles para estos eventos se pueden añadir en futuras iteraciones.
      {
        eventType:   'WELCOME',
        title:       'Bienvenida',
        description: 'Mensaje de bienvenida al crear tu cuenta en Origen.',
        icon:        Bell,
        alwaysActive: true,
      },
    ],
  },

  // ── Marketing (1) ─────────────────────────────────────────────────────────
  {
    id:    'marketing',
    label: 'Marketing',
    icon:  Megaphone,
    events: [
      {
        eventType:   'PROMOTION_CREATED',
        title:       'Tu campaña está activa',
        description: 'Aviso cuando una promoción o campaña que creaste se publica en el marketplace.',
        icon:        Megaphone,
      },
    ],
  },
];

// ─── Legacy compatibility (Sprint 24 tests) ─────────────────────────────────

export type PreferenceEventType =
  | 'NEW_ORDER'
  | 'NEW_REVIEW'
  | 'REVIEW_REPLY'
  | 'PRODUCT_LOW_STOCK'
  | 'PROMOTION_CREATED';

export type PreferenceKey =
  | 'orders'
  | 'newReview'
  | 'reviewReply'
  | 'stock'
  | 'marketing';

export interface ChannelState {
  orders: boolean;
  newReview: boolean;
  reviewReply: boolean;
  stock: boolean;
  marketing: boolean;
}

export interface NotificationPreferenceDto {
  eventType: PreferenceEventType;
  email?: boolean;
  push?: boolean;
}

export interface NotificationPreferencePayloadItem {
  eventType: PreferenceEventType;
  email: boolean;
  inApp: true;
  push: boolean;
  frequency: 'INSTANT';
}

export const DEFAULT_EMAIL_SETTINGS: ChannelState = {
  orders: true,
  newReview: true,
  reviewReply: true,
  stock: true,
  marketing: false,
};

export const DEFAULT_PUSH_SETTINGS: ChannelState = {
  orders: false,
  newReview: false,
  reviewReply: false,
  stock: false,
  marketing: false,
};

const EVENT_BY_KEY: Record<PreferenceKey, PreferenceEventType> = {
  orders: 'NEW_ORDER',
  newReview: 'NEW_REVIEW',
  reviewReply: 'REVIEW_REPLY',
  stock: 'PRODUCT_LOW_STOCK',
  marketing: 'PROMOTION_CREATED',
};

function resolveBooleanValue(
  preference: NotificationPreferenceDto | undefined,
  channel: 'email' | 'push',
  fallback: boolean,
): boolean {
  const value = preference?.[channel];
  return typeof value === 'boolean' ? value : fallback;
}

/**
 * Backward-compatible mapper used by legacy unit tests.
 */
export function buildChannelStateFromPreferences(
  preferences: NotificationPreferenceDto[],
  channel: 'email' | 'push',
): ChannelState {
  const fallback = channel === 'email' ? DEFAULT_EMAIL_SETTINGS : DEFAULT_PUSH_SETTINGS;

  const byEvent = new Map<PreferenceEventType, NotificationPreferenceDto>();
  for (const preference of preferences) {
    byEvent.set(preference.eventType, preference);
  }

  return {
    orders: resolveBooleanValue(byEvent.get('NEW_ORDER'), channel, fallback.orders),
    newReview: resolveBooleanValue(byEvent.get('NEW_REVIEW'), channel, fallback.newReview),
    reviewReply: resolveBooleanValue(byEvent.get('REVIEW_REPLY'), channel, fallback.reviewReply),
    stock: resolveBooleanValue(byEvent.get('PRODUCT_LOW_STOCK'), channel, fallback.stock),
    marketing: resolveBooleanValue(byEvent.get('PROMOTION_CREATED'), channel, fallback.marketing),
  };
}

/**
 * Backward-compatible payload builder used by legacy unit tests.
 */
export function buildPreferencesPayload(
  emailSettings: ChannelState,
  pushSettings: ChannelState,
): NotificationPreferencePayloadItem[] {
  const payload: NotificationPreferencePayloadItem[] = [];

  for (const key of Object.keys(EVENT_BY_KEY) as PreferenceKey[]) {
    const eventType = EVENT_BY_KEY[key];
    payload.push({
      eventType,
      email: emailSettings[key],
      inApp: true,
      push: pushSettings[key],
      frequency: 'INSTANT',
    });
  }

  return payload;
}
