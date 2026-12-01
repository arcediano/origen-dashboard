/**
 * Maqueta de dos móviles con la pantalla de Origen (catálogo y ficha de producto), recreada con los mismos elementos que la app real.
 * Usa productos y fotos REALES de la tienda de pruebas (nombre, peso y precio tal cual están dados de alta). Diseño propio: marco,
 * sombras y disposición no proceden de ninguna plantilla de terceros.
 */

import Image from 'next/image';
import { ArrowLeft, ChevronRight, MapPin, Search, ShoppingCart, SlidersHorizontal, Store, Truck } from 'lucide-react';

const PRODUCTS = [
  { name: 'Sandía', detail: '1 kg', price: '4,95 €', img: '/sierra-del-rincon/sandia.webp' },
  { name: 'Pera de conferencia', detail: '1 kg', price: '4,50 €', img: '/sierra-del-rincon/pera.webp' },
  { name: 'Manzana de la Sierra del Rincón', detail: '1 kg', price: '3,50 €', img: '/sierra-del-rincon/manzana.webp' },
  { name: 'Guanciale ahumado con leña de roble', detail: '300 g', price: '6,50 €', img: '/sierra-del-rincon/guanciale.webp' },
];

function PhoneFrame({ children, label, className }: { children: React.ReactNode; label: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative overflow-hidden rounded-[2.6rem] border-[9px] border-[#0b1f17] bg-white shadow-[0_30px_70px_-20px_rgba(11,31,23,0.55)] ${className ?? ''}`}
    >
      {/* isla de la cámara y barra de estado */}
      <div className="absolute left-1/2 top-2 z-20 h-5 w-20 -translate-x-1/2 rounded-full bg-[#0b1f17]" aria-hidden="true" />
      <div className="relative z-10 flex items-center justify-between px-6 pb-1 pt-2.5 text-[10px] font-bold text-origen-bosque" aria-hidden="true">
        <span>9:41</span>
        <span className="flex items-center gap-1"><span className="h-1.5 w-3 rounded-sm bg-origen-bosque" /><span className="h-1.5 w-1.5 rounded-full bg-origen-bosque" /></span>
      </div>
      {children}
      <div className="absolute inset-x-0 bottom-1.5 z-20 mx-auto h-1 w-24 rounded-full bg-[#0b1f17]/70" aria-hidden="true" />
    </div>
  );
}

function CatalogPhone({ className }: { className?: string }) {
  return (
    <PhoneFrame label="Pantalla del catálogo de Origen con productos de la tienda de pruebas" className={className}>
      <div className="bg-origen-crema/40 pb-6" aria-hidden="true">
        <div className="flex items-center gap-2 px-3 pb-2 pt-1">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-origen-bosque text-xs font-extrabold text-white">O</span>
          <span className="text-sm font-extrabold tracking-tight text-origen-bosque">Origen.</span>
          <span className="ml-auto flex items-center gap-2.5 text-origen-bosque"><Search className="h-4 w-4" /><ShoppingCart className="h-4 w-4" /></span>
        </div>
        <div className="flex items-center gap-2 px-3">
          <div className="flex h-9 flex-1 items-center gap-2 rounded-full bg-white px-3 text-[11px] text-text-subtle shadow-sm"><Search className="h-3.5 w-3.5 text-hoja-tinta" />Buscar en el catálogo</div>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-origen-menta/60 text-hoja-tinta"><SlidersHorizontal className="h-4 w-4" /></span>
        </div>
        <div className="mt-2.5 flex gap-1.5 overflow-hidden px-3">
          {['Ofertas', 'De temporada', '4★ o más'].map((c) => (
            <span key={c} className="shrink-0 rounded-full border border-origen-pradera/60 bg-white px-3 py-1 text-[10px] font-semibold text-hoja-tinta">{c}</span>
          ))}
        </div>
        <p className="mt-2.5 px-3 text-[10px] font-medium text-text-subtle">4 productos</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2.5 px-3">
          {PRODUCTS.map((p) => (
            <div key={p.name} className="overflow-hidden rounded-2xl bg-white shadow-sm">
              <div className="aspect-square bg-white">
                <Image src={p.img} alt="" width={320} height={320} className="h-full w-full object-contain" />
              </div>
              <div className="space-y-0.5 px-2.5 pb-2.5 pt-1.5">
                <p className="line-clamp-2 h-[1.7rem] overflow-hidden text-[10.5px] font-semibold leading-[0.85rem] text-origen-bosque">{p.name}</p>
                <p className="text-[10px] text-text-subtle">{p.detail}</p>
                <p className="text-sm font-extrabold text-origen-bosque">{p.price}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </PhoneFrame>
  );
}

function ProductPhone({ className }: { className?: string }) {
  return (
    <PhoneFrame label="Ficha de producto en Origen: Manzana de la Sierra del Rincón, de Montejo de la Sierra, 1 kg, 3,50 euros" className={className}>
      <div aria-hidden="true">
        <div className="relative bg-origen-menta/40">
          <span className="absolute left-3 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white shadow"><ArrowLeft className="h-4 w-4 text-origen-bosque" /></span>
          <Image src="/sierra-del-rincon/manzana.webp" alt="" width={640} height={640} priority className="aspect-square w-full object-contain" />
        </div>
        <div className="-mt-4 rounded-t-3xl bg-white px-4 pb-6 pt-4">
          <div className="flex gap-1.5">
            <span className="rounded-full bg-origen-pastel px-2.5 py-1 text-[10px] font-semibold text-hoja-tinta">Frutas y Verduras</span>
            <span className="rounded-full bg-origen-pastel px-2.5 py-1 text-[10px] font-semibold text-hoja-tinta">Sierra del Rincón</span>
          </div>
          <p className="mt-2.5 text-xl font-extrabold leading-tight text-origen-bosque">Manzana de la Sierra del Rincón</p>
          <p className="text-xs text-text-subtle">1 kg</p>
          <p className="mt-1.5 text-2xl font-extrabold text-origen-bosque">3,50 €</p>

          <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-origen-pradera/50 p-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-origen-menta/60 text-hoja-tinta"><Store className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[9px] text-text-subtle">Producido en</span>
              <span className="block text-xs font-bold leading-tight text-origen-bosque">Montejo de la Sierra</span>
              <span className="block text-[9px] font-semibold text-hoja-tinta">Ver productor</span>
            </span>
            <ChevronRight className="h-4 w-4 text-hoja-tinta" />
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span className="rounded-full border border-origen-pradera/50 px-2.5 py-1 text-[10px] font-semibold text-hoja-tinta">Disponible</span>
            <span className="flex items-center gap-1 rounded-full border border-origen-pradera/50 px-2.5 py-1 text-[10px] font-semibold text-hoja-tinta"><MapPin className="h-3 w-3" />Entregamos en tu CP</span>
          </div>
          <p className="mt-2.5 flex items-start gap-2 text-[10px] leading-snug text-text-subtle"><Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-hoja-tinta" />Envío integrado a toda España, con seguimiento.</p>

          <div className="mt-3 flex items-center gap-2">
            <span className="flex h-10 items-center gap-3 rounded-xl border border-border-subtle px-3 text-sm font-bold text-origen-bosque">−<span>1</span>+</span>
            <span className="flex h-10 flex-1 items-center justify-center rounded-xl bg-origen-bosque px-1 text-[11px] font-bold whitespace-nowrap text-white xl:text-xs">Añadir a la cesta</span>
          </div>
        </div>
      </div>
    </PhoneFrame>
  );
}

/** Dos móviles solapados en escritorio (dentro de su columna); uno solo en pantallas pequeñas. */
export function AppPhones() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:w-[24rem] xl:w-[31rem]">
      <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-linear-to-br from-origen-menta/70 via-origen-pastel/40 to-origen-sol/30 blur-2xl" aria-hidden="true" />
      <div className="mx-auto w-[17.5rem] sm:w-[19rem] lg:relative lg:z-10 lg:mx-0 lg:mt-4 lg:w-[13rem] xl:w-[16rem] lg:-rotate-2">
        <ProductPhone />
      </div>
      <div className="absolute right-0 top-16 hidden w-[12.5rem] xl:top-20 xl:w-[15.5rem] rotate-3 lg:block">
        <CatalogPhone />
      </div>
    </div>
  );
}
