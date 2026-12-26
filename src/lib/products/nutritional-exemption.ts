import type { NutritionalExemption } from '@/types/product';

/**
 * Aguas de bebida envasadas (mineral, de manantial…): exentas de información nutricional e ingredientes
 * (Reglamento UE 1169/2011, anexo V). El sistema las identifica por el nombre; el productor no tiene que marcarlo.
 * Debe coincidir con `inferNutritionalExemption` del backend. «Agua de coco», «de rosas» o «de azahar» NO cuentan.
 */
const WATER_NAME_PATTERN = /\bagua(?:s)?\s+(?:mineral(?:es)?|de\s+manantial|de\s+bebida\s+envasada)\b/;

export function inferNutritionalExemption(name?: string | null): NutritionalExemption | null {
  if (!name) return null;
  const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return WATER_NAME_PATTERN.test(normalized) ? 'WATER' : null;
}
