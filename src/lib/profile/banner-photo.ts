import { IMAGE_QUALITY_PRESETS, getImageDimensions } from '@/lib/validations/image-quality';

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
  const crop = bannerCropRejection(dims.width, dims.height);
  if (crop === 'NOT_ADAPTABLE') return { kind: 'error', message: NOT_ADAPTABLE_MESSAGE };
  if (crop === 'TOO_SMALL') {
    return {
      kind: 'error',
      message: `La foto es demasiado pequeña (${dims.width}×${dims.height} px): al recortarla a panorámica necesitamos al menos ${minDimensions.width} px de ancho.`,
    };
  }
  return { kind: 'adjust', ...dims };
}

/** Parte mínima de la foto que debe conservarse al recortarla a panorámica (mismo criterio que el backend). */
export const BANNER_CROP_MIN_KEPT = 0.4;

export const NOT_ADAPTABLE_MESSAGE =
  'Esta foto no es lo bastante horizontal: para la cabecera panorámica habría que recortar más de la mitad y quedaría mal. Elige una foto apaisada o crea una cabecera con IA.';

/** ¿Una foto no panorámica queda bien al recortarla a 3:1? null = sí. */
export function bannerCropRejection(width: number, height: number): 'TOO_SMALL' | 'NOT_ADAPTABLE' | null {
  const target = 3;
  const ratio = width / height;
  const kept = ratio < target ? ratio / target : target / ratio;
  if (kept < BANNER_CROP_MIN_KEPT) return 'NOT_ADAPTABLE';
  const cropWidth = ratio < target ? width : height * target;
  return cropWidth < IMAGE_QUALITY_PRESETS.profileBanner.minDimensions.width ? 'TOO_SMALL' : null;
}
