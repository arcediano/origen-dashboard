import type { ActivityKind, ActivityPremises, ActivityView, FoodRegistryType, RegistrationRequirementView, RegistrationView } from '@/lib/api/onboarding';

export const ACTIVITY_OPTIONS: { value: ActivityKind; label: string; help: string }[] = [
  { value: 'CULTIVO', label: 'Cultivo frutas, verduras u otros productos agrícolas', help: 'Vendes lo que cosechas en tu explotación.' },
  { value: 'GANADERIA', label: 'Crío animales (carne, leche, huevos…)', help: 'Tienes una explotación ganadera.' },
  { value: 'APICULTURA', label: 'Tengo colmenas (miel y derivados)', help: 'Tienes una explotación apícola.' },
  { value: 'ELABORACION', label: 'Elaboro o transformo alimentos', help: 'Conservas, quesos, embutidos, pan, dulces, bebidas…' },
  { value: 'REVENTA', label: 'Vendo productos elaborados por otros', help: 'Distribuyes o revendes alimentos que no produces tú.' },
];

export const PREMISES_OPTIONS: { value: ActivityPremises; label: string; help: string }[] = [
  { value: 'OWN', label: 'En mi obrador o instalación propia', help: 'Un local, nave o cocina independiente de tu vivienda.' },
  { value: 'HOME', label: 'En mi vivienda', help: 'Con las condiciones y límites que permite la normativa.' },
  { value: 'THIRD_PARTY', label: 'Lo elabora otra empresa para mí', help: 'Tú lo vendes con tu marca.' },
];

export const REGISTRATION_LABEL: Record<FoodRegistryType, string> = {
  RGSEAA: 'RGSEAA (registro sanitario nacional)',
  REGA: 'REGA (explotaciones ganaderas y apícolas)',
  REGEPA: 'REGEPA (explotaciones agrícolas)',
  MINORISTA_AUTONOMICO: 'Registro autonómico de comercio minorista',
  REGISTRO_AUTONOMICO: 'Registro sanitario autonómico',
  AUTORIZACION_853: 'Autorización sanitaria (origen animal)',
  EXEMPT: 'Exención',
};

export const REGISTRATION_STATUS_LABEL: Record<string, string> = {
  MISSING: 'Pendiente de declarar',
  PENDING: 'En revisión',
  VERIFIED: 'Verificado',
  REJECTED: 'Rechazado',
};

/** Resumen de la actividad en una frase corta («Elaboración en vivienda · vende a empresas»). */
export function describeActivity(profile: NonNullable<ActivityView['profile']>): string {
  const short: Record<string, string> = { CULTIVO: 'Cultivo', GANADERIA: 'Ganadería', APICULTURA: 'Apicultura', ELABORACION: 'Elaboración', REVENTA: 'Reventa' };
  const names = profile.activities.map((a) => short[a] ?? a);
  const premises = profile.premises ? PREMISES_OPTIONS.find((o) => o.value === profile.premises)?.label.toLowerCase() : null;
  return [names.join(' · '), premises, profile.sellsToBusinesses ? 'también vendes a empresas' : null].filter(Boolean).join(' — ');
}

export interface ActivityFormState {
  activities: ActivityKind[];
  premises: ActivityPremises | null;
  sellsToBusinesses: boolean;
}

/** Validación del formulario de actividad: devuelve el mensaje de error o null. */
export function validateActivity(f: ActivityFormState): string | null {
  if (f.activities.length === 0) return 'Elige al menos una actividad.';
  if (f.activities.includes('ELABORACION') && !f.premises) return 'Indica dónde elaboras.';
  return null;
}

/** Tipos entre los que puede elegir el productor para un requisito (el valor histórico solo si ya lo declaró). */
export function selectableTypes(req: RegistrationRequirementView, declared: RegistrationView[]): FoodRegistryType[] {
  const used = new Set(declared.map((d) => d.type));
  return req.acceptedTypes.filter((t) => t !== 'REGISTRO_AUTONOMICO' || used.has(t));
}

/** Registros ya declarados que cubren un requisito. */
export function registrationsFor(req: RegistrationRequirementView, all: RegistrationView[]): RegistrationView[] {
  return all.filter((r) => req.acceptedTypes.includes(r.type));
}
