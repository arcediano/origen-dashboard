/**
 * @component PlacementExample
 * @description Esquema de la página donde se verá el banner de un punto de publicidad, para que el productor identifique la sección
 * de un vistazo: nombre de la página, bloques con su rótulo (cabecera, categorías, productos, productores…) y el hueco del banner
 * resaltado con una flecha y la posición en palabras («Entre las categorías y las novedades»). Es un dibujo, no una captura: cada
 * punto tiene su composición y los desconocidos caen en una según el formato.
 */

import { ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AdFormat } from '@/lib/api/ad-reservations';

type Block = 'nav' | 'hero' | 'chips' | 'grid' | 'cards' | 'title' | 'list' | 'profile' | 'ad';

interface Layout {
  app?: boolean;
  /** Página donde está el punto */
  page: string;
  /** Dónde cae el banner dentro de ella */
  where: string;
  /** Títulos de la sección (bloque `title`) */
  heading?: string;
  blocks: Block[];
}

const LAYOUTS: Record<string, Layout> = {
  'homepage-promo-banner': { page: 'Página de inicio', where: 'Entre las categorías y las novedades', blocks: ['nav', 'hero', 'chips', 'ad', 'grid'] },
  'homepage-producers-carousel': { page: 'Página de inicio', where: 'Una tarjeta más en «Productores destacados»', heading: 'Productores destacados', blocks: ['nav', 'title', 'cards', 'grid'] },
  'catalog-hero-banner': { page: 'Tienda · todos los productos', where: 'Arriba del todo, sobre el listado', heading: 'Todos los productos', blocks: ['nav', 'ad', 'title', 'grid'] },
  'category-hero-banner': { page: 'Tienda · una categoría', where: 'Arriba del todo, sobre el listado de la categoría', heading: 'Categoría elegida', blocks: ['nav', 'ad', 'title', 'grid'] },
  'territory-hero-banner': { page: 'Página de una zona', where: 'Bajo la cabecera de la zona', heading: 'Productos de la zona', blocks: ['nav', 'hero', 'ad', 'title', 'grid'] },
  'season-hero-banner': { page: 'Tienda · productos de temporada', where: 'Arriba del todo, sobre el listado', heading: 'De temporada', blocks: ['nav', 'ad', 'title', 'grid'] },
  'producers-directory-banner': { page: 'Directorio de productores', where: 'Arriba del todo, antes de la portada', heading: 'Productores', blocks: ['nav', 'ad', 'hero', 'list'] },
  'producer-profile-hero-banner': { page: 'Perfil de un productor', where: 'Entre su portada y sus productos', heading: 'Sus productos', blocks: ['nav', 'profile', 'grid'] },
  'app-home-banner': { app: true, page: 'App · inicio', where: 'Bajo las categorías', blocks: ['nav', 'chips', 'ad', 'grid'] },
};

const FALLBACK: Record<AdFormat, Layout> = {
  WIDE: { page: 'Página de la web', where: 'Banner ancho destacado', blocks: ['nav', 'ad', 'chips', 'grid'] },
  SLIM: { page: 'Página de la web', where: 'Franja sobre el listado', heading: 'Listado', blocks: ['nav', 'title', 'ad', 'grid'] },
  CARD: { page: 'Página de la web', where: 'Tarjeta dentro de un listado', heading: 'Listado', blocks: ['nav', 'title', 'cards', 'grid'] },
};

const bar = 'rounded bg-border-subtle/80';
const tag = 'text-[7px] font-medium uppercase tracking-wide text-text-subtle';

function AdSlot({ format }: { format: AdFormat }) {
  return (
    <div className="space-y-0.5" data-testid="example-slot">
      <div
        className={cn(
          'flex items-center justify-between gap-2 rounded-md border-2 border-dashed border-origen-bosque bg-origen-pradera/25 px-2 shadow-[0_0_0_3px_rgba(47,143,107,0.18)]',
          format === 'SLIM' ? 'h-6' : 'h-11',
        )}
      >
        <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-origen-bosque"><ArrowDown className="h-3 w-3" aria-hidden="true" />Tu banner</span>
        <span className="rounded-full bg-black/55 px-1.5 text-[7px] font-semibold uppercase text-white">Publicidad</span>
      </div>
    </div>
  );
}

function CardSlot() {
  return (
    <div className="flex-1 space-y-1" data-testid="example-slot">
      <div className="relative flex h-11 items-center justify-center rounded-md border-2 border-dashed border-origen-bosque bg-origen-pradera/25 shadow-[0_0_0_3px_rgba(47,143,107,0.18)]">
        <span className="rounded-full bg-black/55 px-1 text-[6px] font-semibold uppercase text-white absolute right-0.5 top-0.5">Publicidad</span>
        <span className="text-[8px] font-bold uppercase tracking-wide text-origen-bosque">Tu banner</span>
      </div>
      <div className={cn(bar, 'h-1 w-3/4')} />
    </div>
  );
}

function Plain({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn(bar, 'flex items-center justify-center', className)}>
      <span className={tag}>{label}</span>
    </div>
  );
}

function render(block: Block, layout: Layout, format: AdFormat, i: number) {
  switch (block) {
    case 'nav':
      if (layout.app) {
        return (
          <div key={i} className="flex items-center justify-between">
            <span className="text-[9px] font-bold text-origen-bosque">Origen.</span>
            <div className={cn(bar, 'h-2 w-2 rounded-full')} />
          </div>
        );
      }
      return (
        <div key={i} className="flex items-center gap-1.5">
          <span className="text-[9px] font-bold text-origen-bosque">Origen.</span>
          <div className={cn(bar, 'flex h-3 flex-1 items-center px-1')}><span className="text-[6px] text-text-subtle">Busca productos…</span></div>
          <span className="text-[7px] text-text-subtle">Tienda · Productores</span>
        </div>
      );
    case 'hero':
      return <Plain key={i} label="Portada" className="h-8" />;
    case 'chips':
      return (
        <div key={i} className="space-y-0.5">
          <span className={tag}>Categorías</span>
          <div className="flex gap-1.5">
            {(layout.app ? ['Quesos', 'Miel', 'Aceites'] : ['Quesos', 'Miel', 'Aceites', 'Conservas', 'Vinos']).map((c) => (
              <div key={c} className={cn(bar, 'flex h-3.5 flex-1 items-center justify-center rounded-full')}><span className="text-[6px] text-text-subtle">{c}</span></div>
            ))}
          </div>
        </div>
      );
    case 'title':
      return <span key={i} className="block text-[10px] font-bold text-origen-bosque">{layout.heading ?? 'Listado'}</span>;
    case 'grid':
      return (
        <div key={i} className={cn('grid gap-1.5', layout.app ? 'grid-cols-2' : 'grid-cols-4')}>
          {[0, 1, 2, 3].slice(0, layout.app ? 2 : 4).map((n) => (
            <div key={n} className="space-y-0.5">
              <Plain label="Producto" className="h-6" />
              <div className={cn(bar, 'h-1 w-3/4')} />
            </div>
          ))}
        </div>
      );
    case 'cards':
      return (
        <div key={i} className="flex gap-1.5">
          {format === 'CARD' ? <CardSlot /> : <Plain label="Productor" className="h-11 flex-1" />}
          {[0, 1, 2].map((n) => <Plain key={n} label="Productor" className="h-11 flex-1" />)}
        </div>
      );
    case 'list':
      return (
        <div key={i} className="space-y-1">
          {[0, 1].map((n) => (
            <div key={n} className="flex items-center gap-1.5">
              <div className={cn(bar, 'h-4 w-4 rounded-full')} />
              <Plain label="Productor" className="h-3 flex-1" />
            </div>
          ))}
        </div>
      );
    case 'profile':
      return (
        <div key={i} className="space-y-1.5">
          <Plain label="Portada del productor" className="h-7" />
          <div className="flex items-center gap-1.5">
            <div className={cn(bar, 'h-5 w-5 shrink-0 rounded-full')} />
            <span className="text-[9px] font-bold text-origen-bosque">Nombre del productor</span>
          </div>
          <div className="flex gap-1.5">
            <CardSlot />
            {[0, 1].map((n) => <Plain key={n} label="Producto" className="h-11 flex-1" />)}
          </div>
        </div>
      );
    case 'ad':
      return <AdSlot key={i} format={format} />;
  }
}

export function PlacementExample({ placementKey, format, className }: { placementKey: string; format: AdFormat; className?: string }) {
  const layout = LAYOUTS[placementKey] ?? FALLBACK[format];
  const body = (
    <div className="space-y-2 p-2" aria-hidden="true">
      {layout.blocks.map((b, i) => render(b, layout, format, i))}
    </div>
  );
  return (
    <figure className={cn('mx-auto w-full max-w-sm', className)} data-testid="placement-example">
      <p className="mb-1 text-xs font-semibold text-origen-bosque" data-testid="example-page">{layout.page}</p>
      {layout.app ? (
        <div className="mx-auto w-40 rounded-2xl border-2 border-border bg-surface-alt">{body}</div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border-subtle bg-surface-alt">{body}</div>
      )}
      <figcaption className="mt-1.5 text-center text-xs text-text-subtle">
        <strong className="text-origen-bosque">Tu banner:</strong> {layout.where.charAt(0).toLowerCase() + layout.where.slice(1)}.
      </figcaption>
    </figure>
  );
}
