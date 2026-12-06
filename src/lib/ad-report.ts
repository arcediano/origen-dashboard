/**
 * @file ad-report.ts
 * @description Cifras del informe de publicidad: formato de porcentajes/números y alturas de la serie diaria. Sin React ni red.
 */

export const REPORT_PERIODS = [7, 30, 90] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

/** CTR (0–1) como «3,4 %»; sin impresiones, «—» (no «0 %»: aún no hay nada que medir). */
export function formatCtr(ctr: number, impressions: number): string {
  if (impressions <= 0) return '—';
  const pct = ctr * 100;
  return `${new Intl.NumberFormat('es-ES', { maximumFractionDigits: pct < 10 ? 1 : 0 }).format(pct)} %`;
}

export function formatCount(n: number): string {
  return new Intl.NumberFormat('es-ES').format(n);
}

/** Alturas (0–100) de las barras de la serie; un día sin datos queda en 0 y el máximo en 100. */
export function barHeights(values: number[]): number[] {
  const max = Math.max(0, ...values);
  if (max === 0) return values.map(() => 0);
  return values.map((v) => (v <= 0 ? 0 : Math.max(4, Math.round((v / max) * 100))));
}

/** «3 dic» para la etiqueta de un día `AAAA-MM-DD`. */
export function shortDay(day: string): string {
  return new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(`${day}T00:00:00Z`));
}
