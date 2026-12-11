import type { ActivityView, SellerVerificationStatus, SellerVerificationView } from '@/lib/api/onboarding';

export type StepState = 'done' | 'current' | 'error' | 'todo';

export interface VerificationStep {
  key: 'fiscal' | 'activity' | 'document' | 'censal' | 'food' | 'review';
  title: string;
  description: string;
  state: StepState;
  action?: { label: string; href: string };
}

export interface VerificationSummary {
  tone: 'success' | 'warning' | 'danger';
  title: string;
  description: string;
}

export function getVerificationSummary(status: SellerVerificationStatus): VerificationSummary {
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
      return {
        tone: 'warning',
        title: 'Verificación pendiente',
        description: 'Estamos revisando tus datos. Mientras tanto, tu perfil y tus productos no son visibles en el marketplace.',
      };
  }
}

/** Cuatro pasos a partir del NIF, el documento CIF/NIF, el registro sanitario y la decisión final del equipo. */
export function buildVerificationSteps(
  data: Pick<SellerVerificationView, 'status' | 'taxIdStatus'> & Partial<Pick<SellerVerificationView, 'foodRegistry'>>,
  cifStatus?: string,
  activity?: ActivityView | null,
): VerificationStep[] {
  const fiscalOk = data.taxIdStatus === 'NIF_VALID' || data.taxIdStatus === 'NIF_VERIFIED';
  const fiscalBad = data.taxIdStatus === 'NIF_INVALID' || data.taxIdStatus === 'MISMATCH';
  const fiscal: VerificationStep = {
    key: 'fiscal',
    title: 'Datos fiscales',
    description: fiscalOk
      ? 'Tu NIF/CIF tiene un formato válido y encaja con tu tipo de negocio.'
      : fiscalBad
        ? 'Tu NIF/CIF no es válido o no encaja con tu tipo de negocio (autónomo: NIF/NIE; sociedad: CIF).'
        : 'Indica tu NIF/CIF y el tipo de negocio en tu perfil.',
    state: fiscalOk ? 'done' : fiscalBad ? 'error' : 'current',
    action: fiscalOk ? undefined : { label: 'Revisar datos fiscales', href: '/dashboard/profile/business' },
  };

  const docState: StepState =
    cifStatus === 'VERIFIED'
      ? 'done'
      : cifStatus === 'REJECTED' || cifStatus === 'EXPIRED'
        ? 'error'
        : cifStatus === 'PENDING'
          ? 'current'
          : 'todo';
  const document: VerificationStep = {
    key: 'document',
    title: 'Documento CIF/NIF',
    description:
      docState === 'done'
        ? 'Tu documento ha sido revisado y aceptado.'
        : docState === 'error'
          ? 'Tu documento fue rechazado o ha caducado. Súbelo de nuevo.'
          : docState === 'current'
            ? 'Hemos recibido tu documento y el equipo de Origen lo está revisando.'
            : 'Sube una imagen o PDF legible de tu CIF/NIF.',
    state: docState,
    action: docState === 'done' || docState === 'current' ? undefined : { label: 'Subir documento', href: '#documentos-obligatorios' },
  };

  const hasProfile = !!activity?.profile;
  const activityStep: VerificationStep = {
    key: 'activity',
    title: 'Tu actividad',
    description: hasProfile
      ? 'Ya sabemos qué haces: te pedimos solo los registros y documentos que te corresponden.'
      : 'Cuéntanos qué haces (cultivo, ganadería, colmenas, elaboración o reventa) para saber qué registros necesitas.',
    state: hasProfile ? 'done' : 'current',
    action: hasProfile ? undefined : { label: 'Indicar mi actividad', href: '#activity' },
  };
  const censalReq = activity?.requirements.find((r) => r.code === 'DOC_CENSAL');
  const censalState: StepState =
    censalReq?.status === 'VERIFIED'
      ? 'done'
      : censalReq?.status === 'REJECTED' || censalReq?.status === 'EXPIRED'
        ? 'error'
        : censalReq?.status === 'PENDING'
          ? 'current'
          : 'todo';
  const censalStep: VerificationStep = {
    key: 'censal',
    title: 'Certificado de situación censal',
    description:
      censalState === 'done'
        ? 'Tu certificado ha sido comprobado.'
        : censalState === 'error'
          ? 'Tu certificado fue rechazado o ha caducado. Descarga uno nuevo de la sede de la Agencia Tributaria y súbelo.'
          : censalState === 'current'
            ? 'Hemos recibido tu certificado y el equipo de Origen lo está comprobando.'
            : 'Descárgalo al momento en la sede de la Agencia Tributaria (lleva un código de verificación) y súbelo en PDF.',
    state: censalState,
    action: censalState === 'done' || censalState === 'current' ? undefined : { label: 'Subir certificado', href: '#documentos-obligatorios' },
  };

  const foodStatus = data.foodRegistry?.status ?? 'NOT_PROVIDED';
  const food: VerificationStep = {
    key: 'food',
    title: hasProfile ? 'Registros de tu actividad (obligatorio)' : 'Registro sanitario alimentario (obligatorio)',
    description:
      foodStatus === 'VERIFIED'
        ? 'Tu registro sanitario ha sido comprobado por el equipo de Origen.'
        : foodStatus === 'REJECTED'
          ? `Tu registro no se ha podido validar${data.foodRegistry?.reason ? `: ${data.foodRegistry.reason}` : '.'} Corrígelo y vuelve a enviarlo.`
          : foodStatus === 'PENDING'
            ? 'Hemos recibido tu registro y el equipo de Origen lo está contrastando con el registro oficial.'
            : hasProfile
              ? 'Es obligatorio para vender: indica el número de cada registro que te corresponde según tu actividad.'
              : 'Es obligatorio para vender: indica tu número de registro sanitario (RGSEAA, REGA o autonómico) o explica por qué estás exento.',
    state: foodStatus === 'VERIFIED' ? 'done' : foodStatus === 'REJECTED' ? 'error' : foodStatus === 'PENDING' ? 'current' : 'todo',
    action: foodStatus === 'VERIFIED' || foodStatus === 'PENDING' ? undefined : { label: 'Indicar registro sanitario', href: '#food-registry' },
  };

  const reviewBad = data.status === 'REJECTED' || data.status === 'SUSPENDED';
  const review: VerificationStep = {
    key: 'review',
    title: 'Revisión del equipo de Origen',
    description:
      data.status === 'VERIFIED'
        ? 'Tu cuenta está verificada.'
        : reviewBad
          ? 'Tu cuenta no ha superado la revisión. Consulta el motivo arriba.'
          : data.status === 'FOOD_PENDING'
            ? 'Tu identidad está aprobada. Solo falta que confirmemos tu registro sanitario.'
            : data.status === 'REQUIRES_REVIEW' || data.status === 'DOCUMENT_EXPIRED'
            ? 'Necesitamos que completes los pasos anteriores para continuar.'
            : 'Cuando tus datos y tu documento estén listos, el equipo de Origen aprobará tu cuenta.',
    state: data.status === 'VERIFIED' ? 'done' : reviewBad ? 'error' : fiscalOk && docState === 'current' ? 'current' : 'todo',
  };

  if (!activity) return [fiscal, document, food, review];
  return hasProfile ? [fiscal, activityStep, document, censalStep, food, review] : [fiscal, activityStep, document, food, review];
}
