/**
 * Maqueta de dos móviles con la pantalla de Origen (catálogo y ficha de producto), recreada con los mismos elementos que la app real.
 * Usa productos y fotos REALES de la tienda de pruebas (nombre, peso y precio tal cual están dados de alta). Diseño propio: marco,
 * sombras y disposición no proceden de ninguna plantilla de terceros.
 */

import Image from 'next/image';
import type { TerritoryLandingConfig } from './config';
import { ArrowLeft, ChevronRight, MapPin, Search, ShoppingCart, SlidersHorizontal, Store } from 'lucide-react';

const PRODUCTS = (c: TerritoryLandingConfig) => [
  { name: 'Sandía', detail: '1 kg', price: '4,95 €', img: '/sierra-del-rincon/sandia.webp' },
  { name: 'Pera de conferencia', detail: '1 kg', price: '4,50 €', img: '/sierra-del-rincon/pera.webp' },
  { name: c.example.name, detail: '1 kg', price: '3,50 €', img: c.example.image },
  { name: 'Guanciale ahumado con leña de roble', detail: '300 g', price: '6,50 €', img: '/sierra-del-rincon/guanciale.webp' },
];

function PhoneFrame({ children, label, className }: { children: React.ReactNode; label: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative overflow-hidden rounded-[2.6rem] border-[9px] border-[#0b1f17] bg-surface-alt shadow-[0_30px_70px_-20px_rgba(11,31,23,0.55)] ${className ?? ''}`}
    >
      {/* isla de la cámara y barra de estado */}
      <div className="absolute left-1/2 top-2 z-20 h-5 w-20 -translate-x-1/2 rounded-full bg-[#0b1f17]" aria-hidden="true" />
      <div className="relative z-10 flex items-center justify-between px-6 pb-1 pt-2.5 text-xs font-bold text-origen-bosque" aria-hidden="true">
        <span>9:41</span>
        <span className="flex items-center gap-1"><span className="h-1.5 w-3 rounded-sm bg-origen-bosque" /><span className="h-1.5 w-1.5 rounded-full bg-origen-bosque" /></span>
      </div>
      {children}
      <div className="absolute inset-x-0 bottom-1.5 z-20 mx-auto h-1 w-24 rounded-full bg-[#0b1f17]/70" aria-hidden="true" />
    </div>
  );
}

function CatalogPhone({ className, config }: { className?: string; config: TerritoryLandingConfig }) {
  const products = PRODUCTS(config);
  return (
    <PhoneFrame label="Pantalla del catálogo de Origen con productos de la tienda de pruebas" className={className}>
      <div className="bg-origen-crema/40 pb-6" aria-hidden="true">
        <div className="flex items-center gap-2 px-3 pb-2 pt-1">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-origen-bosque text-xs font-extrabold text-white">O</span>
          <span className="text-sm font-extrabold tracking-tight text-origen-bosque">Origen.</span>
          <span className="ml-auto flex items-center gap-2.5 text-origen-bosque"><Search className="h-4 w-4" /><ShoppingCart className="h-4 w-4" /></span>
        </div>
        <div className="flex items-center gap-2 px-3">
          <div className="flex h-9 flex-1 items-center gap-2 rounded-full bg-surface-alt px-3 text-xs text-text-subtle shadow-sm"><Search className="h-3.5 w-3.5 text-hoja-tinta" />Buscar en el catálogo</div>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-origen-menta/60 text-hoja-tinta"><SlidersHorizontal className="h-4 w-4" /></span>
        </div>
        <div className="mt-2.5 flex gap-1.5 overflow-hidden px-3">
          {['Ofertas', 'De temporada', '4★ o más'].map((c) => (
            <span key={c} className="shrink-0 rounded-full border border-origen-pradera/60 bg-surface-alt px-3 py-1 text-xs font-semibold text-hoja-tinta">{c}</span>
          ))}
        </div>
        <p className="mt-2.5 px-3 text-xs font-medium text-text-subtle">4 productos</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2.5 px-3">
          {products.map((p) => (
            <div key={p.name} className="overflow-hidden rounded-2xl bg-surface-alt shadow-sm">
              <div className="aspect-square bg-surface-alt">
                <Image src={p.img} alt="" width={320} height={320} className="h-full w-full object-contain" />
              </div>
              <div className="space-y-0.5 px-2.5 pb-2.5 pt-1.5">
                <p className="line-clamp-2 h-[1.7rem] overflow-hidden text-xs font-semibold leading-[0.85rem] text-origen-bosque">{p.name}</p>
                <p className="text-xs text-text-subtle">{p.detail}</p>
                <p className="text-sm font-extrabold text-origen-bosque">{p.price}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </PhoneFrame>
  );
}

function ProductPhone({ className, config: c }: { className?: string; config: TerritoryLandingConfig }) {
  return (
    <PhoneFrame label={`Ficha de producto en Origen: ${c.example.name}, de ${c.example.place}, 1 kg, 3,50 euros`} className={className}>
      <div aria-hidden="true">
        <div className="relative bg-surface-alt">
          <span className="absolute left-3 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-surface-alt shadow"><ArrowLeft className="h-4 w-4 text-origen-bosque" /></span>
          <Image src={c.example.image} alt="" width={640} height={640} priority className="aspect-[5/4] w-full object-contain px-6 pt-2" />
        </div>
        <div className="-mt-4 rounded-t-3xl bg-surface-alt px-4 pb-5 pt-3.5">
          <div className="flex gap-1.5">
            <span className="rounded-full bg-origen-pastel px-2.5 py-1 text-xs font-semibold text-hoja-tinta">Frutas y Verduras</span>
            <span className="rounded-full bg-origen-pastel px-2.5 py-1 text-xs font-semibold text-hoja-tinta">{c.example.tag}</span>
          </div>
          <p className="mt-2 text-lg font-extrabold leading-tight text-origen-bosque">{c.example.name}</p>
          <p className="text-xs text-text-subtle">1 kg</p>
          <p className="mt-1 text-xl font-extrabold text-origen-bosque">3,50 €</p>

          <div className="mt-2.5 flex items-center gap-2.5 rounded-2xl border border-origen-pradera/50 p-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-origen-menta/60 text-hoja-tinta"><Store className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-text-subtle">Producido en</span>
              <span className="block text-xs font-bold leading-tight text-origen-bosque">{c.example.place}</span>
              <span className="block text-xs font-semibold text-hoja-tinta">Ver productor</span>
            </span>
            <ChevronRight className="h-4 w-4 text-hoja-tinta" />
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span className="rounded-full border border-origen-pradera/50 px-2.5 py-1 text-xs font-semibold text-hoja-tinta">Disponible</span>
            <span className="flex items-center gap-1 rounded-full border border-origen-pradera/50 px-2.5 py-1 text-xs font-semibold text-hoja-tinta"><MapPin className="h-3 w-3" />Entregamos en tu CP</span>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <span className="flex h-9 items-center gap-3 rounded-xl border border-border-subtle px-3 text-sm font-bold text-origen-bosque">−<span>1</span>+</span>
            <span className="flex h-9 flex-1 items-center justify-center rounded-xl bg-origen-bosque px-1 text-xs font-bold whitespace-nowrap text-white xl:text-xs">Añadir a la cesta</span>
          </div>
        </div>
      </div>
    </PhoneFrame>
  );
}

/** Dos móviles solapados (la ficha se diseña a un ancho fijo y se escala con `zoom`, para que conserve siempre la proporción de un móvil) en escritorio (dentro de su columna); uno solo en pantallas pequeñas. */
export function AppPhones({ config }: { config: TerritoryLandingConfig }) {
  return (
    <div className="relative mx-auto w-full max-w-md lg:min-h-[30rem] lg:w-[24rem] xl:min-h-[37rem] xl:w-[31rem]">
      <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-linear-to-br from-origen-menta/70 via-origen-pastel/40 to-origen-sol/30 blur-2xl" aria-hidden="true" />
      <div className="mx-auto w-[17.5rem] sm:[zoom:1.086] lg:relative lg:z-10 lg:mx-0 lg:mt-4 lg:[zoom:0.74] xl:[zoom:0.914] lg:-rotate-2">
        <ProductPhone config={config} />
      </div>
      <div className="absolute right-0 top-16 hidden w-[12.5rem] xl:top-20 xl:w-[15.5rem] rotate-3 lg:block">
        <CatalogPhone config={config} className="aspect-[1/2.05]" />
      </div>
    </div>
  );
}
