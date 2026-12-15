/**
 * @component SponsoredPreview
 * @description Vista previa fiel de los formatos que la web pinta hoy para un productor destacado: tarjeta de productor (carrusel de la
 * home y listado de productores) y destacado editorial (home). Misma composición que `SponsoredProducerCard` / `SponsoredEditorial` de
 * origen-web: la foto elegida llena su espacio (recortada, como en la web) y el logo, nombre y ciudad salen del perfil.
 */

'use client';

import { BadgeCheck, ImageIcon, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PreviewDevice } from './AdBannerPreview';

/** Puntos cuyo anuncio de productor se pinta como tarjeta de productor y como destacado editorial en la web. */
export const PRODUCER_CARD_PLACEMENTS = ['homepage-producers-carousel', 'producers-directory-banner'] as const;
export const EDITORIAL_PLACEMENTS = ['homepage-promo-banner'] as const;

interface Props {
  kind: 'card' | 'editorial';
  device: PreviewDevice;
  imageUrl: string | null;
  collage?: string[] | null;
  headline: string;
  tagline: string;
  ctaText: string;
  producer: { name: string; logoUrl: string | null; city: string | null };
  wide?: boolean;
}

const Tag = ({ className }: { className?: string }) => (
  <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide', className)}>Publicidad</span>
);

function Photo({ url, collage }: { url: string | null; collage?: string[] | null }) {
  const tops = collage ?? [];
  if (tops.length >= 2) {
    return (
      <span className="grid h-full w-full grid-cols-3 grid-rows-2 gap-0.5 bg-surface-alt" data-testid="preview-collage">
        {tops.slice(0, 3).map((u, i) => (
          <span key={u} className={cn('relative block overflow-hidden', i === 0 ? 'col-span-2 row-span-2' : tops.length === 2 ? 'col-span-1 row-span-2' : 'col-span-1')}>
            {/* eslint-disable-next-line @next/next/no-img-element -- fotos ya subidas */}
            <img src={u} alt="" className="absolute inset-0 h-full w-full object-cover" />
          </span>
        ))}
      </span>
    );
  }
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- foto ya subida
    return <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" data-testid="preview-photo" />;
  }
  return (
    <span className="flex h-full w-full items-center justify-center text-text-subtle"><ImageIcon className="h-8 w-8" aria-hidden="true" /></span>
  );
}

function Cta({ text, large }: { text: string; large?: boolean }) {
  return (
    <span className={cn('inline-flex w-fit items-center rounded-full bg-origen-bosque font-semibold text-primary-foreground', large ? 'px-6 py-3 text-base' : 'px-5 py-2.5 text-sm')}>
      {text || 'Botón'}
    </span>
  );
}

export function SponsoredPreview({ kind, device, imageUrl, collage, headline, tagline, ctaText, producer, wide }: Props) {
  const mobile = device === 'mobile';
  const logo = producer.logoUrl && (
    <span className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-full border border-border-subtle bg-surface-alt">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo ya subido */}
      <img src={producer.logoUrl} alt="" className="h-full w-full object-contain p-0.5" />
    </span>
  );

  if (kind === 'editorial') {
    return (
      <div className={cn('overflow-hidden rounded-3xl border border-border-subtle bg-surface-alt shadow-subtle', !mobile && 'grid grid-cols-[9fr_11fr]')} data-testid="preview-editorial">
        <div className={cn('relative overflow-hidden bg-origen-pastel', mobile ? 'aspect-[4/3]' : 'order-2 min-h-[260px]')}><Photo url={imageUrl} collage={collage} /></div>
        <div className={cn('flex min-w-0 flex-col justify-center gap-3 p-5', !mobile && 'order-1 p-8')}>
          <Tag className="w-fit border border-border bg-muted text-text-subtle" />
          <div className="flex min-w-0 items-center gap-3">
            {logo}
            <span className="min-w-0 leading-tight">
              <span className="flex items-center gap-1 text-sm font-semibold text-origen-oscuro"><span className="truncate">{producer.name}</span><BadgeCheck size={16} className="shrink-0 text-hoja-tinta" aria-hidden="true" /></span>
              {producer.city && <span className="block truncate text-sm text-text-subtle">{producer.city}</span>}
            </span>
          </div>
          <p className="line-clamp-3 text-balance font-serif text-2xl font-bold leading-tight text-origen-bosque">{headline || producer.name}</p>
          {tagline && <p className="line-clamp-3 text-sm text-origen-oscuro/80">{tagline}</p>}
          <Cta text={ctaText} large />
        </div>
      </div>
    );
  }

  const row = wide && !mobile;
  return (
    <div className={cn('mx-auto flex overflow-hidden rounded-3xl border border-border-subtle bg-surface-alt shadow-subtle', row ? 'flex-row' : 'max-w-xs flex-col')} data-testid="preview-producer-card">
      <div className={cn('relative shrink-0 overflow-hidden bg-origen-pastel', row ? 'min-h-[220px] w-[45%]' : 'aspect-video')}>
        <Photo url={imageUrl} collage={collage} />
        <Tag className="absolute left-3 top-3 bg-origen-oscuro/75 text-primary-foreground backdrop-blur-sm" />
      </div>
      <div className={cn('flex flex-1 flex-col gap-2 p-4', row && 'justify-center p-6')}>
        {producer.logoUrl && <span className={cn('-mt-9 h-12 w-12 self-start', row && 'mt-0')}>{logo}</span>}
        <p className="flex items-center gap-1.5 font-serif text-lg font-bold leading-tight text-origen-bosque">
          <span className="break-words">{producer.name}</span><BadgeCheck size={18} className="shrink-0 text-hoja-tinta" aria-hidden="true" />
        </p>
        {producer.city && <p className="flex items-center gap-1 text-sm text-text-subtle"><MapPin size={14} aria-hidden="true" />{producer.city}</p>}
        {tagline && <p className="line-clamp-2 font-serif text-sm italic text-origen-oscuro/80">«{tagline}»</p>}
        <Cta text={ctaText} />
      </div>
    </div>
  );
}
