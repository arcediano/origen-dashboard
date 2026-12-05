/**
 * Especificación única de la imagen de cabecera del perfil comercial.
 *
 * Se deriva del componente real de origen-web (`ProducerHero`: imagen `object-cover` a todo el ancho, con alturas
 * mínimas 560 / 620 / 700 / 760 px según el ancho de pantalla) y de la normalización del backend
 * (`origen-master-microservices/.../ai-assist/photo-file.ts`: BANNER_SIZE 2400×800, BANNER_RATIO 2–4, BANNER_MIN
 * 1600×600). Si cambia alguno de los tres, hay que cambiar los tres.
 */

export const BANNER_SPEC = {
  /** Tamaño al que el backend normaliza la cabecera (3:1). */
  recommended: { width: 2400, height: 800 },
  /** Mínimo para que no se vea borrosa en pantallas grandes. */
  min: { width: 1600, height: 600 },
  /** Proporciones horizontales admitidas sin ajustar (ancho / alto). */
  ratio: { min: 2, max: 4 },
  /** Formatos de archivo admitidos. */
  mimeTypes: ['image/jpeg', 'image/png', 'image/webp'] as const,
} as const;

export type HeroViewportId = 'desktop' | 'mobile';

/** Caja visible del hero público en cada dispositivo (ancho típico × alto mínimo del `ProducerHero`). */
export const HERO_VIEWPORTS: Record<HeroViewportId, { label: string; width: number; height: number }> = {
  desktop: { label: 'Escritorio', width: 1440, height: 700 },
  mobile: { label: 'Móvil', width: 390, height: 560 },
};

export interface HeroCrop {
  /** Parte del ancho de la foto que se ve (0–1). */
  visibleWidth: number;
  /** Parte del alto de la foto que se ve (0–1). */
  visibleHeight: number;
  /** Veces que se amplía la foto para cubrir el hero (>1 = pierde nitidez). */
  scale: number;
}

/** Cómo se ve una foto de `width`×`height` en el hero de un dispositivo (`object-fit: cover`, centrada). */
export function heroCrop(width: number, height: number, viewport: HeroViewportId): HeroCrop {
  const box = HERO_VIEWPORTS[viewport];
  const scale = Math.max(box.width / width, box.height / height);
  return {
    visibleWidth: Math.min(1, box.width / (width * scale)),
    visibleHeight: Math.min(1, box.height / (height * scale)),
    scale,
  };
}

export type BannerQuality = 'good' | 'crop' | 'blurry';

/** Resumen en claro por dispositivo: se ve bien, queda muy recortada (<35 % del ancho) o se ampliaría demasiado. */
export function bannerQuality(width: number, height: number, viewport: HeroViewportId): BannerQuality {
  const { scale, visibleWidth } = heroCrop(width, height, viewport);
  if (scale > 1.25) return 'blurry';
  if (visibleWidth < 0.35) return 'crop';
  return 'good';
}

export function describeBannerRequirement(): string {
  const { recommended, min } = BANNER_SPEC;
  return `Recomendado ${recommended.width}×${recommended.height} px (3:1) · mínimo ${min.width}×${min.height} px · JPG, PNG o WebP`;
}
