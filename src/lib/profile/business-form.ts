/**
 * Lógica pura de «Mi negocio» (perfil comercial del productor): estado del formulario, mapeo desde/hacia la API,
 * validación y completitud. Vive aparte de la pantalla para poder probarla sin renderizar nada.
 */
import type { ProducerProfileData, UpdateProducerProfilePayload } from '@/lib/api/producers';
import { isValidVideoUrl } from '@/lib/onboarding/video';
import { MIN_TAGLINE_LENGTH } from '@/lib/profile/tagline';
import {
  PROFILE_IMAGE_COLLECTIONS,
  hasImageChanges,
  itemsFromApi,
  type ProfileImageCollection,
  type ProfileImageItem,
} from '@/lib/profile/image-list';

export type BusinessFormState = {
  businessName: string;
  legalName: string;
  taxId: string;
  entityType: string;
  legalRepresentativeName: string;
  foundedYear: string;
  teamSize: string;
  description: string;
  tagline: string;
  animalWelfare: string;
  productionPhilosophy: string;
  values: string[];
  categories: string[];
  phone: string;
  website: string;
  introVideoUrl: string;
  instagram: string;
  street: string;
  streetNumber: string;
  streetComplement: string;
  city: string;
  province: string;
  postalCode: string;
  billingAddressSameAsProduction: boolean;
  billingStreet: string;
  billingStreetNumber: string;
  billingStreetComplement: string;
  billingCity: string;
  billingProvince: string;
  billingPostalCode: string;
  returnContactName: string;
  returnPhone: string;
  returnStreet: string;
  returnStreetNumber: string;
  returnStreetComplement: string;
  returnCity: string;
  returnProvince: string;
  returnPostalCode: string;
  returnNotes: string;
  logo: string | null;
  banner: string | null;
  logoKey: string | null;
  bannerKey: string | null;
  /** Galerías de imágenes (equipo, entorno/obrador, elaboración), en el orden que ve el visitante. */
  teamPhotos: ProfileImageItem[];
  locationImages: ProfileImageItem[];
  galleryImages: ProfileImageItem[];
};

export const EMPTY_FORM: BusinessFormState = {
  businessName: '',
  legalName: '',
  taxId: '',
  entityType: '',
  legalRepresentativeName: '',
  foundedYear: '',
  teamSize: '',
  description: '',
  tagline: '',
  animalWelfare: '',
  productionPhilosophy: '',
  values: [],
  categories: [],
  phone: '',
  website: '',
  introVideoUrl: '',
  instagram: '',
  street: '',
  streetNumber: '',
  streetComplement: '',
  city: '',
  province: '',
  postalCode: '',
  billingAddressSameAsProduction: true,
  billingStreet: '',
  billingStreetNumber: '',
  billingStreetComplement: '',
  billingCity: '',
  billingProvince: '',
  billingPostalCode: '',
  returnContactName: '',
  returnPhone: '',
  returnStreet: '',
  returnStreetNumber: '',
  returnStreetComplement: '',
  returnCity: '',
  returnProvince: '',
  returnPostalCode: '',
  returnNotes: '',
  logo: null,
  banner: null,
  logoKey: null,
  bannerKey: null,
  teamPhotos: [],
  locationImages: [],
  galleryImages: [],
};

export const IMAGE_COLLECTIONS = Object.keys(PROFILE_IMAGE_COLLECTIONS) as ProfileImageCollection[];

export const TEAM_SIZE_OPTIONS = [
  { value: 'ONE_TWO', label: '1-2 personas' },
  { value: 'THREE_FIVE', label: '3-5 personas' },
  { value: 'SIX_TEN', label: '6-10 personas' },
  { value: 'ELEVEN_PLUS', label: '11 o más personas' },
] as const;

export const ENTITY_TYPE_OPTIONS = [
  { value: 'autonomo', label: 'Autónomo' },
  { value: 'sl', label: 'SL' },
  { value: 'sa', label: 'SA' },
  { value: 'cooperativa', label: 'Cooperativa' },
  { value: 'comunidad_bienes', label: 'Comunidad de bienes' },
  { value: 'asociacion', label: 'Asociación' },
  { value: 'otro', label: 'Otro' },
] as const;

export const CORE_VALUES = [
  { id: 'sostenibilidad', label: 'Sostenibilidad' },
  { id: 'calidad', label: 'Calidad' },
  { id: 'tradicion', label: 'Tradición' },
  { id: 'innovacion', label: 'Innovación' },
  { id: 'local', label: 'Local' },
  { id: 'artesanal', label: 'Artesanal' },
  { id: 'ecologico', label: 'Ecológico' },
  { id: 'familiar', label: 'Familiar' },
] as const;

/** ¿Hay cambios sin guardar? Compara los campos y las galerías (que llevan ficheros, no serializables). */
export function isFormDirty(form: BusinessFormState, initial: BusinessFormState): boolean {
  const scalars = (state: BusinessFormState) => {
    const copy: Record<string, unknown> = { ...state };
    IMAGE_COLLECTIONS.forEach((field) => delete copy[field]);
    return JSON.stringify(copy);
  };
  return (
    scalars(form) !== scalars(initial) ||
    IMAGE_COLLECTIONS.some((field) => hasImageChanges(form[field], initial[field]))
  );
}

/**
 * Valor a enviar de un campo opcional: el texto si lo hay; si el productor lo ha vaciado
 * y antes tenía contenido, `''` (el backend lo borra); si nunca tuvo nada, `undefined`.
 * Sin esto un campo vaciado "volvía" tras guardar porque omitirlo significa "no tocar".
 */
export function clearableText(value: string, initial: string): string | undefined {
  return value.trim() || (initial.trim() ? '' : undefined);
}

export function mapTeamSizeFromApi(value?: string | null): string {
  if (value === 'ONE_TWO' || value === '1-2') return 'ONE_TWO';
  if (value === 'THREE_FIVE' || value === '3-5') return 'THREE_FIVE';
  if (value === 'SIX_TEN' || value === '6-10') return 'SIX_TEN';
  if (value === 'ELEVEN_PLUS' || value === '11+') return 'ELEVEN_PLUS';
  return '';
}

export function resolveVisualUrl(url?: string | null, key?: string | null): string | null {
  if (url && /^https?:\/\//i.test(url)) return url;
  if (key && /^https?:\/\//i.test(key)) return key;

  const cdnBase = process.env.NEXT_PUBLIC_CDN_BASE_URL;
  if (!cdnBase || !key) return url ?? null;

  const normalizedBase = cdnBase.endsWith('/') ? cdnBase.slice(0, -1) : cdnBase;
  const normalizedKey = key.startsWith('/') ? key.slice(1) : key;
  return `${normalizedBase}/${normalizedKey}`;
}

export function mapProfileToForm(data: ProducerProfileData): BusinessFormState {
  const logoUrl = resolveVisualUrl(data.visual?.logoUrl, data.visual?.logoKey);
  const bannerUrl = resolveVisualUrl(data.visual?.bannerUrl, data.visual?.bannerKey);

  // Si no hay billingAddress, usar la dirección productiva (default)
  const hasBillingAddress =
    data.fiscal?.billingAddress?.street !== null && data.fiscal?.billingAddress?.street !== undefined;

  return {
    businessName: data.story?.businessName ?? data.fiscal?.businessName ?? '',
    legalName: data.fiscal?.legalName ?? '',
    taxId: data.fiscal?.taxId ?? '',
    entityType: data.fiscal?.entityType ?? '',
    legalRepresentativeName: data.fiscal?.legalRepresentativeName ?? '',
    foundedYear: data.location?.foundedYear ? String(data.location.foundedYear) : '',
    teamSize: mapTeamSizeFromApi(data.location?.teamSize),
    description: data.story?.description ?? '',
    tagline: data.story?.tagline ?? '',
    animalWelfare: data.story?.animalWelfare ?? '',
    productionPhilosophy: data.story?.productionPhilosophy ?? '',
    values: data.story?.values ?? [],
    categories: data.fiscal?.categories ?? [],
    phone: data.fiscal?.businessPhone ?? '',
    // Si aún no tiene web/Instagram propios, se parte de lo indicado en la solicitud de alta.
    website: data.story?.website ?? data.registration?.website ?? '',
    introVideoUrl: data.story?.introVideoUrl ?? '',
    instagram: data.story?.instagramHandle ?? data.registration?.instagram?.replace(/^@/, '') ?? '',
    street: data.location?.street ?? '',
    streetNumber: data.location?.streetNumber ?? '',
    streetComplement: data.location?.streetComplement ?? '',
    city: data.location?.city ?? '',
    province: data.location?.province ?? '',
    postalCode: data.location?.postalCode ?? '',
    billingAddressSameAsProduction: !hasBillingAddress,
    billingStreet: data.fiscal?.billingAddress?.street ?? '',
    billingStreetNumber: data.fiscal?.billingAddress?.streetNumber ?? '',
    billingStreetComplement: data.fiscal?.billingAddress?.streetComplement ?? '',
    billingCity: data.fiscal?.billingAddress?.city ?? '',
    billingProvince: data.fiscal?.billingAddress?.province ?? '',
    billingPostalCode: data.fiscal?.billingAddress?.postalCode ?? '',
    returnContactName: data.location?.returnAddress?.contactName ?? '',
    returnPhone: data.location?.returnAddress?.phone ?? '',
    returnStreet: data.location?.returnAddress?.street ?? '',
    returnStreetNumber: data.location?.returnAddress?.streetNumber ?? '',
    returnStreetComplement: data.location?.returnAddress?.streetComplement ?? '',
    returnCity: data.location?.returnAddress?.city ?? '',
    returnProvince: data.location?.returnAddress?.province ?? '',
    returnPostalCode: data.location?.returnAddress?.postalCode ?? '',
    returnNotes: data.location?.returnAddress?.notes ?? '',
    logo: logoUrl,
    banner: bannerUrl,
    logoKey: data.visual?.logoKey ?? null,
    bannerKey: data.visual?.bannerKey ?? null,
    teamPhotos: itemsFromApi(data.visual?.teamPhotos, (image) => resolveVisualUrl(image.url, image.key)),
    locationImages: itemsFromApi(data.visual?.locationImages, (image) => resolveVisualUrl(image.url, image.key)),
    galleryImages: itemsFromApi(data.visual?.galleryImages, (image) => resolveVisualUrl(image.url, image.key)),
  };
}

/** Campos de texto del formulario (sin imágenes) que se envían al guardar. Las galerías se añaden aparte. */
export function buildProfilePayload(form: BusinessFormState, initial: BusinessFormState): UpdateProducerProfilePayload {
  return {
    businessName: form.businessName.trim() || undefined,
    legalName: form.legalName.trim() || undefined,
    taxId: form.taxId.trim() || undefined,
    entityType: form.entityType || undefined,
    legalRepresentativeName: form.legalRepresentativeName.trim() || undefined,
    businessPhone: form.phone.trim() || undefined,
    street: form.street.trim() || undefined,
    streetNumber: form.streetNumber.trim() || undefined,
    streetComplement: form.streetComplement.trim() || undefined,
    city: form.city.trim() || undefined,
    province: form.province || undefined,
    postalCode: form.postalCode.trim() || undefined,
    foundedYear: form.foundedYear ? Number(form.foundedYear) : undefined,
    teamSize: form.teamSize || undefined,
    billingAddressSameAsProduction: form.billingAddressSameAsProduction,
    ...(!form.billingAddressSameAsProduction && {
      billingAddress: {
        street: form.billingStreet.trim(),
        streetNumber: form.billingStreetNumber.trim(),
        streetComplement: form.billingStreetComplement.trim() || undefined,
        city: form.billingCity.trim(),
        province: form.billingProvince,
        postalCode: form.billingPostalCode.trim(),
      },
    }),
    // Dirección de devoluciones (obligatoria, nunca se borra): si hay datos se envía entera; si está vacía no se envía nada.
    ...(hasReturnAddress(form)
      ? {
          returnAddress: {
            street: form.returnStreet.trim(),
            streetNumber: form.returnStreetNumber.trim(),
            streetComplement: form.returnStreetComplement.trim() || undefined,
            city: form.returnCity.trim(),
            province: form.returnProvince,
            postalCode: form.returnPostalCode.trim(),
            contactName: form.returnContactName.trim(),
            phone: form.returnPhone.trim() || undefined,
            notes: form.returnNotes.trim() || undefined,
          },
        }
      : {}),
    tagline: clearableText(form.tagline, initial.tagline),
    description: clearableText(form.description, initial.description),
    animalWelfare: clearableText(form.animalWelfare, initial.animalWelfare),
    productionPhilosophy: clearableText(form.productionPhilosophy, initial.productionPhilosophy),
    values: form.values.length > 0 ? form.values : initial.values.length > 0 ? [] : undefined,
    website: clearableText(form.website, initial.website),
    introVideoUrl: clearableText(form.introVideoUrl, initial.introVideoUrl),
    instagramHandle: clearableText(form.instagram, initial.instagram),
    categories: form.categories.length > 0 ? form.categories : undefined,
    ...(form.logoKey && { logoKey: form.logoKey }),
    ...(form.bannerKey && { bannerKey: form.bannerKey }),
  };
}

/** ¿Hay algún dato de la dirección de devoluciones? */
export function hasReturnAddress(f: BusinessFormState): boolean {
  return [f.returnContactName, f.returnStreet, f.returnStreetNumber, f.returnCity, f.returnProvince, f.returnPostalCode].some((v) => v.trim() !== '');
}

/** Errores por campo; vacío si todo es válido. */
export function validateBusinessForm(form: BusinessFormState, initial: BusinessFormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (form.website.trim() && !/^https?:\/\//i.test(form.website.trim())) {
    errors.website = 'Incluye una URL válida (http:// o https://)';
  }
  if (form.businessName.trim().length < 3) {
    errors.businessName = 'El nombre del negocio es obligatorio (mínimo 3 caracteres)';
  }
  if (form.description.trim() && form.description.trim().length < 50) {
    errors.description = 'Si añades una descripción, debe tener al menos 50 caracteres';
  }
  // Obligatorio (sin él la ficha queda pobre en el listado de productores y no se publica).
  if (form.tagline.trim().length < MIN_TAGLINE_LENGTH) {
    errors.tagline = `El eslogan es obligatorio: una frase que te defina (mínimo ${MIN_TAGLINE_LENGTH} caracteres)`;
  }
  // Solo se valida si el productor lo ha cambiado: un valor antiguo no debe bloquear otros cambios.
  const video = form.introVideoUrl.trim();
  if (video && video !== initial.introVideoUrl.trim() && !isValidVideoUrl(video)) {
    errors.introVideoUrl = 'Introduce un enlace válido de YouTube o Vimeo.';
  }
  // Obligatoria, pero sin bloquear otros cambios a quien aún no la ha indicado: se exige completa si ya la tenía o ha empezado a rellenarla.
  if (hasReturnAddress(form) || hasReturnAddress(initial)) {
    if (form.returnContactName.trim().length < 2) errors.returnContactName = 'Indica la persona o el nombre que figurará en el paquete';
    if (!form.returnStreet.trim()) errors.returnStreet = 'Indica la calle';
    if (!form.returnStreetNumber.trim()) errors.returnStreetNumber = 'Indica el número';
    if (form.returnCity.trim().length < 2) errors.returnCity = 'Indica la ciudad';
    if (!form.returnProvince) errors.returnProvince = 'Selecciona la provincia';
    if (!/^\d{5}$/.test(form.returnPostalCode.trim())) errors.returnPostalCode = 'El código postal debe tener 5 dígitos';
  }
  return errors;
}

// ─── Completitud ─────────────────────────────────────────────────────────────

export type SectionKey = 'identity' | 'contact' | 'location' | 'story' | 'categories' | 'visual';

export interface SectionStatus {
  isComplete: boolean;
  filledFields: number;
  totalFields: number;
  percent: number;
}

function section(fields: unknown[], isComplete: boolean): SectionStatus {
  const filled = fields.filter(Boolean).length;
  return {
    isComplete,
    filledFields: filled,
    totalFields: fields.length,
    percent: fields.length > 0 ? Math.round((filled / fields.length) * 100) : 0,
  };
}

export function calculateSectionCompleteness(form: BusinessFormState): Record<SectionKey, SectionStatus> {
  const identity = [form.businessName, form.legalName, form.taxId, form.entityType];
  const contact = [form.phone, form.website, form.instagram];
  const location = [form.street, form.city, form.province, form.postalCode];
  const story = [form.description, form.tagline, form.values.length > 0];
  const categories = [form.categories.length > 0];
  const visual = [form.logo, form.banner];
  return {
    identity: section(identity, identity.every(Boolean)),
    // El contacto cuenta como completo con cualquiera de sus tres vías.
    contact: section(contact, contact.some(Boolean)),
    location: section(location, location.every(Boolean)),
    story: section(story, story.every(Boolean)),
    categories: section(categories, categories.every(Boolean)),
    visual: section(visual, visual.every(Boolean)),
  };
}

export function summarizeCompleteness(sections: Record<SectionKey, SectionStatus>) {
  const list = Object.values(sections);
  return {
    totalPercent: list.length > 0 ? Math.round(list.reduce((sum, s) => sum + s.percent, 0) / list.length) : 0,
    completedSections: list.filter((s) => s.isComplete).length,
    totalSections: list.length,
  };
}
