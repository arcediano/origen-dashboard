/**
 * @file profile-review.ts
 * @description Tipos de "Mejorar con IA" del perfil comercial ("Mi negocio",
 * petición del humano, 2026-11-08, ampliado a fotos 2026-11-09): revisión de
 * texto campo a campo y, opcionalmente, de hasta 3 fotos (la primera de cada
 * galería: equipo, entorno, proceso) -- nunca recreación completa del
 * perfil. Misma bolsa de créditos que la creación de producto asistida, y la
 * revisión completa (texto + fotos) cuesta 1 crédito en total, nunca 1 por
 * foto.
 */

export type ProfileReviewFieldKey =
  | 'tagline'
  | 'description'
  | 'productionPhilosophy'
  | 'animalWelfare';

export interface ProfileReviewFields {
  tagline?: string;
  description?: string;
  productionPhilosophy?: string;
  animalWelfare?: string;
}

export interface ProfileReviewSuggestion {
  field: ProfileReviewFieldKey;
  current: string;
  suggested: string;
  reason: string;
}

export type ProfilePhotoCollection = 'galleryImages' | 'locationImages' | 'teamPhotos';

/** Una foto candidata a mejorar: la primera foto activa y ya guardada de una galería no vacía. */
export interface ProfilePhotoCandidate {
  collection: ProfilePhotoCollection;
  /** Id de la imagen en la galería del formulario (para aplicar la sugerencia con `replaceWithFile`). */
  itemId: string;
  key: string;
  url: string;
}

export interface ProfilePhotoSuggestion {
  collection: ProfilePhotoCollection;
  key: string;
  /** Foto mejorada, como data URL lista para previsualizar y, si se acepta, convertir a `File`. */
  after: string;
}

export interface ProfileReviewResult {
  suggestions: ProfileReviewSuggestion[];
  photoSuggestions: ProfilePhotoSuggestion[];
}

export const PROFILE_REVIEW_FIELD_LABELS: Record<ProfileReviewFieldKey, string> = {
  tagline: 'Eslogan',
  description: 'Historia',
  productionPhilosophy: 'Filosofía de producción',
  animalWelfare: 'Bienestar animal',
};

export const PROFILE_PHOTO_COLLECTION_LABELS: Record<ProfilePhotoCollection, string> = {
  galleryImages: 'Proceso de elaboración',
  locationImages: 'Entorno y obrador',
  teamPhotos: 'Equipo',
};

/** Entrada de "Redactar mi perfil con IA" (desde cero): lo que el productor cuenta al asistente. */
export interface ProfileDraftAnswers {
  whatYouDo?: string;
  story?: string;
  howYouProduce?: string;
  values?: string;
  animals?: string;
}

export interface ProfileDraftPhoto {
  mediaType: 'image/jpeg';
  /** Base64 sin prefijo `data:`. */
  imageBase64: string;
}

export interface ProfileDraftInput {
  answers?: ProfileDraftAnswers;
  notes?: string;
  photos?: ProfileDraftPhoto[];
}

/** Preguntas guiadas: con 1 o 2 respuestas basta; ninguna es obligatoria por separado. */
export const PROFILE_DRAFT_QUESTIONS: {
  key: keyof ProfileDraftAnswers;
  label: string;
  placeholder: string;
}[] = [
  {
    key: 'whatYouDo',
    label: '¿Qué elaboras o cultivas?',
    placeholder: 'Ej.: Miel de azahar y de romero, y panales, de nuestras propias colmenas.',
  },
  {
    key: 'story',
    label: '¿Cuál es tu historia?',
    placeholder: 'Ej.: Empecé con 5 colmenas de mi abuelo en 1998; hoy somos una familia de tres.',
  },
  {
    key: 'howYouProduce',
    label: '¿Cómo lo haces?',
    placeholder: 'Ej.: Extraemos a mano, sin calentar ni mezclar, y envasamos en el día.',
  },
  {
    key: 'values',
    label: '¿Qué es importante para ti?',
    placeholder: 'Ej.: Respetar a las abejas, el entorno y la tradición de nuestro pueblo.',
  },
  {
    key: 'animals',
    label: '¿Tienes animales? ¿Cómo los cuidas? (solo si aplica)',
    placeholder: 'Ej.: Las ovejas pastan al aire libre todo el año.',
  },
];

export const PROFILE_DRAFT_MAX_PHOTOS = 3;

/** Ajustes rápidos de tono/longitud de un texto ya propuesto (no consumen créditos). */
export type RefineInstruction = 'SHORTER' | 'WARMER' | 'PROFESSIONAL' | 'SIMPLER';

export const REFINE_OPTIONS: { value: RefineInstruction; label: string }[] = [
  { value: 'SHORTER', label: 'Más corto' },
  { value: 'WARMER', label: 'Más cercano' },
  { value: 'PROFESSIONAL', label: 'Más profesional' },
  { value: 'SIMPLER', label: 'Más sencillo' },
];
