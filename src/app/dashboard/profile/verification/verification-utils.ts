import { validateActivity } from './activity-utils';
import type { ActivityView, PaymentReadinessStatus, SellerVerificationStatus, SellerVerificationView } from '@/lib/api/onboarding';

export type StepState = 'done' | 'waiting' | 'error' | 'todo';

export interface VerificationStep {
  key: 'fiscal' | 'activity' | 'registrations' | 'censal' | 'declaration' | 'payments';
  title: string;
  description: string;
  state: StepState;
  action?: { label: string; href: string };
  /** No cuenta para habilitar la tienda ni en el progreso (p. ej. el establecimiento autorizado, que solo condiciona carnes y lácteos). */
  optional?: boolean;
}

export interface VerificationSummary {
  tone: 'success' | 'warning' | 'danger';
  title: string;
  description: string;
}

/**
 * `allSent`: el productor ya ha aportado todo lo que le toca y solo falta la revisión del equipo de Origen
 * (distingue «te faltan pasos» de «lo estamos revisando» cuando el estado sigue siendo pendiente).
 */
export function getVerificationSummary(status: SellerVerificationStatus, allSent = false): VerificationSummary {
  switch (status) {
    case 'VERIFIED':
      return {
        tone: 'success',
        title: 'Vendedor verificado',
        description: 'Tu identidad fiscal está confirmada. Tu perfil y tus productos pueden mostrarse en el marketplace.',
      };
    case 'REJECTED':
      return {
        tone: 'danger',
        title: 'Verificación rechazada',
        description: 'El equipo de Origen no ha podido verificar tu cuenta. Revisa el motivo y contacta con nosotros.',
      };
    case 'SUSPENDED':
      return {
        tone: 'danger',
        title: 'Verificación suspendida',
        description: 'Tu verificación está suspendida y tu perfil no es visible. Contacta con el equipo de Origen.',
      };
    case 'REQUIRES_REVIEW':
      return {
        tone: 'warning',
        title: 'Necesitamos más información',
        description: 'El equipo de Origen te ha pedido revisar o completar tus datos o documentos.',
      };
    case 'DOCUMENT_EXPIRED':
      return {
        tone: 'warning',
        title: 'Documento caducado',
        description: 'Un documento clave ha caducado. Súbelo de nuevo para volver a ser visible.',
      };
    default:
      return allSent
        ? {
            tone: 'warning',
            title: 'Estamos revisando tus datos',
            description: 'El equipo de Origen comprueba lo que has enviado en 24-48 h laborables. En cuanto todo esté aprobado, tu perfil se activa solo: no tienes que pedir ninguna aprobación adicional.',
          }
        : {
            tone: 'warning',
            title: 'Te faltan algunos pasos para vender',
            description: 'Completa los pasos obligatorios de abajo. Cuando estén todos aprobados, tu tienda y tus productos serán visibles automáticamente.',
          };
  }
}

/**
 * Pasos OBLIGATORIOS para vender, en el orden en que se hacen. Nada más: el NIF/CIF no se pide (lo cubren la validación del
 * número, el certificado censal y Stripe) y el seguro, la formación y los certificados de calidad son opcionales.
 *
 *  1. Tu actividad · 2. Registro(s) de tu actividad (si la actividad lo pide) · 3. Certificado censal ·
 *  4. Declaración responsable · 5. Cobros (Stripe).
 *
 * `waiting` = ya lo has aportado y el equipo de Origen (o Stripe) lo está comprobando: no tienes que hacer nada.
 */
export function buildVerificationSteps(
  data: Pick<SellerVerificationView, 'status' | 'taxIdStatus'> & Partial<Pick<SellerVerificationView, 'declaration'>>,
  activity?: ActivityView | null,
  payment?: PaymentReadinessStatus['status'] | null,
): VerificationStep[] {
  const steps: VerificationStep[] = [];

  // El NIF/CIF solo aparece si hay un problema que corregir (no es un paso para el productor que lo tiene bien).
  if (data.taxIdStatus === 'NIF_INVALID' || data.taxIdStatus === 'MISMATCH') {
    steps.push({
      key: 'fiscal',
      title: 'Revisa tus datos fiscales',
      description: 'Tu NIF/CIF no es válido o no encaja con tu tipo de negocio (un autónomo no usa CIF).',
      state: 'error',
      action: { label: 'Corregir', href: '/dashboard/profile/business' },
    });
  }

  const hasProfile = !!activity?.profile;
  // Perfil declarado antes de que se pidieran ciertos datos (qué vende el ganadero, dónde envasa el apicultor, origen animal
  // de la elaboración): no bloquea nada, pero hasta que lo responda el equipo de Origen tiene que revisar su caso a mano.
  const profileIncomplete =
    hasProfile &&
    validateActivity({
      activities: activity!.profile!.activities,
      premises: activity!.profile!.premises,
      livestockProducts: activity!.profile!.livestockProducts,
      beekeepingPackaging: activity!.profile!.beekeepingPackaging,
      usesAnimalOrigin: activity!.profile!.usesAnimalOrigin,
    }) !== null;
  steps.push({
    key: 'activity',
    title: 'Cuéntanos qué vendes',
    description: !hasProfile
      ? 'Cultivo, ganadería, colmenas, elaboración o cosmética natural: de ello depende qué registro necesitas.'
      : profileIncomplete
        ? 'Ahora te pedimos un dato más para saber qué documentación te corresponde. Tardas medio minuto.'
        : 'Ya sabemos qué haces: solo te pedimos lo que te corresponde.',
    state: hasProfile && !profileIncomplete ? 'done' : 'todo',
    action: hasProfile && !profileIncomplete ? undefined : { label: profileIncomplete ? 'Completar' : 'Indicar', href: '#activity' },
    // Un productor ya habilitado no tiene un paso «pendiente» obligatorio por esto.
    optional: profileIncomplete && data.status === 'VERIFIED' ? true : undefined,
  });

  const registrations = (activity?.requirements ?? []).filter((r) => r.kind === 'REGISTRATION' && r.mandatory);
  if (hasProfile && registrations.length > 0) {
    const statuses = registrations.map((r) => r.status);
    const state: StepState = statuses.some((st) => st === 'REJECTED' || st === 'EXPIRED')
      ? 'error'
      : statuses.some((st) => st === 'MISSING')
        ? 'todo'
        : statuses.every((st) => st === 'VERIFIED')
          ? 'done'
          : 'waiting';
    steps.push({
      key: 'registrations',
      title: registrations.length > 1 ? 'Tus registros' : 'Tu registro',
      description:
        state === 'done'
          ? 'Comprobado por el equipo de Origen.'
          : state === 'waiting'
            ? 'Recibido: lo estamos contrastando con el registro oficial.'
            : state === 'error'
              ? 'No se ha podido validar. Corrígelo y vuelve a enviarlo.'
              : 'Escribe tu número de registro. Si no lo tienes, te explicamos dónde conseguirlo.',
      state,
      action: state === 'todo' || state === 'error' ? { label: state === 'error' ? 'Corregir' : 'Indicar', href: '#registros' } : undefined,
    });
  }

  // Establecimiento autorizado (ganadería con transformados, elaboración con origen animal): no bloquea la habilitación,
  // solo la publicación de carnes y lácteos; se muestra aparte y sin contar para el progreso.
  const authorized = (activity?.requirements ?? []).filter((r) => r.kind === 'REGISTRATION' && !r.mandatory);
  if (hasProfile && authorized.length > 0) {
    const statuses = authorized.map((r) => r.status);
    const state: StepState = statuses.every((st) => st === 'VERIFIED')
      ? 'done'
      : statuses.some((st) => st === 'REJECTED' || st === 'EXPIRED')
        ? 'error'
        : statuses.some((st) => st === 'MISSING')
          ? 'todo'
          : 'waiting';
    steps.push({
      key: 'registrations',
      title: 'Para vender carnes y lácteos',
      description:
        state === 'done'
          ? 'Establecimiento autorizado comprobado: ya puedes publicar carnes, embutidos, lácteos y huevos.'
          : state === 'waiting'
            ? 'Recibido: lo estamos contrastando con el registro oficial.'
            : state === 'error'
              ? 'No se ha podido validar. Corrígelo y vuelve a enviarlo.'
              : 'Opcional para abrir tu tienda. Indica el establecimiento autorizado (RGSEAA o 853/2004) cuando quieras publicar carnes, embutidos, lácteos o huevos.',
      state,
      optional: true,
      action: state === 'todo' || state === 'error' ? { label: state === 'error' ? 'Corregir' : 'Indicar', href: '#registros' } : undefined,
    });
  }

  const censal = activity?.requirements.find((r) => r.kind === 'DOCUMENT' && r.documentType === 'CENSAL_AEAT');
  const censalState: StepState =
    censal?.status === 'VERIFIED'
      ? 'done'
      : censal?.status === 'REJECTED' || censal?.status === 'EXPIRED'
        ? 'error'
        : censal?.status === 'PENDING'
          ? 'waiting'
          : 'todo';
  steps.push({
    key: 'censal',
    title: 'Certificado de situación censal',
    description:
      censalState === 'done'
        ? 'Comprobado por el equipo de Origen.'
        : censalState === 'waiting'
          ? 'Recibido: lo estamos comprobando en la sede de la Agencia Tributaria.'
          : censalState === 'error'
            ? 'No es válido o ha caducado. Descarga uno nuevo en la sede de la Agencia Tributaria.'
            : 'Descárgalo gratis en la sede de la Agencia Tributaria. Basta con escribir su código CSV.',
    state: censalState,
    action: censalState === 'todo' || censalState === 'error' ? { label: censalState === 'error' ? 'Renovar' : 'Aportar', href: '#censal' } : undefined,
  });

  const accepted = data.declaration?.accepted === true;
  steps.push({
    key: 'declaration',
    title: 'Declaración responsable',
    description: accepted ? 'Aceptada.' : 'Un clic para confirmar que cumples la normativa.',
    state: accepted ? 'done' : 'todo',
    action: accepted ? undefined : { label: 'Aceptar', href: '#declaration' },
  });

  if (payment !== undefined) {
    const state: StepState =
      payment === 'OK'
        ? 'done'
        : payment === 'PENDING_VERIFICATION'
          ? 'waiting'
          : payment === 'ACTION_REQUIRED' || payment === 'RESTRICTED'
            ? 'error'
            : 'todo';
    steps.push({
      key: 'payments',
      title: 'Cuenta de cobro (Stripe)',
      description:
        state === 'done'
          ? 'Lista para recibir tus pagos.'
          : state === 'waiting'
            ? 'Stripe está validando tus datos (suele tardar unos minutos).'
            : state === 'error'
              ? 'Stripe necesita más información para mantener tus cobros.'
              : 'Conéctala para recibir el dinero de tus ventas. Stripe comprueba tu identidad: no hace falta subir tu DNI.',
      state,
      action: state === 'todo' || state === 'error' ? { label: state === 'error' ? 'Resolver' : 'Conectar', href: '/dashboard/settings/payout-account' } : undefined,
    });
  }

  return steps;
}

/**
 * Reparte los pasos para la vista «Siguiente paso destacado»: el primero que exige acción del productor (error antes que
 * pendiente) se destaca; el resto de pasos sin cerrar (en revisión, error, pendiente) quedan como filas compactas y los
 * completados se agrupan aparte.
 */
export function splitVerificationSteps(steps: VerificationStep[]): {
  next: VerificationStep | null;
  rest: VerificationStep[];
  done: VerificationStep[];
} {
  const next =
    steps.find((s) => s.state === 'error' && !s.optional) ??
    steps.find((s) => s.state === 'todo' && !s.optional) ??
    steps.find((s) => s.state === 'error') ??
    steps.find((s) => s.state === 'todo') ??
    null;
  return {
    next,
    rest: steps.filter((s) => s !== next && s.state !== 'done'),
    done: steps.filter((s) => s.state === 'done'),
  };
}
