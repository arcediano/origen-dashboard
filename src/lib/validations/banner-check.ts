import {
  IMAGE_QUALITY_PRESETS,
  buildImageAspectRatioError,
  buildImageResolutionError,
  getImageDimensions,
} from './image-quality';

export type BannerCheck = { ok: true } | { ok: false; message: string };

/**
 * ¿Sirve esta imagen como cabecera del perfil? Debe ser panorámica (proporción 2:1–4:1) y de al menos 1600×600.
 * Si no sirve, devuelve el motivo en claro para enseñarlo (y ofrecer «Adaptar con IA»). Si no se puede leer la
 * imagen, la deja pasar: ya fallará la subida con su propio mensaje.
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
  if (ratioError) return { ok: false, message: ratioError.replace(' Recórtala y vuelve a subirla.', '') };
  if (dims.width < requirement.minDimensions.width || dims.height < requirement.minDimensions.height) {
    return { ok: false, message: buildImageResolutionError(file.name, dims, requirement) };
  }
  return { ok: true };
}
