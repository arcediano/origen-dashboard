import {
  IMAGE_QUALITY_PRESETS,
  buildImageAspectRatioError,
  buildImageResolutionError,
  getImageDimensions,
} from './image-quality';

import { bannerCropRejection, NOT_ADAPTABLE_MESSAGE } from '@/lib/profile/banner-photo';

export type BannerCheck = { ok: true } | { ok: false; message: string; adaptable: boolean };

/**
 * ¿Sirve esta imagen como cabecera del perfil? Debe ser panorámica (proporción 2:1–4:1) y de al menos 1600×600.
 * Si no sirve, devuelve el motivo en claro y si el asistente puede adaptarla (solo si el recorte a panorámica queda
 * bien: si no, no se ofrece gastar un crédito en un mal resultado). Si no se puede leer la imagen, la deja pasar.
 */
export async function checkBannerFile(file: File): Promise<BannerCheck> {
  const requirement = IMAGE_QUALITY_PRESETS.profileBanner;
  let dims;
  try {
    dims = await getImageDimensions(file);
  } catch {
    return { ok: true };
  }
  const ratioError = buildImageAspectRatioError(file.name, dims, requirement);
  if (ratioError) {
    const crop = bannerCropRejection(dims.width, dims.height);
    if (crop === 'NOT_ADAPTABLE') return { ok: false, message: NOT_ADAPTABLE_MESSAGE, adaptable: false };
    return {
      ok: false,
      message: ratioError.replace(' Recórtala y vuelve a subirla.', ''),
      adaptable: crop === null,
    };
  }
  if (dims.width < requirement.minDimensions.width || dims.height < requirement.minDimensions.height) {
    return { ok: false, message: buildImageResolutionError(file.name, dims, requirement), adaptable: false };
  }
  return { ok: true };
}
