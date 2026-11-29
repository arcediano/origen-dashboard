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

export function AdBannerPreview({ format, device, imageUrl, headline, tagline, ctaText }: AdBannerPreviewProps) {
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
    >
      {format === 'CARD' ? (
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
