'use client';

/**
 * Lo esencial de un vistazo para el productor: cuatro tarjetas con un gráfico propio cada una (moneda a 0 €, cronómetro de 5 min, línea de
 * 24-48 h y camino del pedido a toda España). Los gráficos se dibujan al entrar en pantalla y quedan quietos con «reducir movimiento».
 */

import type { ReactNode } from 'react';
import { motion, useReducedMotion, type TargetAndTransition } from 'framer-motion';
import { Check, MapPin, Truck } from 'lucide-react';
import { Reveal } from './Reveal';

const VIEW = { once: true, margin: '-40px' } as const;

/** Props de animación: de `from` a `to` al entrar en pantalla; sin movimiento, directamente en `to`. */
function useDraw() {
  const reduce = useReducedMotion();
  return (from: TargetAndTransition, to: TargetAndTransition, delay = 0) =>
    reduce
      ? { initial: false as const, animate: to }
      : { initial: from, whileInView: to, viewport: VIEW, transition: { duration: 1.1, delay, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] } };
}

/** 0 €: moneda con el importe y ondas que se abren alrededor. */
function CoinGraphic() {
  const draw = useDraw();
  return (
    <div className="relative mx-auto flex h-24 w-24 items-center justify-center" role="img" aria-label="Alta gratuita: cero euros">
      <motion.span className="absolute inset-0 rounded-full bg-origen-sol/25" {...draw({ scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1 })} aria-hidden="true" />
      <motion.span className="absolute inset-3 rounded-full bg-origen-sol/45" {...draw({ scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1 }, 0.15)} aria-hidden="true" />
      <motion.span
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-linear-to-br from-origen-sol to-[#e0a000] text-lg font-extrabold text-origen-bosque shadow-lg ring-4 ring-white"
        {...draw({ scale: 0.3, rotate: -40, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1 }, 0.3)}
        aria-hidden="true"
      >
        0 €
      </motion.span>
    </div>
  );
}

/** 5 min: cronómetro con el arco de un cuarto de hora recorriéndose. */
function StopwatchGraphic() {
  const draw = useDraw();
  const r = 34;
  return (
    <div className="relative mx-auto aspect-[8/9] h-24" role="img" aria-label="Registro de unos cinco minutos">
      <svg viewBox="0 0 80 90" className="h-full w-full" aria-hidden="true" focusable="false">
        <rect x="34" y="2" width="12" height="6" rx="2" className="fill-origen-bosque" />
        <g transform="rotate(-90 40 50)">
          <circle cx="40" cy="50" r={r} fill="none" strokeWidth="7" className="stroke-origen-pastel" />
          <motion.circle
            cx="40"
            cy="50"
            r={r}
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            className="stroke-origen-hoja"
            {...draw({ pathLength: 0 }, { pathLength: 0.25 })}
          />
        </g>
        <motion.g style={{ originX: 0.5, originY: 1 }} {...draw({ rotate: 0 }, { rotate: 90 }, 0.1)}>
          <line x1="40" y1="50" x2="40" y2="28" strokeWidth="4" strokeLinecap="round" className="stroke-origen-bosque" />
        </motion.g>
        <circle cx="40" cy="50" r="4" className="fill-origen-sol" />
      </svg>
    </div>
  );
}

/** 24-48 h: tres hitos (envías → revisión → listo) unidos por una línea que se rellena. */
function TimelineGraphic() {
  const draw = useDraw();
  const nodes = ['Envías', 'Revisión', 'Listo'];
  return (
    <div className="mx-auto w-full max-w-[11rem] pt-5" role="img" aria-label="Tu perfil se revisa en 24 a 48 horas">
      <div className="relative">
        <div className="absolute left-3.5 right-3.5 top-3 h-1.5 rounded-full bg-origen-pastel sm:left-7 sm:right-7" aria-hidden="true" />
        <motion.div
          className="absolute left-3.5 right-3.5 top-3 h-1.5 origin-left rounded-full bg-origen-hoja sm:left-7 sm:right-7"
          {...draw({ scaleX: 0 }, { scaleX: 1 })}
          aria-hidden="true"
        />
        <ol className="relative flex justify-between" aria-hidden="true">
          {nodes.map((n, i) => (
            <li key={n} className="flex w-7 flex-col items-center gap-1.5 sm:w-14">
              <motion.span
                className={`flex h-7 w-7 items-center justify-center rounded-full border-4 border-white text-white shadow ${i === nodes.length - 1 ? 'bg-origen-sol' : 'bg-origen-hoja'}`}
                {...draw({ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }, 0.25 + i * 0.35)}
              >
                {i === nodes.length - 1 ? <Check className="h-3.5 w-3.5 text-origen-bosque" strokeWidth={3.5} /> : <span className="h-2 w-2 rounded-full bg-white" />}
              </motion.span>
              <span className="hidden text-[10px] font-semibold text-text-subtle sm:block">{n}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** España: el pedido sale del pueblo y llega a su destino (camión que recorre el camino punteado hasta el pin). */
function RouteGraphic() {
  const draw = useDraw();
  return (
    <div className="mx-auto w-full max-w-[11rem] pt-6" role="img" aria-label="Venta a toda España con envíos integrados">
      <div className="relative px-1" aria-hidden="true">
        <div className="absolute left-5 right-6 top-1/2 -translate-y-1/2 border-t-2 border-dashed border-origen-pradera" />
        <div className="relative flex items-center justify-between">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-origen-pastel text-origen-bosque ring-4 ring-white">
            <span className="h-2.5 w-2.5 rounded-full bg-origen-bosque" />
          </span>
          <motion.span
            className="absolute left-0 flex h-9 w-9 items-center justify-center rounded-full bg-origen-bosque text-white shadow-lg ring-4 ring-white"
            {...draw({ left: '0%' }, { left: '34%' }, 0.2)}
          >
            <Truck className="h-[1.125rem] w-[1.125rem]" />
          </motion.span>
          <motion.span
            className="flex h-9 w-9 items-center justify-center rounded-full bg-origen-sol text-origen-bosque shadow ring-4 ring-white"
            {...draw({ scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1 }, 0.9)}
          >
            <MapPin className="h-[1.125rem] w-[1.125rem]" />
          </motion.span>
        </div>
      </div>
    </div>
  );
}

interface Fact {
  graphic: ReactNode;
  big: string;
  title: string;
  text: string;
  tint: string;
}

export function SierraFacts() {
  const facts: Fact[] = [
    { graphic: <CoinGraphic />, big: '0 €', title: 'Alta gratuita', text: 'Sin cuota ni permanencia', tint: 'from-origen-sol/15' },
    { graphic: <StopwatchGraphic />, big: '5 min', title: 'Registro sencillo', text: 'Un formulario, sin papeleo', tint: 'from-origen-pradera/25' },
    { graphic: <TimelineGraphic />, big: '24-48 h', title: 'Revisión personal', text: 'Una persona valida tu perfil', tint: 'from-origen-hoja/15' },
    { graphic: <RouteGraphic />, big: 'España', title: 'Venta a todo el país', text: 'Con envíos integrados', tint: 'from-origen-mandarina/15' },
  ];
  return (
    <section className="relative -mt-12 pb-6 sm:-mt-16" aria-label="Lo esencial de un vistazo">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal>
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {facts.map((f) => (
              <li key={f.title} className={`flex flex-col items-center rounded-3xl border border-border-subtle bg-white bg-linear-to-b ${f.tint} to-white p-4 text-center shadow-xl sm:p-6`}>
                <div className="flex h-28 w-full items-center justify-center">{f.graphic}</div>
                <p className="mt-2 text-3xl font-extrabold leading-none tracking-tight text-origen-bosque sm:text-4xl">{f.big}</p>
                <p className="mt-2 text-sm font-bold text-origen-bosque sm:text-base">{f.title}</p>
                <p className="mt-0.5 text-xs leading-snug text-text-subtle sm:text-sm">{f.text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
