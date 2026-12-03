/**
 * @file origin-documents.ts
 * @description Documentos que Origen emite (o emitirá) al productor, unificados en una sola lista para «Facturas de Origen»:
 * comisión mensual, rectificativas de comisión, publicidad y compras de créditos de IA. Sin React ni red.
 */

import type { AdInvoiceItem, AiCreditInvoiceItem, CommissionCreditNoteItem, CommissionInvoiceItem } from '@/lib/api/orders';
import type { AiCreditPurchaseItem } from '@/lib/api/ai-assist';

export type OriginDocType = 'commission' | 'credit-note' | 'advertising' | 'ai-credits';

export const ORIGIN_DOC_TYPE_LABEL: Record<OriginDocType, string> = {
  commission: 'Comisión',
  'credit-note': 'Rectificativa',
  advertising: 'Publicidad',
  'ai-credits': 'Créditos de IA',
};

export interface OriginDocument {
  key: string;
  type: OriginDocType;
  /** Nº de factura; las compras de créditos de IA aún no tienen */
  number: string | null;
  title: string;
  detail: string;
  /** ISO; null en una factura de comisión en borrador */
  date: string | null;
  total: number;
  /** Ruta de descarga; null si el documento aún no existe como factura */
  downloadUrl: string | null;
}

export interface OriginDocFilters {
  search: string;
  types: OriginDocType[];
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_FILTERS: OriginDocFilters = { search: '', types: [], dateFrom: '', dateTo: '' };

export type OriginDocSort = 'newest' | 'oldest' | 'amount-desc' | 'amount-asc';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** «2026-11» → «noviembre 2026». */
export function periodLabel(period: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  return m && MONTHS[Number(m[2]) - 1] ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : period;
}

export function fromCommissionInvoice(i: CommissionInvoiceItem): OriginDocument {
  return {
    key: `commission-${i.id}`,
    type: 'commission',
    number: i.invoiceNumber,
    title: `Comisión de ${periodLabel(i.period)}`,
    detail: `${i.orderCount} ${i.orderCount === 1 ? 'pedido' : 'pedidos'}`,
    date: i.issuedAt,
    total: i.total,
    downloadUrl: i.status === 'draft' ? null : `/api/v1/orders/seller/commission-invoices/${i.id}/download`,
  };
}

export function fromCreditNote(n: CommissionCreditNoteItem): OriginDocument {
  return {
    key: `credit-note-${n.id}`,
    type: 'credit-note',
    number: n.creditNoteNumber,
    title: `Rectificativa de comisión · Pedido ${n.orderNumber}`,
    detail: `Rectifica ${n.originalInvoiceNumber}`,
    date: n.issuedAt,
    total: n.total,
    downloadUrl: `/api/v1/orders/seller/commission-credit-notes/${n.id}/download`,
  };
}

export function fromAdInvoice(a: AdInvoiceItem, downloadPath: (kind: AdInvoiceItem['kind'], id: string) => string): OriginDocument {
  const credit = a.kind === 'credit-note';
  return {
    key: `ad-${a.kind}-${a.id}`,
    type: credit ? 'credit-note' : 'advertising',
    number: a.number,
    title: credit ? 'Rectificativa de publicidad' : a.description,
    detail: credit ? `Rectifica ${a.originalNumber ?? ''}`.trim() : a.periodLabel,
    date: a.issuedAt,
    total: a.total,
    downloadUrl: downloadPath(a.kind, a.id),
  };
}

const aiCreditsTitle = (credits: number) => `${credits} ${credits === 1 ? 'crédito' : 'créditos'} del asistente de IA`;

export function fromAiCreditInvoice(i: AiCreditInvoiceItem, downloadPath: (id: string) => string): OriginDocument {
  return {
    key: `ai-${i.purchaseId}`,
    type: 'ai-credits',
    number: i.number,
    title: aiCreditsTitle(i.credits),
    detail: 'IVA incluido',
    date: i.issuedAt,
    total: i.total,
    downloadUrl: downloadPath(i.id),
  };
}

/** Compra confirmada cuya factura aún no se ha emitido (se genera en minutos o en el reintento diario). */
export function fromAiPurchase(p: AiCreditPurchaseItem): OriginDocument {
  return {
    key: `ai-${p.id}`,
    type: 'ai-credits',
    number: null,
    title: aiCreditsTitle(p.credits),
    detail: 'IVA incluido · factura en preparación',
    date: p.createdAt,
    total: p.amountCents / 100,
    downloadUrl: null,
  };
}

/** Facturas emitidas + compras sin factura todavía (sin duplicar la compra que ya tiene la suya). */
export function mergeAiCreditDocuments(invoices: OriginDocument[], purchases: OriginDocument[]): OriginDocument[] {
  const invoiced = new Set(invoices.map((d) => d.key));
  return [...invoices, ...purchases.filter((p) => !invoiced.has(p.key))];
}

export function filterDocuments(docs: OriginDocument[], f: OriginDocFilters): OriginDocument[] {
  const q = f.search.trim().toLowerCase();
  return docs.filter((d) => {
    if (f.types.length > 0 && !f.types.includes(d.type)) return false;
    if (q && !`${d.number ?? ''} ${d.title} ${d.detail}`.toLowerCase().includes(q)) return false;
    const day = d.date?.slice(0, 10) ?? '';
    if (f.dateFrom && (!day || day < f.dateFrom)) return false;
    if (f.dateTo && (!day || day > f.dateTo)) return false;
    return true;
  });
}

export function sortDocuments(docs: OriginDocument[], sort: OriginDocSort): OriginDocument[] {
  const time = (d: OriginDocument) => (d.date ? Date.parse(d.date) : 0);
  const by: Record<OriginDocSort, (a: OriginDocument, b: OriginDocument) => number> = {
    newest: (a, b) => time(b) - time(a),
    oldest: (a, b) => time(a) - time(b),
    'amount-desc': (a, b) => b.total - a.total,
    'amount-asc': (a, b) => a.total - b.total,
  };
  return [...docs].sort(by[sort]);
}

export function activeFilterCount(f: OriginDocFilters): number {
  return (f.types.length > 0 ? 1 : 0) + (f.dateFrom ? 1 : 0) + (f.dateTo ? 1 : 0);
}
