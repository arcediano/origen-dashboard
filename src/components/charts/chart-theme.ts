/**
 * @file chart-theme.ts
 * @description Paleta y ajustes comunes de las gráficas del dashboard (tokens de Origen, sin colores sueltos).
 */

export const CHART_COLORS = {
  bosque: 'hsl(var(--bosque))',
  pino: 'hsl(var(--pino))',
  hoja: 'hsl(var(--hoja))',
  pradera: 'hsl(var(--pradera))',
  sol: 'hsl(var(--sol))',
  anterior: 'hsl(var(--data-anterior))',
  grid: 'hsl(var(--border-subtle))',
  axis: 'hsl(var(--text-subtle))',
} as const;

export const CHART_ANIMATION_MS = 700;
