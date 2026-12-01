import type { ElementType } from 'react';
import {
  ArrowRight, BadgeCheck, Camera, ChevronLeft, Heart, ClipboardList, CreditCard, HeartHandshake, MapPin, MessageCircle, Package, ShoppingBag, ShoppingBasket, Sparkles, Star,
  Store, Truck, Wand2,
} from 'lucide-react';
import { Reveal } from './Reveal';
import { MontejoHoneyScene, StatRing } from './SierraArt';
import { MUNICIPALITIES, PHONE_DISPLAY, REGISTER_URL, WHATSAPP_NUMBER, WHATSAPP_URL } from './constants';

function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-hoja-tinta">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-origen-bosque sm:text-4xl">{title}</h2>
      {children && <p className="mt-4 text-base leading-relaxed text-text-subtle sm:text-lg">{children}</p>}
    </div>
  );
}

/* ── Cifras clave (con gráfico) ──────────────────────────────────────────── */
export function SierraFacts() {
  const facts = [
    { ring: 1, big: '0 €', title: 'Alta gratuita', text: 'Sin cuota ni permanencia', label: 'Alta gratuita, sin cuota ni permanencia' },
    { ring: 0.25, big: '5 min', title: 'Registro sencillo', text: 'Un formulario, sin papeleo', label: 'Registro de unos cinco minutos' },
    { ring: 0.5, big: '24-48 h', title: 'Revisión personal', text: 'Una persona valida tu perfil', label: 'Revisión personal en 24 a 48 horas' },
    { ring: 1, big: 'España', title: 'Venta a todo el país', text: 'Con envíos integrados', label: 'Venta a toda España con envíos integrados' },
  ];
  return (
    <section className="relative -mt-12 pb-6 sm:-mt-16" aria-label="Lo esencial de un vistazo">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal>
          <ul className="grid grid-cols-2 gap-4 rounded-3xl border border-border-subtle bg-surface-alt p-5 shadow-xl sm:p-8 lg:grid-cols-4">
            {facts.map((f) => (
              <li key={f.title} className="text-center">
                <StatRing progress={f.ring} label={f.label}>{f.big}</StatRing>
                <p className="mt-3 text-sm font-bold text-origen-bosque">{f.title}</p>
                <p className="mt-0.5 text-xs text-text-subtle">{f.text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Por qué ─────────────────────────────────────────────────────────────── */
export function SierraWhy() {
  const items: { icon: ElementType; title: string; text: string }[] = [
    { icon: Store, title: 'Un escaparate propio', text: 'Tu perfil con tu historia, tu pueblo y tus productos, a la vista de compradores de toda España.' },
    { icon: ShoppingBasket, title: 'Ventas extra, sin complicaciones', text: 'Un canal más para vender, aparte de las ferias y el boca a boca. Sin web propia ni tienda online que mantener.' },
    { icon: HeartHandshake, title: 'Alguien a tu lado', text: 'Me tienes por WhatsApp para lo que necesites: crear tu cuenta, subir los productos, resolver dudas de envíos.' },
  ];
  return (
    <section className="py-16 sm:py-24" aria-labelledby="sierra-why">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <SectionTitle eyebrow="Por qué Origen" title="Producís muy bien. Falta que os encuentren.">
          En la Sierra del Rincón hay productos extraordinarios que casi nadie fuera del valle conoce. Origen es un sitio donde mostrarlos al público
          y, con un poco de suerte, vender algo más.
        </SectionTitle>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {items.map((it, i) => (
            <Reveal key={it.title} delay={i * 0.08}>
              <article className="h-full rounded-3xl border border-border-subtle bg-surface-alt p-7 shadow-subtle transition hover:-translate-y-1 hover:shadow-lg">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-br from-origen-pino to-origen-hoja text-white shadow-md">
                  <it.icon className="h-7 w-7" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-xl font-bold text-origen-bosque">{it.title}</h3>
                <p className="mt-2 leading-relaxed text-text-subtle">{it.text}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Del pueblo al comprador (gráfico de flujo) ─────────────────────────── */
export function SierraFlow() {
  const steps: { icon: ElementType; title: string; text: string }[] = [
    { icon: Package, title: 'Tu producto', text: 'Lo que ya haces cada día' },
    { icon: Camera, title: 'Una foto', text: 'Con el móvil es suficiente' },
    { icon: Wand2, title: 'Ficha con IA', text: 'El asistente la prepara' },
    { icon: Store, title: 'Tu tienda', text: 'Visible en Origen' },
    { icon: Truck, title: 'Pedido y envío', text: 'Cobro seguro y envío integrado' },
  ];
  return (
    <section className="bg-origen-pastel/40 py-16 sm:py-24" aria-labelledby="sierra-flow">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <SectionTitle eyebrow="Del pueblo al comprador" title="Cinco pasos, y tú solo haces el primero." />
        <ol className="relative mx-auto mt-14 grid max-w-5xl gap-8 lg:grid-cols-5 lg:gap-4">
          <div className="absolute left-[10%] right-[10%] top-8 hidden border-t-2 border-dashed border-origen-pradera/60 lg:block" aria-hidden="true" />
          {steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.08}>
              <li className="relative flex items-center gap-4 lg:flex-col lg:gap-3 lg:text-center">
                <span className="relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-origen-crema bg-origen-bosque text-white shadow-lg">
                  <s.icon className="h-7 w-7" aria-hidden="true" />
                  <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-origen-sol text-xs font-extrabold text-origen-bosque">{i + 1}</span>
                </span>
                <div>
                  <p className="text-base font-bold text-origen-bosque">{s.title}</p>
                  <p className="text-sm text-text-subtle">{s.text}</p>
                </div>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── Cómo se verá (mockup de móvil con producto de ejemplo) ──────────────── */
export function SierraPreview() {
  return (
    <section className="py-16 sm:py-24" aria-labelledby="sierra-preview">
      <div className="container mx-auto grid items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:px-8">
        <Reveal>
          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-linear-to-br from-origen-menta/60 to-origen-sol/30 blur-2xl" aria-hidden="true" />
            <div className="overflow-hidden rounded-[2.5rem] border-[10px] border-origen-oscuro bg-surface-alt shadow-2xl" role="img" aria-label="Ejemplo ilustrativo de la ficha de un producto de Montejo de la Sierra en Origen">
              {/* barra de estado y cabecera de la tienda */}
              <div className="flex items-center justify-between bg-surface-alt px-5 pb-1 pt-2.5 text-[10px] font-bold text-origen-bosque">
                <span>9:41</span>
                <span className="flex items-center gap-1" aria-hidden="true"><span className="h-1.5 w-3 rounded-sm bg-origen-bosque" /><span className="h-1.5 w-1.5 rounded-full bg-origen-bosque" /></span>
              </div>
              <div className="flex items-center justify-between border-b border-border-subtle px-4 pb-2.5 pt-1">
                <ChevronLeft className="h-4 w-4 text-origen-bosque" aria-hidden="true" />
                <span className="text-sm font-extrabold tracking-tight text-origen-bosque">Origen.</span>
                <span className="flex items-center gap-2.5 text-origen-bosque" aria-hidden="true"><Heart className="h-4 w-4" /><ShoppingBag className="h-4 w-4" /></span>
              </div>

              <div className="relative">
                <MontejoHoneyScene className="block aspect-[6/5] w-full" />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-origen-bosque shadow">
                  <MapPin className="h-3 w-3 text-hoja-tinta" aria-hidden="true" />Montejo de la Sierra
                </span>
                <span className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5" aria-hidden="true">
                  <span className="h-1.5 w-4 rounded-full bg-white" /><span className="h-1.5 w-1.5 rounded-full bg-white/60" /><span className="h-1.5 w-1.5 rounded-full bg-white/60" />
                </span>
              </div>

              <div className="space-y-2.5 px-4 pb-4 pt-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-hoja-tinta">Miel · Sierra del Rincón</p>
                  <p className="mt-0.5 text-lg font-extrabold leading-tight text-origen-bosque">Miel de montaña de Montejo</p>
                  <p className="text-[11px] text-text-subtle">Tarro de 500 g · Productor de Montejo de la Sierra</p>
                </div>
                <p className="text-xs leading-relaxed text-text-subtle">
                  Miel cruda de colmenas junto al hayedo. Cosechada en pequeñas tandas y envasada a mano, con todo el sabor de la sierra.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['Artesanal', 'Producción local', 'Envío a toda España'].map((t) => (
                    <span key={t} className="rounded-full bg-origen-pastel px-2.5 py-1 text-[10px] font-semibold text-hoja-tinta">{t}</span>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-border-subtle pt-3">
                  <div>
                    <p className="text-xl font-extrabold leading-none text-origen-bosque">9,50 €</p>
                    <p className="mt-0.5 text-[10px] text-text-subtle">19,00 €/kg · IVA incl.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-9 items-center gap-3 rounded-xl border border-border-subtle px-2.5 text-sm font-bold text-origen-bosque" aria-hidden="true">−<span>1</span>+</span>
                    <span className="rounded-xl bg-origen-bosque px-4 py-2.5 text-xs font-bold text-white">Añadir</span>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-4 text-center text-xs text-text-subtle">Ejemplo ilustrativo: el producto, la ilustración y el precio son de muestra.</p>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-hoja-tinta">Así se ve tu producto</p>
            <h2 id="sierra-preview" className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-origen-bosque sm:text-4xl">
              Una ficha cuidada, hecha a partir de una foto
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-text-subtle">
              No hace falta saber de ordenadores. Subes una foto de tu producto y el asistente de IA te prepara la ficha para que la revises y la
              ajustes a tu manera. Y si prefieres, lo hacemos juntos por WhatsApp.
            </p>
            <ul className="mt-6 space-y-3">
              {['Tu nombre, tu pueblo y tu historia, siempre a la vista', 'Fotos, descripción y precio, bajo tu control', 'Compradores de toda España, con pago seguro'].map((t) => (
                <li key={t} className="flex items-start gap-3 text-origen-bosque">
                  <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-origen-hoja" aria-hidden="true" />
                  <span className="font-medium">{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Qué incluye ─────────────────────────────────────────────────────────── */
export function SierraIncludes() {
  const items: { icon: ElementType; text: string; sub: string }[] = [
    { icon: Wand2, text: 'Fichas con ayuda de IA', sub: 'A partir de una foto de tu producto' },
    { icon: Store, text: 'Tu perfil con tu historia', sub: 'Tu pueblo, tu territorio y tu forma de trabajar' },
    { icon: ClipboardList, text: 'Panel de pedidos y stock', sub: 'Y tus facturas, en un solo sitio' },
    { icon: CreditCard, text: 'Cobros seguros con Stripe', sub: 'El dinero llega a tu cuenta' },
    { icon: Truck, text: 'Envíos integrados', sub: 'A toda España' },
    { icon: Star, text: 'Reseñas verificadas', sub: 'De clientes que de verdad te han comprado' },
  ];
  return (
    <section className="bg-origen-bosque py-16 text-white sm:py-24" aria-labelledby="sierra-includes">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-origen-sol">Qué incluye</p>
          <h2 id="sierra-includes" className="mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">Todo lo necesario para vender, sin montar nada</h2>
        </div>
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it, i) => (
            <Reveal key={it.text} delay={i * 0.06}>
              <li className="flex h-full items-start gap-4 rounded-2xl border border-white/15 bg-white/5 p-5 backdrop-blur-sm">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-origen-sol text-origen-bosque">
                  <it.icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-bold">{it.text}</p>
                  <p className="mt-0.5 text-sm text-white/80">{it.sub}</p>
                </div>
              </li>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Cómo empezamos ──────────────────────────────────────────────────────── */
export function SierraSteps() {
  const steps = [
    { title: 'Me escribes', text: 'Por WhatsApp, sin compromiso. Me cuentas qué produces y resolvemos tus dudas.' },
    { title: 'Te damos de alta', text: 'Un registro de unos 5 minutos. Si quieres, lo hacemos juntos. Una persona revisa tu perfil en 24-48 h.' },
    { title: 'Preparamos tu tienda', text: 'Subimos tus productos con ayuda del asistente de IA y cuidamos tu historia y tus fotos.' },
    { title: 'Llega tu primera venta', text: 'Recibes el pedido, lo preparas y Origen se encarga del cobro y del envío integrado.' },
  ];
  return (
    <section id="como" className="scroll-mt-4 py-16 sm:py-24" aria-labelledby="sierra-steps">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <SectionTitle eyebrow="Cómo empezamos" title="Paso a paso, y siempre acompañado" />
        <ol className="relative mx-auto mt-14 max-w-3xl space-y-10 border-l-2 border-origen-pradera/50 pl-8 sm:pl-10">
          {steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.06}>
              <li className="relative">
                <span className="absolute -left-[3.05rem] flex h-10 w-10 items-center justify-center rounded-full bg-origen-bosque text-base font-extrabold text-white shadow-md sm:-left-[3.3rem]">
                  {i + 1}
                </span>
                <h3 className="text-xl font-bold text-origen-bosque">{s.title}</h3>
                <p className="mt-1 leading-relaxed text-text-subtle">{s.text}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── Preguntas ───────────────────────────────────────────────────────────── */
export function SierraFaq() {
  const faqs = [
    { q: '¿Cuesta algo darse de alta?', a: 'No. El alta es gratuita, sin cuota ni permanencia. Si tienes cualquier duda sobre las condiciones, te las explico yo por WhatsApp antes de que decidas nada.' },
    { q: '¿Necesito tener una web o saber de informática?', a: 'No. Con el móvil y una foto de tu producto es suficiente. El asistente de IA te prepara la ficha y yo te echo una mano con lo que haga falta.' },
    { q: '¿Cómo cobro mis ventas?', a: 'Con Stripe, un sistema de pago seguro. El dinero llega a tu cuenta; te explico cómo configurarla paso a paso.' },
    { q: '¿Y los envíos?', a: 'Hay envíos integrados a toda España, así que no tienes que buscar tú el transportista.' },
    { q: '¿Cuántas ventas voy a conseguir?', a: 'No te voy a prometer cifras. Origen es un canal nuevo y estamos arrancando con los primeros productores de la sierra: es una forma más de darte a conocer y de conseguir alguna venta extra, sin riesgo ni permanencia.' },
    { q: '¿Qué productos puedo vender?', a: 'Productos de la sierra: miel, quesos, embutidos, aceite, conservas, frutas y hortalizas, y todo lo que elaboráis. Si dudas si el tuyo encaja, pregúntame.' },
  ];
  return (
    <section className="bg-origen-pastel/40 py-16 sm:py-24" aria-labelledby="sierra-faq">
      <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <SectionTitle eyebrow="Dudas habituales" title="Lo que suelen preguntarme" />
        <div className="mt-10 space-y-3">
          {faqs.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-border-subtle bg-surface-alt p-5 open:shadow-md">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-bold text-origen-bosque marker:hidden [&::-webkit-details-marker]:hidden">
                {f.q}
                <ArrowRight className="h-5 w-5 shrink-0 text-hoja-tinta transition-transform group-open:rotate-90" aria-hidden="true" />
              </summary>
              <p className="mt-3 leading-relaxed text-text-subtle">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Contacto final ──────────────────────────────────────────────────────── */
export function SierraContact() {
  return (
    <section className="relative isolate overflow-hidden bg-linear-to-br from-origen-bosque via-origen-pino to-origen-hoja py-16 text-white sm:py-24" aria-labelledby="sierra-contact">
      <div className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-origen-sol/20 blur-3xl" aria-hidden="true" />
      <div className="container mx-auto px-4 text-center sm:px-6 lg:px-8">
        <Sparkles className="mx-auto h-8 w-8 text-origen-sol" aria-hidden="true" />
        <h2 id="sierra-contact" className="mx-auto mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          Hablemos. Sin compromiso.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-white/90">
          Escríbeme un mensaje y te cuento cómo podemos mostrar tus productos al público. Te respondo yo.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="contact-whatsapp"
            className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-2xl bg-white px-8 text-base font-bold text-origen-bosque shadow-xl transition hover:-translate-y-0.5 hover:shadow-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-origen-sol"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            WhatsApp {PHONE_DISPLAY}
          </a>
          <a
            href={REGISTER_URL}
            data-testid="contact-register"
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-white/40 px-7 text-base font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-4 focus-visible:ring-origen-sol"
          >
            Prefiero abrir mi tienda yo mismo
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
        <p className="mt-6 text-sm text-white/80">
          También puedes llamarme: <a href={`tel:+${WHATSAPP_NUMBER}`} className="font-semibold text-white underline underline-offset-4">{PHONE_DISPLAY}</a>
        </p>
        <p className="mx-auto mt-10 max-w-2xl text-xs uppercase tracking-[0.18em] text-white/70">
          Montejo de la Sierra · Prádena del Rincón · La Hiruela · Horcajuelo de la Sierra · Puebla de la Sierra
        </p>
      </div>
    </section>
  );
}
