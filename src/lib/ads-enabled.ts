/**
 * Interruptor de la publicidad en el panel (decisión del humano, 2026-12-12: aparcada en la primera fase de lanzamiento).
 * Es el espejo de `ADS_ENABLED` del servidor: allí no se sirve ni se contrata publicidad; aquí se ocultan el menú, las pantallas y
 * los textos que hablan de ella. Se activa con `NEXT_PUBLIC_ADS_ENABLED=true` (variable de compilación: requiere nuevo despliegue).
 */
export const ADS_ENABLED = process.env.NEXT_PUBLIC_ADS_ENABLED === 'true';
