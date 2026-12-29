'use client';

/**
 * Lo esencial de un vistazo para el productor: cuatro tarjetas con un icono grande cada una (alta, contacto, respuesta y envíos), con el dato
 * clave en el título. Los iconos aparecen con un pequeño rebote al entrar en pantalla y quedan quietos con «reducir movimiento».
 */

import type { ElementType } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Clock, HandHeart, PackageCheck, UserCheck } from 'lucide-react';
import { Reveal } from './Reveal';

interface Fact {
  icon: ElementType;
  title: string;
  text: string;
  /** Degradado del icono y tinte suave de la tarjeta. */
  tile: string;
  tint: string;
}

const FACTS: Fact[] = [
  { icon: HandHeart, title: 'Alta gratuita', text: 'Sin cuota ni permanencia', tile: 'from-origen-sol to-[#e0a000] text-origen-bosque', tint: 'from-origen-sol/15' },
  { icon: Clock, title: 'Registro en 5 min', text: 'Un formulario, sin papeleo', tile: 'from-origen-pradera to-origen-hoja text-white', tint: 'from-origen-pradera/25' },
  { icon: UserCheck, title: 'Revisión en 24‑48 h', text: 'Una persona valida tu perfil', tile: 'from-origen-hoja to-origen-pino text-white', tint: 'from-origen-hoja/15' },
  { icon: PackageCheck, title: 'Venta a toda España', text: 'Tú gestionas tus pedidos y envíos', tile: 'from-origen-pino to-origen-bosque text-white', tint: 'from-origen-mandarina/15' },
];

function IconTile({ fact, index }: { fact: Fact; index: number }) {
  const reduce = useReducedMotion();
  const Icon = fact.icon;
  const motionProps = reduce
    ? { initial: false as const }
    : {
        initial: { scale: 0.5, opacity: 0, rotate: -12 },
        whileInView: { scale: 1, opacity: 1, rotate: 0 },
        viewport: { once: true, margin: '-40px' },
        transition: { type: 'spring' as const, stiffness: 220, damping: 14, delay: 0.15 + index * 0.1 },
      };
  return (
    <div className="relative flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28" aria-hidden="true">
      <span className="absolute inset-0 rounded-[2rem] bg-surface-alt/70 ring-1 ring-black/5" />
      <motion.span
        className={`relative flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-3xl bg-linear-to-br shadow-lg ring-4 ring-white sm:h-20 sm:w-20 ${fact.tile}`}
        {...motionProps}
      >
        <Icon className="h-9 w-9 sm:h-10 sm:w-10" strokeWidth={2} />
      </motion.span>
    </div>
  );
}

export function TerritoryFacts() {
  return (
    <section className="relative -mt-12 pb-6 sm:-mt-16" aria-label="Lo esencial de un vistazo">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal>
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {FACTS.map((f, i) => (
              <li key={f.title} className={`flex flex-col items-center rounded-3xl border border-border-subtle bg-surface-alt bg-linear-to-b ${f.tint} to-white p-4 text-center shadow-xl sm:p-6`}>
                <IconTile fact={f} index={i} />
                <p className="mt-4 text-base font-extrabold leading-tight text-origen-bosque sm:text-xl">{f.title}</p>
                <p className="mt-1.5 text-xs leading-snug text-text-subtle sm:text-sm">{f.text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
