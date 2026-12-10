/**
 * @component CampaignRow
 * @description Fila compacta de una campaña del productor, en una sola línea en escritorio: miniatura, titular y punto, periodo,
 * coste y estado real (Programada / Activa / …). En móvil pasa a dos líneas. Muestra «Día X de N» solo si se está viendo ahora.
 */

import { Trash2 } from 'lucide-react';
import { Badge, Button } from '@arcediano/ux-library';
import { daysBetween, formatDay, formatEur, madridToday } from '@/lib/ad-reservation-flow';
import { PHASE_BADGE, PHASE_LABEL, campaignPhase } from '@/lib/campaign-phase';
import type { Campaign } from '@/lib/api/campaigns';
import { PLACEMENT_LABELS } from './CampaignCard';

const money = (n: number) => formatEur(Math.round(n * 100));

const short = (iso: string) => formatDay(iso.slice(0, 10)).replace(/ 20\d\d$/, '');

/** «10–24 dic · 16 d» o «10 dic · 1 d». */
function periodShort(c: Campaign): string {
  if (!c.startsAt) return '—';
  const s = c.startsAt.slice(0, 10);
  const e = (c.endsAt ?? c.startsAt).slice(0, 10);
  const days = daysBetween(s, e);
  const range = s === e ? short(s) : `${short(s)} – ${short(e)}`;
  return `${range} · ${days} d`;
}

function costOf(c: Campaign): string {
  if (c.type === 'CPC') return c.cpcBid ? `Puja ${money(c.cpcBid)}` : '—';
  if (c.paymentStatus === 'PAID' && c.amountPaidCents != null) return formatEur(c.amountPaidCents);
  return c.pricePerDay ? `${money(c.pricePerDay)} / día` : '—';
}

/** Lo único que el productor necesita saber además del estado. */
function hint(c: Campaign, phase: ReturnType<typeof campaignPhase>): string | null {
  if (c.paymentStatus === 'REFUNDED') return c.rejectionReason ? `Importe devuelto: ${c.rejectionReason}` : 'Importe devuelto';
  if (phase === 'REJECTED') return c.rejectionReason ? `No se publicó: ${c.rejectionReason}` : 'No se publicó';
  if (phase === 'PENDING_REVIEW') return 'Revisión del equipo antes de publicarse';
  if (phase === 'SCHEDULED' && c.startsAt) return `Se publicará el ${short(c.startsAt)}`;
  if (phase === 'ACTIVE' && c.type === 'CPD' && c.startsAt && c.endsAt) {
    const total = daysBetween(c.startsAt.slice(0, 10), c.endsAt.slice(0, 10));
    const day = Math.min(total, daysBetween(c.startsAt.slice(0, 10), madridToday()) + 1);
    return `Día ${day} de ${total}`;
  }
  if (phase === 'ACTIVE' && c.type === 'CPC' && c.remainingBudget != null) return `Restante hoy ${money(c.remainingBudget)}`;
  if (phase === 'DRAFT') return 'Reserva sin terminar';
  if (phase === 'PAUSED') return 'No se está mostrando';
  return null;
}

export function CampaignRow({ campaign: c, onDelete, deleting }: { campaign: Campaign; onDelete?: (id: string) => void; deleting?: boolean }) {
  const phase = campaignPhase(c);
  const title = c.headline ?? (c.productSlug || 'Perfil de productor');
  const note = hint(c, phase);

  return (
    <li
      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-border-subtle bg-surface-alt px-3 py-2 sm:flex-nowrap"
      data-testid="campaign-card"
    >
      <span className="h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-border-subtle bg-origen-pastel">
        {c.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- imagen ya subida (URL de S3/CDN)
          <img src={c.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
      </span>

      <span className="min-w-0 flex-1 basis-40">
        <span className="block truncate text-sm font-semibold text-origen-bosque">{title}</span>
        <span className="block truncate text-xs text-text-subtle">
          {c.type === 'CPD' ? 'Por días' : 'Por clic'} · {PLACEMENT_LABELS[c.placement] ?? c.placement}
          {note ? ` · ${note}` : ''}
        </span>
      </span>

      <span className="hidden shrink-0 whitespace-nowrap text-sm text-origen-oscuro md:block">{c.type === 'CPD' ? periodShort(c) : ''}</span>
      <span className="hidden shrink-0 whitespace-nowrap text-sm text-origen-oscuro lg:block">{costOf(c)}</span>

      <Badge variant={PHASE_BADGE[phase]} size="sm" className="shrink-0 whitespace-nowrap">{PHASE_LABEL[phase]}</Badge>

      {c.status === 'DRAFT' && onDelete && (
        <Button variant="ghost" size="sm" onClick={() => onDelete(c.id)} disabled={deleting} aria-label="Eliminar borrador" className="!w-auto shrink-0">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
