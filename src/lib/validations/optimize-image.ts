/**
 * Reduce en el navegador una foto pesada antes de subirla: lado largo máximo y recompresión. Una foto de móvil (4000×3000, 6-8 MB)
 * pasa a ~1 MB sin diferencia visible a los tamaños en que se muestra (≤ 900 px de ancho). Así el productor no se topa con
 * «pesa demasiado» y la tienda carga más rápido. No toca GIF (animación) ni imágenes que ya son ligeras.
 */

export const OPTIMIZE_MAX_EDGE = 2400;
const OPTIMIZE_MIN_BYTES = 1.5 * 1024 * 1024;
const QUALITY = 0.85;

export async function optimizeImageFile(file: File, maxEdge = OPTIMIZE_MAX_EDGE): Promise<File> {
  if (typeof document === 'undefined' || !file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const longEdge = Math.max(bitmap.width, bitmap.height);
    const heavy = file.size > OPTIMIZE_MIN_BYTES;
    if (longEdge <= maxEdge && !heavy) {
      bitmap.close?.();
      return file;
    }
    const scale = Math.min(1, maxEdge / longEdge);
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close?.();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    // PNG con transparencia se conserva como WebP (mantiene el alfa); el resto, JPEG.
    const type = file.type === 'image/png' || file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
    if (!blob || blob.size >= file.size) return file;
    const ext = type === 'image/webp' ? 'webp' : 'jpg';
    const base = file.name.replace(/\.[^.]+$/, '');
    return new File([blob], `${base}.${ext}`, { type, lastModified: Date.now() });
  } catch {
    return file;
  }
}
