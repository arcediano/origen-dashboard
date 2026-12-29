import Image from 'next/image';
import { ArrowDown, MessageCircle, Phone } from 'lucide-react';
import { PHONE_DISPLAY, WHATSAPP_NUMBER, whatsappUrl, type TerritoryLandingConfig } from './config';

export function TerritoryHero({ config: c }: { config: TerritoryLandingConfig }) {
  return (
    <section className="relative isolate flex min-h-[88vh] items-center overflow-hidden bg-[#0f3a2c]" aria-labelledby="territory-hero-title">
      {/* Foto de un pueblo de la sierra al amanecer (generada con IA, ilustrativa). Móvil: ocupa la parte baja, debajo del texto, centrada en el vecino; desde sm, todo el fondo */}
      {c.heroImage ? (
        <>
          <div className="absolute inset-x-0 bottom-0 -z-10 h-[52%] sm:inset-0 sm:h-full" aria-hidden="true">
            <Image src={c.heroImage} alt="" fill priority sizes="100vw" className="object-cover object-[80%_center] sm:object-center" />
          </div>
          <div className="absolute inset-x-0 bottom-0 -z-10 h-[52%] bg-linear-to-b from-[#0f3a2c] via-[#0f3a2c]/30 to-transparent sm:hidden" aria-hidden="true" />
        </>
      ) : (
        <div className="absolute inset-0 -z-10 bg-linear-to-br from-origen-bosque via-origen-pino to-origen-hoja" aria-hidden="true">
          <div className="absolute -right-32 top-10 h-96 w-96 rounded-full bg-origen-sol/25 blur-3xl" />
          <div className="absolute -bottom-24 left-1/4 h-80 w-80 rounded-full bg-origen-pradera/30 blur-3xl" />
        </div>
      )}
      <div className="absolute inset-0 -z-10 hidden bg-linear-to-r from-origen-bosque/85 via-origen-bosque/50 to-origen-bosque/5 sm:block" aria-hidden="true" />

      <div className="container mx-auto px-4 pb-44 pt-20 sm:px-6 sm:pb-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-surface-alt/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-white backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-origen-sol" aria-hidden="true" />
            {c.heroEyebrow}
          </p>

          <h1 id="territory-hero-title" className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">
            {c.heroTitle}
            <span className="block text-origen-sol">{c.heroAccent}</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/90 sm:text-xl">
            {c.heroIntro} <strong className="font-semibold text-white">{c.heroIntroStrong}</strong>
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <a
              href="#contacto"
              data-testid="hero-contact"
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-origen-sol px-7 text-base font-bold text-origen-bosque shadow-xl transition hover:-translate-y-0.5 hover:shadow-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-white"
            >
              Quiero que me contactéis
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href={whatsappUrl(c)}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="hero-whatsapp"
              className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-2xl border border-white/40 px-7 text-base font-semibold text-white transition hover:bg-surface-alt/10 focus:outline-none focus-visible:ring-4 focus-visible:ring-origen-sol"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              Escríbeme por WhatsApp
            </a>
          </div>

          <p className="mt-5 flex items-center gap-2 text-sm text-white/85">
            <Phone className="h-4 w-4" aria-hidden="true" />
            O llámame al <a href={`tel:+${WHATSAPP_NUMBER}`} className="font-semibold text-white underline underline-offset-4">{PHONE_DISPLAY}</a>
          </p>
        </div>
      </div>

      <p className="absolute inset-x-0 bottom-20 hidden px-4 text-center text-xs font-medium uppercase tracking-[0.2em] text-white/80 sm:bottom-24 sm:block">
        {c.areasShort.join('  ·  ')}
      </p>
    </section>
  );
}
