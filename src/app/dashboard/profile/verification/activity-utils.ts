import type { ActivityKind, ActivityPremises, BeekeepingPackaging, LivestockProducts, ActivityView, FoodRegistryType, RegistrationRequirementView, RegistrationView } from '@/lib/api/onboarding';

export const ACTIVITY_OPTIONS: { value: ActivityKind; label: string; help: string }[] = [
  { value: 'CULTIVO', label: 'Cultivo frutas, verduras u otros productos agrícolas', help: 'Vendes lo que cosechas en tu explotación.' },
  { value: 'GANADERIA', label: 'Crío animales (carne, leche, huevos…)', help: 'Tienes una explotación ganadera.' },
  { value: 'APICULTURA', label: 'Tengo colmenas (miel y derivados)', help: 'Tienes una explotación apícola.' },
  { value: 'ELABORACION', label: 'Elaboro o transformo alimentos', help: 'Conservas, quesos, embutidos, pan, dulces, bebidas…' },
  { value: 'COSMETICA', label: 'Elaboro cosmética natural', help: 'Jabones, cremas, bálsamos y otros cosméticos naturales que fabricas tú.' },
];

export const PREMISES_OPTIONS: { value: ActivityPremises; label: string; help: string }[] = [
  { value: 'OWN', label: 'En mi obrador o instalación propia', help: 'Un local, nave o cocina independiente de tu vivienda.' },
  { value: 'HOME', label: 'En mi vivienda', help: 'Con las condiciones y límites que permite la normativa.' },
];

export const LIVESTOCK_OPTIONS: { value: LivestockProducts; label: string; help: string }[] = [
  { value: 'PRIMARY', label: 'Animales vivos o producto primario', help: 'Sin transformar ni envasar: animales, huevos frescos u otros productos de la explotación.' },
  { value: 'PROCESSED', label: 'Carne, lácteos o huevos envasados o transformados', help: 'Pasan por un matadero, sala de despiece, centro de embalaje o industria autorizados. Te pediremos ese registro para publicar carnes y lácteos.' },
];

export const BEEKEEPING_OPTIONS: { value: BeekeepingPackaging; label: string; help: string }[] = [
  { value: 'OWN_FARM', label: 'En mi explotación', help: 'Extraes y envasas la miel donde tienes las colmenas y la vendes directamente: suministro directo, sin registro sanitario adicional.' },
  { value: 'OTHER_PREMISES', label: 'En un local propio o de otra persona', help: 'Un obrador, sala de extracción o envasador externo. Te pediremos el registro sanitario (RGSEAA).' },
];

export const ANIMAL_ORIGIN_OPTIONS: { value: boolean; label: string; help: string }[] = [
  { value: true, label: 'Sí, uso carne, lácteos o huevos', help: 'Quesos, embutidos, repostería con huevo o leche… Te pediremos el registro del establecimiento autorizado para publicar carnes y lácteos.' },
  { value: false, label: 'No, solo ingredientes vegetales', help: 'Conservas vegetales, mermeladas, aceites, pan sin lácteos, bebidas…' },
];

export const REGISTRATION_LABEL: Record<FoodRegistryType, string> = {
  RGSEAA: 'RGSEAA (registro sanitario nacional)',
  REGA: 'REGA (explotaciones ganaderas y apícolas)',
  REGEPA: 'REGEPA (explotaciones agrícolas)',
  MINORISTA_AUTONOMICO: 'Registro autonómico de comercio minorista',
  REGISTRO_AUTONOMICO: 'Registro sanitario autonómico',
  AUTORIZACION_853: 'Autorización sanitaria (origen animal)',
  COSMETICOS_AEMPS: 'Declaración de cosméticos (AEMPS)',
  EXEMPT: 'Exención',
};

export const REGISTRATION_STATUS_LABEL: Record<string, string> = {
  MISSING: 'Pendiente de declarar',
  PENDING: 'En revisión',
  VERIFIED: 'Verificado',
  REJECTED: 'Rechazado',
};

/** Resumen de la actividad en una frase corta («Elaboración — en mi vivienda»). */
export function describeActivity(profile: NonNullable<ActivityView['profile']>): string {
  const short: Record<string, string> = { CULTIVO: 'Cultivo', GANADERIA: 'Ganadería', APICULTURA: 'Apicultura', ELABORACION: 'Elaboración', COSMETICA: 'Cosmética natural' };
  const names = profile.activities.map((a) => short[a] ?? a);
  const premises = profile.premises ? PREMISES_OPTIONS.find((o) => o.value === profile.premises)?.label.toLowerCase() : null;
  return [names.join(' · '), premises].filter(Boolean).join(' — ');
}

export interface ActivityFormState {
  activities: ActivityKind[];
  premises: ActivityPremises | null;
  livestockProducts?: LivestockProducts | null;
  beekeepingPackaging?: BeekeepingPackaging | null;
  usesAnimalOrigin?: boolean | null;
}

/** Validación del formulario de actividad: devuelve el mensaje de error o null. */
export function validateActivity(f: ActivityFormState): string | null {
  if (f.activities.length === 0) return 'Elige al menos una actividad.';
  if (f.activities.includes('ELABORACION') && !f.premises) return 'Indica dónde elaboras.';
  if (f.activities.includes('GANADERIA') && !f.livestockProducts) return 'Indica qué vendes de tu ganadería.';
  if (f.activities.includes('APICULTURA') && !f.activities.includes('ELABORACION') && !f.beekeepingPackaging) return 'Indica dónde envasas la miel.';
  if (f.activities.includes('ELABORACION') && f.usesAnimalOrigin == null) return 'Indica si elaboras con carne, lácteos o huevos.';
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
