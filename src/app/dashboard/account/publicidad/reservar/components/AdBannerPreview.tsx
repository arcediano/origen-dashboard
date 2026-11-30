/**
 * @component AdBannerPreview
 * @description Vista previa del banner tal y como se verá en el punto elegido, en escritorio o en móvil, siempre con la
 * etiqueta «Publicidad» que exige la web. Mismo diseño por formato que el que pinta la tienda: WIDE (cabecera con el titular
 * a la izquierda), SLIM (franja) y CARD (imagen con el texto debajo).
 */

'use client';

import { ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FORMAT_INFO } from '@/lib/ad-reservation-flow';
import type { AdFormat } from '@/lib/api/ad-reservations';

export type PreviewDevice = 'desktop' | 'mobile';

export interface AdBannerPreviewProps {
  format: AdFormat;
  device: PreviewDevice;
  imageUrl: string | null;
  headline: string;
  tagline: string;
  ctaText: string;
  /** SPLIT: foto entera sobre el fondo crema de la marca (por defecto FULL: imagen a todo el banner). */
  layout?: 'FULL' | 'SPLIT';
  /** «Desde X €» del producto (lo pone la web del catálogo; aquí solo se enseña). */
  priceFrom?: string | null;
  /** Anuncio de un productor: su logo real, nombre y ciudad (como en la web, donde salen del perfil). */
  producer?: { name: string; logoUrl: string | null; city: string | null } | null;
  /** Collage de los productos más vendidos (fotos del catálogo, hasta 3): sustituye a la foto única en ancho y tarjeta. */
  collage?: string[] | null;
}

function AdLabel({ className }: { className?: string }) {
  return (
    <span className={cn('rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white', className)}>
      Publicidad
    </span>
  );
}

function Cta({ text, small }: { text: string; small?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-origen-bosque font-semibold text-white',
        small ? 'px-3 py-1 text-xs' : 'px-4 py-2 text-sm',
      )}
    >
      {text || 'Botón'}
    </span>
  );
}

function Placeholder() {
  return (
    <span className="flex h-full w-full items-center justify-center bg-origen-pastel/60 text-text-subtle">
      <ImageIcon className="h-8 w-8" aria-hidden="true" />
    </span>
  );
}

/** Mismo fondo que la web: crema de la marca con puntitos suaves. */
const SPLIT_BACKGROUND =
  'radial-gradient(circle at 14% 20%, hsl(var(--pradera) / .22) 0 2px, transparent 3px), radial-gradient(circle at 82% 34%, hsl(var(--pradera) / .18) 0 1.5px, transparent 3px), radial-gradient(circle at 40% 84%, hsl(var(--pradera) / .2) 0 1.5px, transparent 3px), linear-gradient(135deg, hsl(var(--crema)) 0%, hsl(var(--pastel) / .6) 100%)';

function SplitPreview({ format, mobile, imageUrl, title, sub, ctaText, priceFrom, producer, collage }: {
  format: AdFormat; mobile: boolean; imageUrl: string | null; title: string; sub: string; ctaText: string; priceFrom?: string | null; producer?: { name: string; logoUrl: string | null; city: string | null } | null; collage?: string[] | null;
}) {
  // Mismo diseño que la web: un solo estilo (fondo crema, doble reborde verde, foto que llena todo su espacio con marco blanco); móvil con la foto grande arriba.
  const photo = imageUrl ? (
    <span className="relative block h-full w-full rounded-xl bg-white p-1 shadow-md ring-1 ring-black/5">
      <span className="relative block h-full w-full">
        {/* eslint-disable-next-line @next/next/no-img-element -- vista previa de una imagen ya subida (URL de S3/CDN) */}
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full rounded-lg object-cover" />
      </span>
    </span>
  ) : (
    <div className="h-full w-full overflow-hidden rounded-xl bg-white shadow-md"><Placeholder /></div>
  );
  const tops = collage ?? [];
  const collageEl =
    tops.length >= 2 ? (
      <span className="grid h-full w-full grid-cols-3 grid-rows-2 gap-1 rounded-xl bg-white p-1 shadow-md ring-1 ring-black/5" data-testid="preview-collage">
        {tops.map((u, i) => (
          <span key={u} className={cn('relative block overflow-hidden rounded-lg', i === 0 ? 'col-span-2 row-span-2' : tops.length === 2 ? 'col-span-1 row-span-2' : 'col-span-1')}>
            {/* eslint-disable-next-line @next/next/no-img-element -- fotos ya subidas del catálogo */}
            <img src={u} alt="" className="absolute inset-0 h-full w-full object-cover" />
          </span>
        ))}
      </span>
    ) : null;
  const slimFormat = format === 'SLIM';
  const media = collageEl && !slimFormat ? collageEl : photo;
  const cta = (small: boolean) => (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-origen-bosque font-semibold text-white shadow-sm', small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm')}>{ctaText || 'Botón'}</span>
  );
  const chipCls = 'rounded-full bg-origen-bosque/10 px-2 py-0.5 text-[11px] font-semibold text-origen-bosque';
  const chips = (priceFrom || producer) && (
    <div className="flex flex-wrap items-center gap-1.5">
      {priceFrom && <span className={chipCls}>Desde {priceFrom}</span>}
      {producer && <span className={chipCls}>✓ Verificado</span>}
    </div>
  );
  const lockup = producer && (
    <div className="flex min-w-0 items-center gap-2" data-testid="preview-producer-lockup">
      {producer.logoUrl && (
        <span className="relative block h-9 w-9 shrink-0 overflow-hidden rounded-full bg-white p-0.5 shadow-sm ring-1 ring-black/10">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo ya subido (URL de S3/CDN) */}
          <img src={producer.logoUrl} alt="" className="h-full w-full rounded-full object-contain" />
        </span>
      )}
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-bold text-origen-oscuro">{producer.name}</span>
        {producer.city && <span className="block truncate text-xs text-origen-oscuro/70">{producer.city}</span>}
      </span>
    </div>
  );
  const label = (floating: boolean) => <AdLabel className={floating ? 'self-start' : 'self-start'} />;
  const frame = (children: React.ReactNode) => (
    <div className="relative rounded-2xl border-2 border-origen-bosque" style={{ background: SPLIT_BACKGROUND }} data-testid="split-preview">
      <span aria-hidden="true" className="pointer-events-none absolute inset-1.5 rounded-xl border border-origen-bosque/30" />
      {children}
    </div>
  );
  const titleCls = 'text-balance font-serif font-bold text-origen-oscuro';
  const subCls = 'text-origen-oscuro/75';
  if (format === 'CARD') {
    return frame(
      <div className="flex flex-col p-1.5">
        <div className="p-2.5 pb-2" style={{ aspectRatio: '1 / 1' }}>{media}</div>
        <div className="flex flex-col gap-1.5 px-3 pb-3">
          {label(false)}
          {lockup}
          <p className={cn(titleCls, 'line-clamp-2 text-lg leading-snug')}>{title}</p>
          {sub && <p className={cn(subCls, 'line-clamp-2 text-sm')}>{sub}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">{chips}{cta(true)}</div>
        </div>
      </div>,
    );
  }
  const slim = format === 'SLIM';
  const mobileEl = slim ? (
    <div className="flex items-center gap-3 p-4">
      <div className="h-24 w-24 shrink-0">{photo}</div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {label(false)}
        {lockup}
        <p className={cn(titleCls, 'line-clamp-2 text-base leading-snug')}>{title}</p>
        <div className="self-start">{cta(true)}</div>
      </div>
    </div>
  ) : (
    <div className="flex flex-col gap-3 p-4">
      <div className="aspect-square w-full">{media}</div>
      <div className="flex flex-col gap-1.5">
        {label(false)}
        {lockup}
        <p className={cn(titleCls, 'line-clamp-2 text-xl leading-snug')}>{title}</p>
        {sub && <p className={cn(subCls, 'line-clamp-2 text-sm')}>{sub}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">{chips}{cta(false)}</div>
      </div>
    </div>
  );
  if (mobile) return frame(mobileEl);
  // «Escritorio» en una pantalla estrecha (p. ej. un móvil): igual que la web, cae al diseño móvil bajo el punto de corte `sm`.
  return frame(
    <>
      <div className="sm:hidden">{mobileEl}</div>
      <div className="relative hidden grid-cols-[1fr_auto] items-center gap-6 p-6 sm:grid">
        <AdLabel className="absolute right-3 top-3 z-10" />
        <div className="flex min-w-0 flex-col justify-center gap-2">
          {lockup}
          <p className={cn(titleCls, slim ? 'line-clamp-1 text-xl' : 'line-clamp-2 text-3xl leading-snug')}>{title}</p>
          {sub && <p className={cn(subCls, slim ? 'line-clamp-1 text-sm' : 'line-clamp-2 text-base')}>{sub}</p>}
          {!slim && chips}
          <div className="self-start">{cta(slim)}</div>
        </div>
        <div className={cn('shrink-0', slim ? 'h-28 w-28' : 'h-48 w-48')}>{media}</div>
      </div>
    </>,
  );
}

export function AdBannerPreview({ format, device, imageUrl, headline, tagline, ctaText, layout = 'FULL', priceFrom, producer, collage }: AdBannerPreviewProps) {
  const mobile = device === 'mobile';
  const title = headline.trim() || 'Tu titular aquí';
  const sub = tagline.trim();
  // La tarjeta vive en un listado: nunca ocupa todo el ancho, ni siquiera en escritorio.
  const frame = mobile ? 'max-w-[340px]' : format === 'CARD' ? 'max-w-sm' : 'max-w-full';
  // En móvil la cabecera se hace más alta para que el titular no tape todo el producto.
  const aspect = format === 'WIDE' && mobile ? '16 / 10' : format === 'SLIM' && mobile ? '3 / 1' : FORMAT_INFO[format].aspect;

  const image = imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- vista previa de una imagen recién subida (URL de S3)
    <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
  ) : (
    <div className="absolute inset-0">
      <Placeholder />
    </div>
  );

  return (
    <div
      className={cn('mx-auto w-full overflow-hidden rounded-2xl border border-border bg-surface-alt shadow-subtle', frame)}
      data-testid="ad-banner-preview"
      data-format={format}
      data-device={device}
      data-layout={layout}
    >
      {layout === 'SPLIT' ? (
        <SplitPreview format={format} mobile={mobile} imageUrl={imageUrl} title={title} sub={sub} ctaText={ctaText} priceFrom={priceFrom} producer={producer} collage={collage} />
      ) : format === 'CARD' ? (
        <>
          <div className="relative" style={{ aspectRatio: '4 / 3' }}>
            {image}
            <AdLabel className="absolute left-2 top-2" />
          </div>
          <div className="space-y-1.5 p-3">
            <p className="line-clamp-2 text-sm font-semibold text-origen-bosque">{title}</p>
            {sub && <p className="line-clamp-2 text-xs text-text-subtle">{sub}</p>}
            <Cta text={ctaText} small />
          </div>
        </>
      ) : (
        <div className="relative" style={{ aspectRatio: aspect }}>
          {image}
          <div
            className={cn(
              'absolute inset-0',
              format === 'SLIM' ? 'bg-gradient-to-r from-black/65 via-black/35 to-transparent' : 'bg-gradient-to-r from-black/60 via-black/25 to-transparent',
            )}
          />
          <AdLabel className={cn('absolute right-2', format === 'SLIM' ? 'bottom-1.5' : 'top-2')} />
          <div
            className={cn(
              'absolute inset-0 flex text-white',
              format === 'SLIM'
                ? 'flex-row items-center justify-between gap-3 px-4'
                : 'flex-col justify-center gap-1.5 px-4 sm:gap-2 sm:px-6',
              !mobile && format === 'WIDE' && 'max-w-[60%]',
            )}
          >
            <div className="min-w-0">
              <p className={cn('font-bold leading-tight', format === 'SLIM' ? 'truncate text-sm' : mobile ? 'line-clamp-3 text-base' : 'line-clamp-2 text-xl')}>{title}</p>
              {sub && <p className={cn('mt-0.5 text-white/90', format === 'SLIM' ? 'truncate text-xs' : mobile ? 'line-clamp-2 text-xs' : 'line-clamp-2 text-sm')}>{sub}</p>}
            </div>
            <div className="shrink-0">
              <Cta text={ctaText} small={format === 'SLIM' || mobile} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
