/**
 * @component CampaignCard
 * @description Tarjeta compacta de una campaña publicitaria, pensada para móvil: nombre y estado en la primera línea, qué punto
 * y de qué tipo en la segunda, y las fechas o la puja en UNA línea cada una (sin rejillas de dos columnas con huecos sueltos).
 */

import { Trash2 } from 'lucide-react';
import { Badge, Button, Card } from '@arcediano/ux-library';
import { daysBetween, formatDay, formatEur } from '@/lib/ad-reservation-flow';
import type { Campaign, CampaignStatus } from '@/lib/api/campaigns';

export const STATUS_LABEL: Record<CampaignStatus, string> = {
  DRAFT: 'Borrador',
  PENDING_REVIEW: 'En revisión',
  ACTIVE: 'Activa',
  PAUSED: 'Pausada',
  ENDED: 'Finalizada',
  REJECTED: 'Rechazada',
};

export const STATUS_BADGE: Record<CampaignStatus, 'neutral' | 'warning' | 'success' | 'danger'> = {
  DRAFT: 'neutral',
  PENDING_REVIEW: 'warning',
  ACTIVE: 'success',
  PAUSED: 'neutral',
  ENDED: 'neutral',
  REJECTED: 'danger',
};

/** Nombres de los puntos (CPC antiguos y los 9 puntos CPD). */
export const PLACEMENT_LABELS: Record<string, string> = {
  'homepage-strip': 'Franja de inicio',
  'catalog-sidebar': 'Barra lateral de tienda',
  'catalog-inline': 'Dentro de tienda',
  'product-related': 'Productos relacionados',
  'homepage-promo-banner': 'Banner de la home',
  'homepage-producers-carousel': 'Carrusel de productores',
  'catalog-hero-banner': 'Cabecera del catálogo',
  'category-hero-banner': 'Cabecera de categoría',
  'producer-profile-hero-banner': 'Cabecera de perfil de productor',
  'territory-hero-banner': 'Cabecera de zona',
  'season-hero-banner': 'Cabecera de temporada',
  'producers-directory-banner': 'Banner del directorio de productores',
  'app-home-banner': 'Destacado de la app',
};

const money = (n: number) => formatEur(Math.round(n * 100));

/** «1 dic 2026 – 7 dic 2026 · 7 días». */
function periodOf(c: Campaign): string | null {
  if (!c.startsAt || !c.endsAt) return null;
  const s = c.startsAt.slice(0, 10);
  const e = c.endsAt.slice(0, 10);
  const days = daysBetween(s, e);
  return `${formatDay(s)} – ${formatDay(e)} · ${days} ${days === 1 ? 'día' : 'días'}`;
}

export interface CampaignCardProps {
  campaign: Campaign;
  onDelete?: (id: string) => void;
  deleting?: boolean;
}

export function CampaignCard({ campaign: c, onDelete, deleting }: CampaignCardProps) {
  const period = periodOf(c);
  const title = c.headline ?? (c.productSlug || 'Perfil de productor');
  const cpd = c.type === 'CPD';

  return (
    <Card padding="sm" data-testid="campaign-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-origen-bosque sm:text-base">{title}</h3>
          <p className="truncate text-xs text-text-subtle">
            {cpd ? 'Por días' : 'Por clic'} · {PLACEMENT_LABELS[c.placement] ?? c.placement}
          </p>
        </div>
        <Badge variant={STATUS_BADGE[c.status]} size="sm" className="shrink-0">
          {STATUS_LABEL[c.status]}
        </Badge>
      </div>

      <div className="mt-2.5 space-y-0.5 text-sm text-origen-oscuro">
        {cpd ? (
          <>
            {period && <p>{period}</p>}
            <p className="text-xs text-text-subtle">
              {c.pricePerDay ? `${money(c.pricePerDay)} / día` : ''}
              {c.paymentStatus === 'PAID' && c.amountPaidCents != null ? ` · Pagado ${formatEur(c.amountPaidCents)} (IVA incl.)` : ''}
            </p>
          </>
        ) : (
          <>
            <p>
              Puja {c.cpcBid ? money(c.cpcBid) : '—'} · Presupuesto {c.dailyBudget ? `${money(c.dailyBudget)} / día` : '—'}
            </p>
            {c.remainingBudget != null && <p className="text-xs text-text-subtle">Restante hoy {money(c.remainingBudget)}</p>}
          </>
        )}
      </div>

      {c.paymentStatus === 'REFUNDED' && (
        <p className="mt-2 text-xs text-text-subtle">Importe devuelto{c.rejectionReason ? `: ${c.rejectionReason}` : '.'}</p>
      )}
      {cpd && c.targetType === 'PRODUCER' && c.status === 'PENDING_REVIEW' && (
        <p className="mt-2 text-xs text-text-subtle">Promociona tu perfil: lo revisa una persona del equipo antes de publicarse.</p>
      )}

      {c.status === 'DRAFT' && onDelete && (
        <div className="mt-3 border-t border-border-subtle pt-3">
          <Button variant="destructive" size="sm" onClick={() => onDelete(c.id)} disabled={deleting} className="w-full sm:w-auto">
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Eliminar
          </Button>
        </div>
      )}
    </Card>
  );
}
