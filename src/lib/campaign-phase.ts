/**
 * @file campaign-phase.ts
 * @description Fase real de una campaña ante el comprador. El estado del servidor `ACTIVE` solo significa «aprobada»: si su periodo
 * contratado aún no ha empezado está PROGRAMADA (no se ve todavía) y si ya terminó está FINALIZADA, aunque el servidor no la haya cerrado.
 */

import { madridToday } from '@/lib/ad-reservation-flow';
import type { Campaign, CampaignStatus } from '@/lib/api/campaigns';

export type CampaignPhase = CampaignStatus | 'SCHEDULED';

export function campaignPhase(c: Pick<Campaign, 'status' | 'type' | 'startsAt' | 'endsAt'>, today: string = madridToday()): CampaignPhase {
  if (c.status === 'ACTIVE' && c.type === 'CPD' && c.startsAt) {
    const start = c.startsAt.slice(0, 10);
    const end = c.endsAt?.slice(0, 10);
    if (today < start) return 'SCHEDULED';
    if (end && today > end) return 'ENDED';
  }
  return c.status;
}

/** Sin ninguna acción posible: se agrupan en el historial y no engordan la lista principal. */
export const isHistoryPhase = (p: CampaignPhase): boolean => p === 'ENDED' || p === 'REJECTED';

export const PHASE_LABEL: Record<CampaignPhase, string> = {
  DRAFT: 'Borrador',
  PENDING_REVIEW: 'En revisión',
  SCHEDULED: 'Programada',
  ACTIVE: 'Activa',
  PAUSED: 'Pausada',
  ENDED: 'Finalizada',
  REJECTED: 'Rechazada',
};

export const PHASE_BADGE: Record<CampaignPhase, 'neutral' | 'warning' | 'success' | 'danger' | 'leaf'> = {
  DRAFT: 'neutral',
  PENDING_REVIEW: 'warning',
  SCHEDULED: 'leaf',
  ACTIVE: 'success',
  PAUSED: 'neutral',
  ENDED: 'neutral',
  REJECTED: 'danger',
};
