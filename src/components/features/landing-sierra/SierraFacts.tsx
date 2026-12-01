'use client';

/**
 * Lo esencial, contado como una conversación entre vecinos: las cuatro dudas que suele tener un productor (coste, dificultad, qué pasa después
 * y a quién vende) con su respuesta en primera persona. Cada mensaje aparece en su turno al entrar en pantalla y se muestra todo de golpe
 * con «reducir movimiento». Cierra con un acceso directo a WhatsApp para preguntar lo que falte.
 */

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { WHATSAPP_URL } from './constants';

interface Exchange {
  question: string;
  answer: ReactNode;
}

const EXCHANGES: Exchange[] = [
  { question: '¿Cuánto cuesta darse de alta?', answer: <>Nada. <b>Sin cuotas ni permanencia.</b></> },
  { question: 'Yo de ordenadores no sé mucho…', answer: <>No hace falta. Es <b>un formulario de unos 5 minutos</b> y, si quieres, lo rellenamos juntos.</> },
  { question: '¿Y luego qué pasa?', answer: <>Una persona de Origen <b>revisa tu perfil y te contesta en uno o dos días</b>.</> },
  { question: '¿A quién le vendo?', answer: <>A gente de <b>toda España</b>. Tú preparas el pedido; el cobro y el envío los gestiona Origen.</> },
];

function Bubble({ side, order, children }: { side: 'ask' | 'answer'; order: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  const motionProps = reduce
    ? { initial: false as const }
    : {
        initial: { opacity: 0, y: 14, scale: 0.97 },
        whileInView: { opacity: 1, y: 0, scale: 1 },
        viewport: { once: true, margin: '-30px' },
        transition: { duration: 0.45, delay: order * 0.28, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
      };
  const isAsk = side === 'ask';
  return (
    <motion.li
      className={
        isAsk
          ? 'max-w-[85%] self-start rounded-[1.4rem] rounded-tl-md border border-border-subtle bg-white px-5 py-3 text-base leading-snug text-origen-oscuro shadow-sm sm:text-lg'
          : 'max-w-[90%] self-end rounded-[1.4rem] rounded-tr-md bg-origen-pastel px-5 py-3 text-base leading-snug text-origen-bosque sm:text-lg'
      }
      {...motionProps}
    >
      {children}
    </motion.li>
  );
}

export function SierraFacts() {
  return (
    <section className="relative -mt-12 pb-6 sm:-mt-16" aria-labelledby="sierra-facts-title">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl rounded-[2rem] border border-border-subtle bg-origen-crema p-5 shadow-xl sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-hoja-tinta">Antes de empezar</p>
          <h2 id="sierra-facts-title" className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-origen-bosque sm:text-3xl">
            Hablamos claro, como entre vecinos
          </h2>

          <ul className="mt-6 flex flex-col gap-3">
            {EXCHANGES.flatMap((e, i) => [
              <Bubble key={`q${i}`} side="ask" order={i * 2}>{e.question}</Bubble>,
              <Bubble key={`a${i}`} side="answer" order={i * 2 + 1}>{e.answer}</Bubble>,
            ])}
          </ul>

          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 flex min-h-14 items-center gap-3 rounded-full border border-border-subtle bg-white py-2 pl-5 pr-2 shadow-sm transition hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-origen-sol"
          >
            <span className="min-w-0 flex-1 text-sm text-text-subtle sm:text-base">¿Alguna duda más? <b className="font-semibold text-origen-bosque">Escríbeme…</b></span>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" focusable="false">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.8 14.17c-.25.69-1.45 1.32-2 1.37-.51.05-1 .24-3.36-.7-2.84-1.12-4.65-4.02-4.79-4.21-.14-.19-1.14-1.52-1.14-2.9 0-1.38.72-2.06.98-2.34.25-.28.55-.35.74-.35.19 0 .37 0 .54.01.17.01.41-.07.64.49.25.58.83 2.01.9 2.16.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.29-.12.57.17.28.74 1.22 1.59 1.97 1.09.97 2.01 1.27 2.29 1.41.28.14.45.12.62-.07.17-.19.72-.84.91-1.13.19-.28.38-.24.64-.14.26.1 1.65.78 1.93.92.28.14.47.21.54.33.07.12.07.69-.18 1.38z" />
              </svg>
            </span>
            <span className="sr-only">Abrir WhatsApp</span>
          </a>
        </div>
      </div>
    </section>
  );
}
