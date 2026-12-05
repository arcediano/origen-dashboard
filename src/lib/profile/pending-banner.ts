/**
 * Imágenes de cabecera creadas con IA que el productor aún no ha usado. Cada creación cuesta 1 crédito (la 2.ª es gratis con
 * el mismo token, válido 1 h): si el diálogo se cierra o se vuelve a montar, se perdía la imagen ya pagada. Se guardan en
 * memoria (no en disco: son ~0,5 MB cada una) mientras no se recargue la página y caducan con el token.
 */
export interface PendingBannerImage {
  dataUrl: string;
  width: number;
  height: number;
  token: string;
  attemptsLeft: number;
}

export interface PendingBanner {
  images: PendingBannerImage[];
  selected: number;
  description: string;
  savedAt: number;
}

/** Algo menos que la validez del token del backend (1 h), para no ofrecer una «segunda gratis» que ya no lo es. */
export const PENDING_BANNER_TTL_MS = 55 * 60 * 1000;

let pending: PendingBanner | null = null;

export function savePendingBanner(value: Omit<PendingBanner, 'savedAt'>, now = Date.now()): void {
  pending = value.images.length > 0 ? { ...value, savedAt: now } : null;
}

export function loadPendingBanner(now = Date.now()): PendingBanner | null {
  if (pending && now - pending.savedAt > PENDING_BANNER_TTL_MS) pending = null;
  return pending;
}

export function clearPendingBanner(): void {
  pending = null;
}
