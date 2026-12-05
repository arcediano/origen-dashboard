'use client';

import { useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import { HERO_VIEWPORTS, bannerQuality, heroCrop, type BannerQuality, type HeroViewportId } from '@/lib/profile/banner-spec';

interface Props {
  src: string;
  width: number;
  height: number;
  businessName?: string;
  /** Marca la imagen como generada con IA. */
  aiGenerated?: boolean;
}

const HINT: Record<BannerQuality, string> = {
  good: 'Se ve bien en este dispositivo.',
  crop: 'Aquí se ve solo la parte central de la foto: coloca lo importante en el centro.',
  blurry: 'En este dispositivo se ampliaría y podría perder nitidez.',
};

/**
 * Vista previa fiel de la cabecera: mismo recorte (`object-cover` centrado), mismas proporciones del hero público
 * de origen-web y el mismo degradado inferior, en escritorio y en móvil.
 */
export function BannerHeroPreview({ src, width, height, businessName, aiGenerated }: Props) {
  const [device, setDevice] = useState<HeroViewportId>('desktop');
  const box = HERO_VIEWPORTS[device];
  const crop = heroCrop(width, height, device);
  const quality = bannerQuality(width, height, device);

  return (
    <div className="space-y-2" data-testid="banner-hero-preview">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">Así se verá en tu tienda</p>
        <ToggleGroup type="single" value={device} onValueChange={(v) => v && setDevice(v as HeroViewportId)} aria-label="Dispositivo de la vista previa">
          <ToggleGroupItem value="desktop" aria-label="Escritorio"><Monitor className="h-4 w-4" aria-hidden="true" /></ToggleGroupItem>
          <ToggleGroupItem value="mobile" aria-label="Móvil"><Smartphone className="h-4 w-4" aria-hidden="true" /></ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="flex justify-center rounded-xl bg-surface p-3">
        <div
          className={cn('relative isolate overflow-hidden rounded-lg bg-origen-oscuro shadow-subtle', device === 'mobile' ? 'w-40' : 'w-full')}
          style={{ aspectRatio: `${box.width} / ${box.height}` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="Vista previa de la cabecera" className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-origen-oscuro via-origen-oscuro/70 to-origen-oscuro/15" />
          <p className="absolute inset-x-0 bottom-0 truncate px-3 pb-2 text-xs font-bold text-white sm:text-sm">{businessName?.trim() || 'Tu negocio'}</p>
          {aiGenerated && (
            <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">Creada con IA</span>
          )}
        </div>
      </div>

      <p className={cn('text-xs', quality === 'good' ? 'text-feedback-success-text' : 'text-feedback-warning-text')} data-testid="banner-hero-hint">
        {HINT[quality]} {quality !== 'blurry' && `(${Math.round(crop.visibleWidth * 100)} % del ancho de la foto)`}
      </p>
    </div>
  );
}
