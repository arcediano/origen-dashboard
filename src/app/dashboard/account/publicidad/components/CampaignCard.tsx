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
  const note = statusNote(c);
  const paid = c.paymentStatus === 'PAID' && c.amountPaidCents != null;

  return (
    <Card padding="md" className="!rounded-2xl" data-testid="campaign-card">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch sm:gap-5">
        {/* Miniatura del banner: lo que verá el comprador. Con imagen, apaisada (3:1) a ancho completo en móvil; sin imagen no
            se reserva un bloque vacío en móvil (solo un icono junto al título) y en escritorio queda el recuadro lateral. */}
        <div className={`${c.imageUrl ? 'aspect-[3/1] sm:aspect-auto' : 'hidden sm:block'} w-full shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-origen-pastel sm:min-h-28 sm:w-44 lg:w-52`}>
          {c.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- imagen ya subida (URL de S3/CDN)
            <img src={c.imageUrl} alt={`Banner de ${title}`} className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full min-h-28 w-full items-center justify-center">
              {cpd ? <CalendarDays className="h-8 w-8 text-hoja-tinta" aria-hidden="true" /> : <MousePointerClick className="h-8 w-8 text-hoja-tinta" aria-hidden="true" />}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              {!c.imageUrl && (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-origen-pastel sm:hidden" aria-hidden="true">
                  {cpd ? <CalendarDays className="h-5 w-5 text-hoja-tinta" /> : <MousePointerClick className="h-5 w-5 text-hoja-tinta" />}
                </span>
              )}
              <div className="min-w-0">
              <h3 className="truncate text-base font-semibold text-origen-bosque sm:text-lg">{title}</h3>
              <p className="truncate text-sm text-text-subtle">
                {cpd ? 'Por días' : 'Por clic'} · {PLACEMENT_LABELS[c.placement] ?? c.placement}
              </p>
              </div>
            </div>
            <Badge variant={STATUS_BADGE[c.status]} size="sm" className="shrink-0">
              {STATUS_LABEL[c.status]}
            </Badge>
          </div>

          {cpd ? (
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Fact label="Periodo" value={period ?? '—'} />
              <Fact label="Precio" value={`${c.pricePerDay ? `${money(c.pricePerDay)} / día` : '—'}${paid ? ` · Pagado ${formatEur(c.amountPaidCents as number)} (IVA incl.)` : ''}`} />
            </dl>
          ) : (
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Fact label="Puja y presupuesto" value={`Puja ${c.cpcBid ? money(c.cpcBid) : '—'} · Presupuesto ${c.dailyBudget ? `${money(c.dailyBudget)} / día` : '—'}`} />
              <Fact label="Hoy" value={c.remainingBudget != null ? `Restante hoy ${money(c.remainingBudget)}` : '—'} />
            </dl>
          )}

          {progress && (
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-origen-pastel" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.pct} aria-label="Avance de la campaña">
                <div className="h-full rounded-full bg-origen-hoja" style={{ width: `${progress.pct}%` }} />
              </div>
              <p className="mt-1 text-xs text-text-subtle">{progress.label}</p>
            </div>
          )}

          {note && <p className="text-sm text-text-subtle">{note}</p>}

          {c.status === 'DRAFT' && onDelete && (
            <div className="border-t border-border-subtle pt-3">
              <Button variant="destructive" size="sm" onClick={() => onDelete(c.id)} disabled={deleting} className="w-full sm:w-auto">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Eliminar
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-text-subtle">{label}</dt>
      <dd className="font-medium text-origen-oscuro">{value}</dd>
    </div>
  );
}

/** Qué le pasa ahora a la campaña y qué puede esperar el productor. */
function statusNote(c: Campaign): string | null {
  if (c.paymentStatus === 'REFUNDED') return `Importe devuelto${c.rejectionReason ? `: ${c.rejectionReason}` : '.'}`;
  if (c.status === 'REJECTED') return c.rejectionReason ? `No se publicó: ${c.rejectionReason}` : 'No se publicó. Revisa el banner y reserva de nuevo.';
  if (c.status === 'PENDING_REVIEW') {
    return c.type === 'CPD' && c.targetType === 'PRODUCER'
      ? 'Promociona tu perfil: lo revisa una persona del equipo antes de publicarse.'
      : 'Una persona del equipo revisa tu banner antes de publicarlo.';
  }
  if (c.status === 'ACTIVE') return 'Se está mostrando ahora a los compradores.';
  if (c.status === 'DRAFT') return 'Reserva sin terminar: completa el pago para publicarla.';
  if (c.status === 'PAUSED') return 'Pausada: no se está mostrando.';
  return null;
}
