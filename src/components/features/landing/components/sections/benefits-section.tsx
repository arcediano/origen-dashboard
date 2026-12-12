// components/register/BenefitsSection.tsx
/**
 * Beneficios de vender en Origen (landing de captación). Revisión 2026-11-29: solo capacidades reales del portal
 * y sin ninguna referencia a comisiones (se explican cuando el productor ya está suscrito).
 */
'use client';

import { ADS_ENABLED } from '@/lib/ads-enabled';
import { Users, Wand2, CreditCard, Truck, Package, Megaphone, CheckCircle, ArrowRight, Phone, BadgeCheck, Handshake } from 'lucide-react';
import { Button, MobileScrollSlider } from '@arcediano/ux-library';
import { scrollToRegistration } from '../../scroll-to-registration';

export function BenefitsSection() {
  const benefits = [
    {
      icon: Users,
      title: 'Clientes que buscan lo local',
      description: 'Tu tienda con tu historia y tu territorio, visible en la web y en la app móvil de Origen.',
      features: ['Perfil propio de productor', 'Web y app móvil', 'Reseñas verificadas'],
    },
    {
      icon: Wand2,
      title: 'Asistente con IA',
      description: 'Sube una foto y el asistente te prepara la ficha del producto. También mejora tus fotos y te ayuda a contar tu historia.',
      features: ['Ficha completa desde una foto', 'Fotos listas para vender', 'Perfil redactado contigo'],
    },
    {
      icon: CreditCard,
      title: 'Cobros seguros',
      description: 'El cliente paga con tarjeta con Stripe y el importe llega a tu cuenta, con tus pedidos y facturas ordenados.',
      features: ['Pago seguro con Stripe', 'Cobro en tu cuenta', 'Facturas en tu panel'],
    },
    {
      icon: Truck,
      title: 'Envíos sin complicaciones',
      description: 'Envíos integrados con seguimiento, o reparto propio si prefieres llevarlo tú.',
      features: ['Envío integrado', 'Reparto propio opcional', 'Seguimiento del pedido'],
    },
    {
      icon: Package,
      title: 'Todo bajo control',
      description: 'Gestiona productos, precios, stock y pedidos desde un panel sencillo, también desde el móvil.',
      features: ['Alertas de stock', 'Venta por unidades o a granel', 'Estadísticas de ventas'],
    },
    {
      icon: Megaphone,
      title: 'Más visibilidad',
      description: ADS_ENABLED
        ? 'Tus productos de temporada tienen su escaparate en la home, y puedes destacarlos con publicidad si quieres.'
        : 'Tus productos de temporada tienen su escaparate en la home de Origen.',
      features: ADS_ENABLED ? ['Escaparate de temporada', 'Publicidad opcional', 'Campañas de email'] : ['Escaparate de temporada', 'Campañas de email'],
    },
  ];

  const BenefitCard = ({ benefit }: { benefit: typeof benefits[0] }) => {
    const Icon = benefit.icon;
    return (
      <div className="group relative h-full">
        <div className="absolute inset-0 bg-linear-to-br from-origen-bosque/4 to-origen-hoja/5 rounded-2xl transform group-hover:scale-[1.02] transition-transform duration-300" />
        <div className="relative bg-surface-alt rounded-2xl p-5 md:p-8 shadow-lg border border-border group-hover:border-origen-hoja group-hover:shadow-xl transition-all duration-300 h-full">
          <div className="w-11 h-11 md:w-16 md:h-16 rounded-xl md:rounded-2xl bg-linear-to-br from-origen-crema to-origen-pastel flex items-center justify-center mb-3 md:mb-6 group-hover:scale-110 transition-transform duration-300">
            <Icon className="w-5 h-5 md:w-8 md:h-8 text-origen-bosque" />
          </div>
          <h3 className="text-base md:text-2xl font-bold text-origen-bosque mb-1.5 md:mb-4">
            {benefit.title}
          </h3>
          <p className="text-muted-foreground text-xs md:text-base mb-3 md:mb-6 leading-relaxed">
            {benefit.description}
          </p>
          <div className="space-y-1.5 md:space-y-3">
            {benefit.features.map((feature, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-origen-hoja/10 flex items-center justify-center shrink-0">
                  <CheckCircle className="w-2.5 h-2.5 text-origen-hoja" />
                </div>
                <span className="text-xs md:text-sm text-foreground">{feature}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="py-10 md:py-16 lg:py-20">
      <div className="container mx-auto px-4 md:px-6">
        {/* Cabecera */}
        <div className="text-center max-w-4xl mx-auto mb-7 md:mb-16">
          <div className="inline-flex items-center gap-2 bg-origen-pastel text-origen-bosque rounded-full px-4 py-2 mb-3 md:mb-6 border border-origen-hoja/30">
            <CheckCircle className="w-4 h-4 text-origen-hoja" />
            <span className="text-sm font-semibold">Tu tienda online, lista en días</span>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold text-origen-bosque mb-2 md:mb-6">
            Todo para vender online, sin complicaciones
          </h2>
          {/* Solo visible en desktop */}
          <p className="hidden md:block text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Te damos las herramientas y el acompañamiento para que vender por internet
            sea tan fácil como atender a tus clientes de siempre.
          </p>
        </div>

        {/* Móvil: slider deslizable */}
        <div className="md:hidden">
          <MobileScrollSlider cardWidthClass="w-[80vw]">
            {benefits.map((benefit, index) => (
              <BenefitCard key={index} benefit={benefit} />
            ))}
          </MobileScrollSlider>
        </div>

        {/* Desktop: grid */}
        <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
          {benefits.map((benefit, index) => (
            <BenefitCard key={index} benefit={benefit} />
          ))}
        </div>

        {/* Tranquilidad + CTA */}
        <div className="mt-8 md:mt-16 mx-auto max-w-4xl rounded-3xl border border-origen-hoja/30 bg-surface-alt p-6 md:p-10 shadow-origen text-center">
          <ul className="grid gap-4 md:grid-cols-3 text-left md:text-center mb-6 md:mb-8">
            {[
              { icon: BadgeCheck, title: 'Alta gratuita', sub: 'Sin cuotas de entrada ni permanencia' },
              { icon: Handshake, title: 'Revisión personal', sub: 'Una persona del equipo valida tu perfil en 24-48h' },
              { icon: Phone, title: 'Soporte cercano', sub: 'Llámanos de lunes a viernes, de 9:00 a 18:00' },
            ].map(({ icon: Icon, title, sub }) => (
              <li key={title} className="flex md:flex-col items-start md:items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-origen-pastel text-origen-bosque">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-bold text-origen-bosque text-base">{title}</h3>
                  <p className="text-muted-foreground text-sm">{sub}</p>
                </div>
              </li>
            ))}
          </ul>
          <Button size="lg" className="w-full md:w-auto text-white !text-white" onClick={scrollToRegistration}>
            <span className="flex items-center justify-center gap-2">
              Quiero abrir mi tienda
              <ArrowRight className="w-4 h-4 md:w-5 md:h-5" />
            </span>
          </Button>
        </div>
      </div>
    </section>
  );
}
