/**
 * ¿La foto tiene fondo blanco de estudio? Muestrea el borde de la imagen (reducida a 48×48): casi todos los píxeles
 * del marco deben ser muy claros y neutros. Devuelve `null` si no se puede comprobar (imagen remota sin CORS, sin
 * canvas…): en ese caso no se bloquea y decide la validación del servidor.
 */
export const WHITE_MIN_CHANNEL = 225;
export const WHITE_MAX_SPREAD = 22;
export const WHITE_MIN_SHARE = 0.9;

/** Píxeles RGBA de una imagen cuadrada de `size`×`size`: ¿el marco exterior es blanco? */
export function isWhiteBorder(data: ArrayLike<number>, size: number): boolean {
  let total = 0;
  let white = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (x > 1 && x < size - 2 && y > 1 && y < size - 2) continue;
      const i = (y * size + x) * 4;
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      total++;
      if (Math.min(r, g, b) >= WHITE_MIN_CHANNEL && Math.max(r, g, b) - Math.min(r, g, b) <= WHITE_MAX_SPREAD) white++;
    }
  }
  return total > 0 && white / total >= WHITE_MIN_SHARE;
}

export async function hasWhiteStudioBackground(source: Blob | string): Promise<boolean | null> {
  const SIZE = 48;
  let objectUrl: string | null = null;
  try {
    const src = typeof source === 'string' ? source : (objectUrl = URL.createObjectURL(source));
    const img = new Image();
    if (typeof source === 'string' && !src.startsWith('blob:') && !src.startsWith('data:')) img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('load'));
      img.src = src;
    });
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.drawImage(img, 0, 0, SIZE, SIZE);
    return isWhiteBorder(ctx.getImageData(0, 0, SIZE, SIZE).data, SIZE);
  } catch {
    return null;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export const MAIN_PHOTO_WHITE_ERROR =
  'La foto principal debe ser de estudio con fondo blanco. Súbela como foto secundaria o usa otra con fondo blanco.';
