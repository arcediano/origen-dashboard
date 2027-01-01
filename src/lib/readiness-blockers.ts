/**
 * Traduce los códigos de bloqueo que devuelve ProducerReadinessService
 * (origen-master-microservices/readiness.service.ts) a texto legible en
 * es-ES. Deben mantenerse en sincronía con los códigos reales del backend
 * -- ver blockers[] en buildReport().
 *
 * Compartido entre el checklist de /dashboard/profile/business y el resumen
 * de visibilidad del header (UserMenu) para que ambos muestren el mismo
 * motivo legible en vez de duplicar (y potencialmente desincronizar) la
 * traducción en cada sitio.
 */

const DOCUMENT_TYPE_LABEL: Record<string, string> = {
  CIF: 'CIF/NIF',
  SEGURO_RC: 'seguro de responsabilidad civil',
  MANIPULADOR_ALIMENTOS: 'formación en manipulación de alimentos',
};

const PRODUCER_STATUS_LABEL: Record<string, string> = {
  PENDING_VERIFICATION: 'Tu perfil está pendiente de revisión por nuestro equipo (24-48h)',
  SUSPENDED: 'Tu cuenta está suspendida — contacta con soporte',
  REJECTED: 'Tu perfil fue rechazado en la revisión — contacta con soporte',
};

const BLOCKER_TEXT_MAP: Record<string, string> = {
  MISSING_TAX_ID: 'CIF/NIF requerido',
  MISSING_BUSINESS_NAME: 'Falta el nombre del negocio (mínimo 3 caracteres): complétalo en Perfil del productor',
  MISSING_ENTITY_TYPE: 'Tipo de entidad requerido',
  MISSING_CATEGORIES: 'Selecciona al menos una categoría de productos',
  MISSING_LOCATION: 'Completa ciudad, provincia y código postal',
  MISSING_RETURN_ADDRESS: 'Añade tu dirección de devolución: sin ella no podrás marcar pedidos como enviados',
  MISSING_LOGO: 'Sube el logo de tu negocio',
  MISSING_TAGLINE: 'Añade el eslogan de tu negocio: una frase que te defina (mínimo 5 caracteres)',
  MISSING_DELIVERY_OPTION: 'Añade al menos un método de envío activo',
  STRIPE_NOT_CONNECTED: 'Conecta tu cuenta de pagos (Stripe)',
  STRIPE_PAYOUTS_DISABLED: 'Stripe aún no permite transferir tus ventas a tu banco: completa los datos pendientes de tu cuenta de pagos',
};

/** Mapea un código de blocker de readiness a texto legible para mostrar en UI. */
export function mapBlockerToText(blocker: string, paymentStatus?: string): string {
  // Con la cuenta ya enviada, «conecta tu cuenta» sería engañoso: Stripe la está validando.
  if (blocker === 'STRIPE_NOT_CONNECTED') {
    if (paymentStatus === 'PENDING_VERIFICATION') {
      return 'Stripe está validando tu cuenta de cobro (puede tardar unos minutos o hasta 1-2 días laborables)';
    }
    if (paymentStatus === 'ACTION_REQUIRED') return 'Stripe necesita más información para activar tus cobros';
    if (paymentStatus === 'RESTRICTED') return 'Stripe ha restringido tus cobros: revisa tu cuenta de pagos';
  }
  if (BLOCKER_TEXT_MAP[blocker]) return BLOCKER_TEXT_MAP[blocker];

  if (blocker.startsWith('STATUS_NOT_ACTIVE:')) {
    const status = blocker.split(':')[1];
    return PRODUCER_STATUS_LABEL[status] ?? 'Tu perfil aún no está activo';
  }

  const [docPrefix, docType] = blocker.split(':');
  if (docPrefix === 'VERIFICATION_NOT_COMPLETE') {
    if (docType === 'REJECTED') return 'La verificación de tu cuenta fue rechazada: contacta con el equipo de Origen';
    if (docType === 'SUSPENDED') return 'La verificación de tu cuenta está suspendida';
    if (docType === 'REQUIRES_REVIEW' || docType === 'DOCUMENT_EXPIRED') {
      return 'El equipo de Origen necesita que revises o renueves tu documentación fiscal';
    }
    if (docType === 'FOOD_PENDING') return 'Falta confirmar tu registro sanitario alimentario: revísalo en tu verificación';
    return 'Tu cuenta está pendiente de verificación por el equipo de Origen';
  }
  const docLabel = docType ? (DOCUMENT_TYPE_LABEL[docType] ?? docType) : '';
  if (docPrefix === 'DOCUMENT_MISSING') return `Sube el documento de ${docLabel}`;
  if (docPrefix === 'DOCUMENT_EXPIRED') return `El documento de ${docLabel} ha caducado — súbelo de nuevo`;
  if (docPrefix === 'DOCUMENT_PENDING') return `El documento de ${docLabel} está pendiente de validación por el equipo de Origen`;
  if (docPrefix === 'DOCUMENT_REJECTED') return `El documento de ${docLabel} fue rechazado — súbelo de nuevo`;

  return blocker;
}

/** Dónde se resuelve un motivo de bloqueo: pestaña de «Mi negocio» (misma pantalla) o ruta propia. */
export interface BlockerAction {
  label: string;
  href: string;
  /** Si el motivo se arregla en una pestaña de «Mi negocio», se puede cambiar de pestaña sin recargar. */
  tab?: 'datos' | 'direcciones' | 'tienda';
}

const BUSINESS = '/dashboard/profile/business';

/** Acción que lleva al sitio donde el productor resuelve el motivo; `null` si no depende de él (revisión del equipo). */
export function getBlockerAction(blocker: string): BlockerAction | null {
  if (blocker.startsWith('STATUS_NOT_ACTIVE:')) return null;
  const [prefix, detail] = blocker.split(':');
  switch (prefix) {
    case 'MISSING_TAX_ID':
    case 'MISSING_BUSINESS_NAME':
    case 'MISSING_ENTITY_TYPE':
    case 'MISSING_LOGO':
      return { label: 'Completar', href: `${BUSINESS}?tab=details`, tab: 'datos' };
    case 'MISSING_RETURN_ADDRESS':
      return { label: 'Añadir dirección', href: `${BUSINESS}?tab=addresses`, tab: 'direcciones' };
    case 'MISSING_LOCATION':
      return { label: 'Completar', href: `${BUSINESS}?tab=addresses`, tab: 'direcciones' };
    case 'MISSING_CATEGORIES':
    case 'MISSING_TAGLINE':
      return { label: 'Completar', href: `${BUSINESS}?tab=store`, tab: 'tienda' };
    case 'MISSING_DELIVERY_OPTION':
      return { label: 'Configurar envíos', href: '/dashboard/settings/shipping' };
    case 'STRIPE_NOT_CONNECTED':
    case 'STRIPE_PAYOUTS_DISABLED':
      return { label: 'Ir a pagos', href: '/dashboard/settings/payout-account' };
    case 'DOCUMENT_MISSING':
    case 'DOCUMENT_EXPIRED':
    case 'DOCUMENT_REJECTED':
      return { label: 'Subir documento', href: '/dashboard/profile/verification#documentos-obligatorios' };
    case 'DOCUMENT_PENDING':
      return { label: 'Ver documentación', href: '/dashboard/profile/verification#documentos-obligatorios' };
    case 'VERIFICATION_NOT_COMPLETE':
      return detail === 'REJECTED' || detail === 'SUSPENDED'
        ? null
        : { label: 'Ver verificación', href: '/dashboard/profile/verification' };
    default:
      return null;
  }
}

/**
 * Separa el blocker de estado del productor (STATUS_NOT_ACTIVE:*, gate de
 * revisión manual del equipo, no un campo que el productor pueda rellenar)
 * del resto de blockers de campos de perfil.
 */
export function splitStatusBlocker(blockers: string[]): {
  statusBlocker: string | undefined;
  fieldBlockers: string[];
} {
  return {
    statusBlocker: blockers.find((b) => b.startsWith('STATUS_NOT_ACTIVE:')),
    fieldBlockers: blockers.filter((b) => !b.startsWith('STATUS_NOT_ACTIVE:')),
  };
}

/** Frase para avisar de que la publicidad contratada no se emite mientras el productor no es visible. */
export function campaignsPausedText(activeCampaigns: number): string {
  return activeCampaigns === 1
    ? 'Tu campaña de publicidad activa tampoco se muestra mientras tanto, aunque sigue pagada.'
    : `Tus ${activeCampaigns} campañas de publicidad activas tampoco se muestran mientras tanto, aunque siguen pagadas.`;
}

/** Alerta de la home cuando el productor NO es visible para los compradores; null si lo es. */
export interface VisibilityAlert {
  id: string;
  type: 'error' | 'warning';
  title: string;
  description: string;
  dismissible: false;
  action?: { label: string; href: string };
}

/**
 * Convierte el informe de readiness en la alerta de visibilidad de la home. Lista los motivos reales (hasta 3) con el
 * mismo texto que el menú de usuario y lleva al sitio donde se resuelven: pagos si solo falta Stripe, el perfil
 * comercial si faltan datos, y ningún enlace si el motivo es la revisión manual del equipo (no depende del productor).
 */
export function buildVisibilityAlert(
  report: { canSubmitProducts: boolean; blockers: string[]; payment?: { status?: string } } | null | undefined,
  activeCampaigns = 0,
): VisibilityAlert | null {
  if (!report || report.canSubmitProducts) return null;

  const { statusBlocker, fieldBlockers } = splitStatusBlocker(report.blockers);
  const reasons = (fieldBlockers.length > 0 ? fieldBlockers : statusBlocker ? [statusBlocker] : [])
    .slice(0, 3)
    .map((b) => mapBlockerToText(b, report.payment?.status));

  const onlyPayment = fieldBlockers.length > 0 && fieldBlockers.every((b) => b === 'STRIPE_NOT_CONNECTED');
  const onlyDocuments = fieldBlockers.length > 0 && fieldBlockers.every((b) => b.startsWith('DOCUMENT_'));
  const onlyVerification = fieldBlockers.length > 0 && fieldBlockers.every((b) => b.startsWith('VERIFICATION_NOT_COMPLETE'));
  const onlyReview = fieldBlockers.length === 0 && !!statusBlocker;
  const more = fieldBlockers.length > 3 ? ` y ${fieldBlockers.length - 3} más` : '';

  return {
    id: 'profile-not-visible',
    type: onlyReview ? 'warning' : 'error',
    title: 'Tu perfil no es visible para los compradores',
    description:
      `Tus productos no aparecen en el marketplace${reasons.length > 0 ? ': ' : '.'}` +
      (reasons.length > 0 ? `${reasons.join('; ')}${more}.` : '') +
      (activeCampaigns > 0 ? ` ${campaignsPausedText(activeCampaigns)}` : ''),
    dismissible: false,
    ...(onlyReview
      ? {}
      : {
          action: onlyPayment
            ? { label: 'Revisar cobros', href: '/dashboard/settings/payout-account' }
            : onlyVerification
              ? { label: 'Ver estado de verificación', href: '/dashboard/profile/verification' }
              : onlyDocuments
              ? { label: 'Ir a certificaciones', href: '/dashboard/profile/certifications' }
              : { label: 'Completar mi perfil', href: '/dashboard/profile/business' },
        }),
  };
}
