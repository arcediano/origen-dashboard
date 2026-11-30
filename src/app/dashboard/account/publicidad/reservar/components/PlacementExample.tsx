/**
 * @component PlacementExample
 * @description Dónde se verá el banner de un punto de publicidad, con el hueco resaltado, para que el productor lo identifique de un
 * vistazo sin leer la descripción. Los puntos con captura real de la web (`public/ads-examples/<clave>.jpg`) la enseñan; el resto
 * cae en un esquema (bloques grises) con una composición por punto o, si es desconocido, según el formato.
 */

import { cn } from '@/lib/utils';

/** Puntos con captura real de la web con el hueco del banner marcado. */
export const REAL_SCREENSHOTS: ReadonlySet<string> = new Set(['catalog-hero-banner', 'category-hero-banner', 'homepage-producers-carousel']);
import type { AdFormat } from '@/lib/api/ad-reservations';

type Block = 'nav' | 'hero' | 'chips' | 'grid' | 'cards' | 'title' | 'list' | 'profile' | 'ad';

interface Layout {
  app?: boolean;
  blocks: Block[];
}

const LAYOUTS: Record<string, Layout> = {
  'homepage-promo-banner': { blocks: ['nav', 'hero', 'chips', 'ad', 'grid'] },
  'homepage-producers-carousel': { blocks: ['nav', 'title', 'cards', 'grid'] },
  'catalog-hero-banner': { blocks: ['nav', 'title', 'ad', 'grid'] },
  'category-hero-banner': { blocks: ['nav', 'title', 'ad', 'grid'] },
  'territory-hero-banner': { blocks: ['nav', 'ad', 'title', 'grid'] },
  'season-hero-banner': { blocks: ['nav', 'ad', 'chips', 'grid'] },
  'producers-directory-banner': { blocks: ['nav', 'title', 'ad', 'list'] },
  'producer-profile-hero-banner': { blocks: ['nav', 'profile', 'grid'] },
  'app-home-banner': { app: true, blocks: ['nav', 'chips', 'ad', 'grid'] },
};

const FALLBACK: Record<AdFormat, Layout> = {
  WIDE: { blocks: ['nav', 'ad', 'chips', 'grid'] },
  SLIM: { blocks: ['nav', 'title', 'ad', 'grid'] },
  CARD: { blocks: ['nav', 'title', 'cards', 'grid'] },
};

const bar = 'rounded bg-border-subtle/80';

function AdSlot({ format, tall }: { format: AdFormat; tall?: boolean }) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 rounded-md border-2 border-dashed border-origen-pradera bg-origen-pradera/15 px-2',
        format === 'SLIM' ? 'h-5' : tall ? 'h-12' : 'h-9',
      )}
      data-testid="example-slot"
    >
      <span className="text-[9px] font-semibold uppercase tracking-wide text-origen-bosque">Tu banner</span>
      <span className="rounded-full bg-black/50 px-1.5 text-[7px] font-semibold uppercase text-white">Publicidad</span>
    </div>
  );
}

function CardSlot() {
  return (
    <div className="flex-1 space-y-1" data-testid="example-slot">
      <div className="flex h-9 items-start justify-end rounded-md border-2 border-dashed border-origen-pradera bg-origen-pradera/15 p-0.5">
        <span className="rounded-full bg-black/50 px-1 text-[6px] font-semibold uppercase text-white">Publicidad</span>
      </div>
      <p className="text-center text-[8px] font-semibold uppercase tracking-wide text-origen-bosque">Tu banner</p>
    </div>
  );
}

function render(block: Block, format: AdFormat, i: number) {
  switch (block) {
    case 'nav':
      return (
        <div key={i} className="flex items-center gap-1.5">
          <div className={cn(bar, 'h-2 w-8 bg-origen-bosque/30')} />
          <div className={cn(bar, 'h-1.5 flex-1')} />
          <div className={cn(bar, 'h-2 w-2 rounded-full')} />
        </div>
      );
    case 'hero':
      return <div key={i} className={cn(bar, 'h-8')} />;
    case 'chips':
      return (
        <div key={i} className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map((n) => <div key={n} className={cn(bar, 'h-3 flex-1 rounded-full')} />)}
        </div>
      );
    case 'title':
      return <div key={i} className={cn(bar, 'h-2 w-1/3 bg-origen-bosque/30')} />;
    case 'grid':
      return (
        <div key={i} className="grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="space-y-0.5">
              <div className={cn(bar, 'h-6')} />
              <div className={cn(bar, 'h-1 w-3/4')} />
            </div>
          ))}
        </div>
      );
    case 'cards':
      return (
        <div key={i} className="flex gap-1.5">
          {format === 'CARD' ? <CardSlot /> : <div className={cn(bar, 'h-12 flex-1')} />}
          {[0, 1, 2].map((n) => <div key={n} className={cn(bar, 'h-12 flex-1')} />)}
        </div>
      );
    case 'list':
      return (
        <div key={i} className="space-y-1">
          {[0, 1].map((n) => (
            <div key={n} className="flex items-center gap-1.5">
              <div className={cn(bar, 'h-4 w-4 rounded-full')} />
              <div className={cn(bar, 'h-1.5 flex-1')} />
            </div>
          ))}
        </div>
      );
    case 'profile':
      return (
        <div key={i} className="space-y-1.5">
          <div className={cn(bar, 'h-7')} />
          <div className="flex items-center gap-1.5">
            <div className={cn(bar, 'h-5 w-5 shrink-0 rounded-full')} />
            <div className={cn(bar, 'h-1.5 w-1/3')} />
          </div>
          <div className="flex gap-1.5">
            <CardSlot />
            {[0, 1].map((n) => <div key={n} className={cn(bar, 'h-12 flex-1')} />)}
          </div>
        </div>
      );
    case 'ad':
      return <AdSlot key={i} format={format} tall={format === 'WIDE'} />;
  }
}

export function PlacementExample({ placementKey, format, className }: { placementKey: string; format: AdFormat; className?: string }) {
  if (REAL_SCREENSHOTS.has(placementKey)) {
    return (
      <figure className={cn('w-full', className)} data-testid="placement-example" data-kind="real">
        <div className="overflow-hidden rounded-lg border border-border-subtle bg-surface-alt">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/ads-examples/${placementKey}.jpg`} alt="Captura de la web con el recuadro verde donde se verá tu banner" className="block h-auto w-full" loading="lazy" />
        </div>
        <figcaption className="mt-1 text-center text-[11px] text-text-subtle">Así se ve en la web: el recuadro verde es tu banner.</figcaption>
      </figure>
    );
  }
  const layout = LAYOUTS[placementKey] ?? FALLBACK[format];
  const body = (
    <div className="space-y-2 p-2" aria-hidden="true">
      {layout.blocks.map((b, i) => render(b, format, i))}
    </div>
  );
  return (
    <figure className={cn('mx-auto w-full max-w-sm', className)} data-testid="placement-example" data-kind="schema">
      {layout.app ? (
        <div className="mx-auto w-40 rounded-2xl border-2 border-border bg-surface-alt">{body}</div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border-subtle bg-surface-alt">{body}</div>
      )}
      <figcaption className="mt-1 text-center text-[11px] text-text-subtle">
        Así se ve la página; el recuadro verde es tu banner{layout.app ? ' (en la app)' : ''}.
      </figcaption>
    </figure>
  );
}
