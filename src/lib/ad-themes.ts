/**
 * @file ad-themes.ts
 * @description Fondos temáticos del banner con plantilla (foto entera + fondo con la paleta de Origen). Espejo de los de la web
 * (`origen-web/src/lib/ads/ad-themes.ts`) y de la lista del backend: la vista previa debe verse igual que lo publicado.
 */

export type AdTheme = 'navidad' | 'verano' | 'otono' | 'primavera' | 'neutro';

export interface AdThemeStyle {
  label: string;
  background: string;
  /** Texto claro sobre el fondo (si no, oscuro) */
  light: boolean;
}

export const AD_THEMES: Record<AdTheme, AdThemeStyle> = {
  navidad: {
    label: 'Navidad',
    background:
      'radial-gradient(circle at 18% 22%, rgba(255,255,255,.14) 0 2px, transparent 3px), radial-gradient(circle at 72% 68%, rgba(255,255,255,.12) 0 2px, transparent 3px), radial-gradient(circle at 44% 84%, rgba(255,255,255,.10) 0 1.5px, transparent 3px), linear-gradient(135deg, #12392b 0%, #1d5a43 60%, #8a2a2a 140%)',
    light: true,
  },
  verano: { label: 'Verano', background: 'linear-gradient(135deg, #f6d36b 0%, #f2a65a 100%)', light: false },
  otono: { label: 'Otoño', background: 'linear-gradient(135deg, #8a4b24 0%, #c4743a 100%)', light: true },
  primavera: { label: 'Primavera', background: 'linear-gradient(135deg, #d6efdc 0%, #9fd6ae 100%)', light: false },
  neutro: { label: 'Neutro', background: 'linear-gradient(135deg, #f1f6f2 0%, #dfeae2 100%)', light: false },
};

export const AD_THEME_LIST = Object.keys(AD_THEMES) as AdTheme[];

export function themeStyle(theme: string | null | undefined): AdThemeStyle {
  return AD_THEMES[(theme as AdTheme) ?? 'neutro'] ?? AD_THEMES.neutro;
}
