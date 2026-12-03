import { NET_CONTENT_UNIT_LABELS, type NetContentUnit } from '@/types/product';

const RE = /^(\d{1,6}(?:[.,]\d{1,3})?)\s*(g|kg|ml|l|ud)$/i;

/** «12 ud» → { netContent: 12, netContentUnit: 'ud' }; null si no es un formato válido. */
export function parseNetContentFix(text: string): { netContent: number; netContentUnit: NetContentUnit } | null {
  const m = RE.exec(text.trim());
  if (!m) return null;
  const netContent = parseFloat(m[1].replace(',', '.'));
  if (!(netContent > 0)) return null;
  return { netContent, netContentUnit: m[2].toLowerCase() as NetContentUnit };
}

/** «12 ud» → «12 unidades» (texto para el productor). */
export function formatNetContent(netContent?: number, unit?: NetContentUnit): string {
  if (netContent == null) return '';
  const n = String(netContent).replace('.', ',');
  return `${n} ${NET_CONTENT_UNIT_LABELS[unit ?? 'ud']}`;
}

/**
 * Qué es «1 unidad» de stock cuando el producto se vende en un formato (docena, pack de 6, tarro de 500 g…): cada unidad
 * de stock es UNA unidad a la venta, es decir, un formato completo, no cada pieza suelta. `null` si el formato no aporta
 * nada (sin formato o 1 unidad).
 */
export function stockUnitInfo(netContent?: number, unit?: NetContentUnit): { plural: string; one: string } | null {
  if (!netContent || netContent <= 0) return null;
  const u = unit ?? 'ud';
  if (u === 'ud') {
    if (netContent === 1) return null;
    if (netContent === 12) return { plural: 'docenas', one: '1 docena (12 unidades)' };
    if (netContent === 6) return { plural: 'medias docenas', one: '1 media docena (6 unidades)' };
    return { plural: `packs de ${netContent} unidades`, one: `1 pack de ${netContent} unidades` };
  }
  const amount = formatNetContent(netContent, u);
  return { plural: `envases de ${amount}`, one: `1 envase de ${amount}` };
}
