import { IMAGE_QUALITY_PRESETS, getImageDimensions } from '@/lib/validations/image-quality';

/** Lado menor mínimo para poder ajustar una foto que no es horizontal (por debajo saldría borrosa). */
export const BANNER_ADJUSTABLE_MIN_SIDE = 600;

export type BannerPhotoVerdict =
  /** Ya es horizontal y suficientemente grande: se usa tal cual. */
  | { kind: 'ok'; width: number; height: number }
  /** No es horizontal, pero el asistente puede ajustarla sin deformarla (incluido en el paquete). */
  | { kind: 'adjust'; width: number; height: number }
  /** No sirve: ilegible o demasiado pequeña. */
  | { kind: 'error'; message: string };

/**
 * Evalúa la foto de cabecera que elige el productor al crear su perfil con el asistente. La cabecera se muestra siempre
 * en horizontal (perfil y secciones de publicidad): proporción 2:1–4:1 y mínimo 1600×600. Una foto que no es
 * horizontal se acepta si es lo bastante grande, y el asistente la deja en formato como parte del paquete.
 */
export async function assessBannerPhoto(file: File): Promise<BannerPhotoVerdict> {
  const { aspectRatio, minDimensions } = IMAGE_QUALITY_PRESETS.profileBanner;
  let dims;
  try {
    dims = await getImageDimensions(file);
  } catch {
    return { kind: 'error', message: 'No hemos podido leer la foto. Prueba con otra (JPG, PNG o WebP).' };
  }
  const ratio = dims.width / dims.height;
  const horizontal = ratio >= aspectRatio.min && ratio <= aspectRatio.max;
  if (horizontal) {
    if (dims.width < minDimensions.width || dims.height < minDimensions.height) {
      return {
        kind: 'error',
        message: `La foto es horizontal pero pequeña (${dims.width}×${dims.height} px): necesitamos al menos ${minDimensions.width}×${minDimensions.height} px para que no se vea borrosa.`,
      };
    }
    return { kind: 'ok', ...dims };
  }
  if (Math.min(dims.width, dims.height) < BANNER_ADJUSTABLE_MIN_SIDE) {
    return {
      kind: 'error',
      message: `La foto es demasiado pequeña (${dims.width}×${dims.height} px): necesitamos al menos ${BANNER_ADJUSTABLE_MIN_SIDE} px en su lado menor.`,
    };
  }
  return { kind: 'adjust', ...dims };
}
