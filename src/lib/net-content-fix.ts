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
