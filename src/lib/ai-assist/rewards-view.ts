/**
 * Lógica de presentación de la pantalla «Créditos y Rewards»: porcentaje hacia el próximo premio, nodos del camino y
 * etiquetas de los movimientos. Pura (sin React) para poder probarla.
 */
import type { CreditEntry, RewardsProgress } from './ai-credits';

export type PathNodeState = 'reached' | 'next' | 'locked';

export interface PathNode {
  key: string;
  /** «1.ª venta», «250 €»… */
  label: string;
  credits: number;
  state: PathNodeState;
}

const eurFormat = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' });
export const formatEuros = (cents: number): string => eurFormat.format(cents / 100);

/** Porcentaje (0–100, entero) de ventas respecto al umbral del próximo premio. */
export function percentToNext(progress: Pick<RewardsProgress, 'netSalesCents' | 'next'>): number {
  const { netSalesCents, next } = progress;
  if (next.thresholdCents <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((netSalesCents / next.thresholdCents) * 100)));
}

/** Camino de premios: primera venta + hitos; el primero no alcanzado es «el siguiente». */
export function buildPath(progress: RewardsProgress): PathNode[] {
  const raw: { key: string; label: string; credits: number; reached: boolean }[] = [];
  if (progress.firstSale) raw.push({ key: 'FIRST_SALE', label: '1.ª venta', credits: progress.firstSale.credits, reached: progress.firstSale.reached });
  for (const m of progress.milestones ?? []) raw.push({ key: m.code, label: formatEuros(m.thresholdCents), credits: m.credits, reached: m.reached });
  let nextAssigned = false;
  return raw.map((n) => {
    if (n.reached) return { key: n.key, label: n.label, credits: n.credits, state: 'reached' as const };
    if (!nextAssigned) {
      nextAssigned = true;
      return { key: n.key, label: n.label, credits: n.credits, state: 'next' as const };
    }
    return { key: n.key, label: n.label, credits: n.credits, state: 'locked' as const };
  });
}

const MOVEMENT_LABELS: Record<string, string> = {
  PURCHASE: 'Compra de créditos',
  AI_USAGE: 'Asistente de IA',
  AD_CPD_RESERVATION: 'Reserva de publicidad',
  AD_CPD_REFUND: 'Devolución de publicidad',
  REWARD: 'Premio de Origen Rewards',
  WELCOME: 'Créditos de bienvenida',
  OPENING_BALANCE: 'Saldo inicial',
};

export const movementLabel = (type: string): string => MOVEMENT_LABELS[type] ?? 'Movimiento de créditos';

/** «+3» / «−1» (con el signo menos tipográfico). */
export const formatSigned = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

export type { CreditEntry };
