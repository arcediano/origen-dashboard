/**
 * @component CampaignCard
 * @description Tarjeta compacta de una campaña publicitaria, pensada para móvil: nombre y estado en la primera línea, qué punto
 * y de qué tipo en la segunda, y las fechas o la puja en UNA línea cada una (sin rejillas de dos columnas con huecos sueltos).
 */

import { CalendarDays, MousePointerClick, Trash2 } from 'lucide-react';
import { Badge, Button, Card } from '@arcediano/ux-library';
import { daysBetween, formatDay, formatEur, madridToday } from '@/lib/ad-reservation-flow';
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

/** Avance de una campaña activa por días: «Día 3 de 7» (acotado al periodo contratado). */
function periodProgress(c: Campaign): { pct: number; label: string } | null {
  if (!c.startsAt || !c.endsAt) return null;
  const s = c.startsAt.slice(0, 10);
  const e = c.endsAt.slice(0, 10);
  const total = daysBetween(s, e);
  if (total <= 0) return null;
  const elapsed = Math.min(total, Math.max(0, daysBetween(s, madridToday())));
  return { pct: Math.round((elapsed / total) * 100), label: `Día ${elapsed} de ${total}` };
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
  const progress = cpd && c.status === 'ACTIVE' ? periodProgress(c) : null;

  return (
    <Card padding="md" className="!rounded-2xl" data-testid="campaign-card">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-origen-pastel shadow-subtle">
          {cpd ? <CalendarDays className="h-5 w-5 text-hoja-tinta" aria-hidden="true" /> : <MousePointerClick className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 truncate text-base font-semibold text-origen-bosque">{title}</h3>
            <Badge variant={STATUS_BADGE[c.status]} size="sm" className="shrink-0">
              {STATUS_LABEL[c.status]}
            </Badge>
          </div>
          <p className="truncate text-sm text-text-subtle">
            {cpd ? 'Por días' : 'Por clic'} · {PLACEMENT_LABELS[c.placement] ?? c.placement}
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-0.5 rounded-xl bg-origen-pastel/30 px-3 py-2.5 text-sm text-origen-oscuro">
        {cpd ? (
          <>
            {period && <p className="font-medium">{period}</p>}
            <p className="text-xs text-text-subtle">
              {c.pricePerDay ? `${money(c.pricePerDay)} / día` : ''}
              {c.paymentStatus === 'PAID' && c.amountPaidCents != null ? ` · Pagado ${formatEur(c.amountPaidCents)} (IVA incl.)` : ''}
            </p>
            {progress && (
              <div className="pt-1.5">
                <div className="h-1.5 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.pct} aria-label="Avance de la campaña">
                  <div className="h-full rounded-full bg-origen-pradera" style={{ width: `${progress.pct}%` }} />
                </div>
                <p className="mt-1 text-xs text-text-subtle">{progress.label}</p>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="font-medium">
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
