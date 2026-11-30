/**
 * @file ad-themes.ts
 * @description Temas de los banners con plantilla (layout SPLIT): fondo crema discreto con un patrón muy suave, doble reborde y cinta en
 * el color de acento del tema, para que la foto del producto sea lo que más se vea y el banner llame la atención sin chocar con la web.
 * Son estilos CSS (sin imagen por anuncio): coste cero. Espejo de los de la web (`origen-web/src/lib/ads/ad-themes.ts`) y de la lista del backend:
 * la vista previa debe verse igual que lo publicado.
 */

export type AdTheme = 'navidad' | 'verano' | 'otono' | 'primavera' | 'neutro';

export interface AdThemeStyle {
  label: string;
  /** `background` CSS (crema + patrón suave) */
  background: string;
  /** Color de acento: reborde, cinta, botón y etiquetas (contraste ≥ 4,5 con texto blanco) */
  accent: string;
  /** Muestra la cinta con el nombre del tema (el tema neutro no la lleva) */
  ribbon: boolean;
}

const dots = (c1: string, c2: string) =>
  `radial-gradient(circle at 12% 18%, ${c1} 0 2px, transparent 3px), radial-gradient(circle at 78% 30%, ${c2} 0 1.5px, transparent 3px), radial-gradient(circle at 36% 82%, ${c1} 0 1.5px, transparent 3px), radial-gradient(circle at 90% 78%, ${c2} 0 2px, transparent 3px)`;

export const AD_THEMES: Record<AdTheme, AdThemeStyle> = {
  navidad: { label: 'Navidad', background: `${dots('rgba(155,44,44,.16)', 'rgba(184,138,46,.30)')}, linear-gradient(135deg, #fffaf2 0%, #f6ecdc 100%)`, accent: '#9b2c2c', ribbon: true },
  verano: { label: 'Verano', background: `${dots('rgba(180,83,9,.14)', 'rgba(234,179,8,.28)')}, linear-gradient(135deg, #fffbea 0%, #fdf0c8 100%)`, accent: '#b45309', ribbon: true },
  otono: { label: 'Otoño', background: `${dots('rgba(154,74,31,.14)', 'rgba(194,120,50,.26)')}, linear-gradient(135deg, #fcf5ec 0%, #f4e4d1 100%)`, accent: '#9a4a1f', ribbon: true },
  primavera: { label: 'Primavera', background: `${dots('rgba(47,125,70,.14)', 'rgba(244,114,182,.22)')}, linear-gradient(135deg, #f8fcf6 0%, #e6f4e4 100%)`, accent: '#2f7d46', ribbon: true },
  neutro: { label: 'Neutro', background: 'linear-gradient(135deg, #fbfcfb 0%, #eef2ee 100%)', accent: '#1d5a43', ribbon: false },
};

export function themeStyle(theme: string | null | undefined): AdThemeStyle {
  return AD_THEMES[(theme as AdTheme) ?? 'neutro'] ?? AD_THEMES.neutro;
}

export const AD_THEME_LIST = Object.keys(AD_THEMES) as AdTheme[];
