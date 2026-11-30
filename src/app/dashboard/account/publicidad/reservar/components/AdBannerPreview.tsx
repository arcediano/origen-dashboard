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
import { themeStyle } from '@/lib/ad-themes';
import type { AdFormat } from '@/lib/api/ad-reservations';

export type PreviewDevice = 'desktop' | 'mobile';

export interface AdBannerPreviewProps {
  format: AdFormat;
  device: PreviewDevice;
  imageUrl: string | null;
  headline: string;
  tagline: string;
  ctaText: string;
  /** SPLIT: foto entera + fondo temático (por defecto FULL: imagen a todo el banner). */
  layout?: 'FULL' | 'SPLIT';
  theme?: string;
  /** «Desde X €» del producto (lo pone la web del catálogo; aquí solo se enseña). */
  priceFrom?: string | null;
  /** «Hasta el 24 dic» (fin de la campaña) */
  untilLabel?: string | null;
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

function SplitPreview({ format, mobile, imageUrl, title, sub, ctaText, theme, priceFrom, untilLabel }: {
  format: AdFormat; mobile: boolean; imageUrl: string | null; title: string; sub: string; ctaText: string; theme?: string; priceFrom?: string | null; untilLabel?: string | null;
}) {
  // Mismo diseño que la web: fondo crema con doble reborde, cinta del tema y foto entera con marco blanco; móvil con la foto grande arriba.
  const t = themeStyle(theme);
  const accent = t.accent;
  const photo = imageUrl ? (
    <span className="relative block h-full w-full rounded-xl bg-white p-1 shadow-md ring-1 ring-black/5">
      <span className="relative block h-full w-full">
        {/* eslint-disable-next-line @next/next/no-img-element -- vista previa de una imagen ya subida (URL de S3/CDN) */}
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full rounded-lg object-contain" />
      </span>
    </span>
  ) : (
    <div className="h-full w-full overflow-hidden rounded-xl bg-white shadow-md"><Placeholder /></div>
  );
  const cta = (small: boolean) => (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white shadow-sm', small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm')} style={{ background: accent }}>{ctaText || 'Botón'}</span>
  );
  const chipStyle = { background: `${accent}1a`, color: accent };
  const chips = (priceFrom || untilLabel) && (
    <div className="flex flex-wrap items-center gap-1.5">
      {priceFrom && <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={chipStyle}>Desde {priceFrom}</span>}
      {untilLabel && <span className="text-[11px] font-medium text-origen-oscuro/70">{untilLabel}</span>}
    </div>
  );
  const ribbon = t.ribbon ? (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white" style={{ background: accent }}>{t.label}</span>
  ) : null;
  const top = (floating: boolean) => (
    <div className={cn('flex flex-wrap items-center gap-1.5', floating && 'pr-24')}>
      {ribbon}
      <AdLabel className={floating ? 'absolute right-3 top-3 z-10' : undefined} />
    </div>
  );
  const frame = (children: React.ReactNode) => (
    <div className="relative rounded-2xl" style={{ background: t.background, border: `2px solid ${accent}` }} data-testid="split-preview">
      <span aria-hidden="true" className="pointer-events-none absolute inset-1.5 rounded-xl" style={{ border: `1px solid ${accent}55` }} />
      {children}
    </div>
  );
  const titleCls = 'text-balance font-serif font-bold text-origen-oscuro';
  const subCls = 'text-origen-oscuro/75';
  if (format === 'CARD') {
    return frame(
      <div className="flex flex-col p-1.5">
        <div className="p-2.5 pb-2" style={{ aspectRatio: '4 / 3' }}>{photo}</div>
        <div className="flex flex-col gap-1.5 px-3 pb-3">
          {top(false)}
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
        {top(false)}
        <p className={cn(titleCls, 'line-clamp-2 text-base leading-snug')}>{title}</p>
        <div className="self-start">{cta(true)}</div>
      </div>
    </div>
  ) : (
    <div className="flex flex-col gap-3 p-4">
      <div className="aspect-[4/3] w-full">{photo}</div>
      <div className="flex flex-col gap-1.5">
        {top(false)}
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
      <div className="hidden grid-cols-[1fr_auto] items-center gap-6 p-6 sm:grid">
        <div className="flex min-w-0 flex-col justify-center gap-2">
          {top(true)}
          <p className={cn(titleCls, slim ? 'line-clamp-1 text-xl' : 'line-clamp-2 text-3xl leading-snug')}>{title}</p>
          {sub && <p className={cn(subCls, slim ? 'line-clamp-1 text-sm' : 'line-clamp-2 text-base')}>{sub}</p>}
          {!slim && chips}
          <div className="self-start">{cta(slim)}</div>
        </div>
        <div className={cn('shrink-0', slim ? 'h-28 w-28' : 'h-48 w-48')}>{photo}</div>
      </div>
    </>,
  );
}

export function AdBannerPreview({ format, device, imageUrl, headline, tagline, ctaText, layout = 'FULL', theme, priceFrom, untilLabel }: AdBannerPreviewProps) {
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
        <SplitPreview format={format} mobile={mobile} imageUrl={imageUrl} title={title} sub={sub} ctaText={ctaText} theme={theme} priceFrom={priceFrom} untilLabel={untilLabel} />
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
