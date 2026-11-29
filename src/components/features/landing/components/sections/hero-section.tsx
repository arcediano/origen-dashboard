// components/register/HeroSection.tsx
/**
 * Hero Section Mejorado - v2.0.0
 * @version 2.0.0 - Manual de Marca v3.0 + Solución solapamiento móvil
 * @description Sección hero con overlay optimizado y tarjeta de registro con colores oficiales
 * @author Equipo de Desarrollo Origen
 * @updated Marzo 2026
 *
 * @important CORRECCIONES v2.0.0:
 *   - Solucionado solapamiento en móvil: indicador oculto al hacer scroll
 *   - Manual de marca v3.0 aplicado correctamente
 */

/**
 * Hero de la landing de captación de productores (/auth/register).
 * @version 3.0.0 - Revisión de diseño 2026-11-29: vende el portal y sus beneficios (tienda, IA, cobros, envíos);
 * sin hablar de comisiones hasta que el productor se suscribe. Sin datos de «progreso» ni prueba social inventados.
 */

'use client';

import { Button, StatHighlightCard } from '@arcediano/ux-library';
import {
  ArrowRight, Sparkles, Clock, ShieldCheck, Globe, CheckCircle, Wand2, ClipboardList, CreditCard, Truck, Store, Star, Phone,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import { scrollToRegistration } from '../../scroll-to-registration';

const STATS = [
  { value: 'Gratis', label: 'Alta', icon: Sparkles, sublabel: 'Sin cuota ni permanencia', gradient: 'hoja' as const },
  { value: '24-48h', label: 'Aprobación', icon: Clock, sublabel: 'Revisión personal', gradient: 'hoja' as const },
  { value: 'España', label: 'Cobertura', icon: Globe, sublabel: 'Vende a todo el país', gradient: 'bosque' as const },
  { value: 'IA', label: 'Asistente', icon: Wand2, sublabel: 'Crea tus fichas con una foto', gradient: 'bosque' as const },
];

const SHOP_INCLUDES = [
  { icon: Wand2, text: 'Fichas de producto con ayuda de IA' },
  { icon: Store, text: 'Tu perfil con tu historia y tu territorio' },
  { icon: ClipboardList, text: 'Panel de pedidos, stock y facturas' },
  { icon: CreditCard, text: 'Cobros seguros con Stripe' },
  { icon: Truck, text: 'Envíos integrados a toda España' },
  { icon: Star, text: 'Reseñas verificadas de tus clientes' },
];

export function HeroSection() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return (
    <section className="relative lg:min-h-[85vh] md:min-h-[75vh] min-h-[70vh] flex items-center overflow-hidden">
      {/* Background con overlay mejorado */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 z-0">
          <Image
            src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=70"
            alt="Agricultor cosechando productos frescos directamente de la tierra"
            fill
            className="object-cover object-center"
            priority
            quality={85}
            sizes="100vw"
            style={{
              objectPosition: isMobile ? 'center 45%' : 'center 35%'
            }}
          />
        </div>

        {/* OVERLAY - Verde Bosque sólido con opacidad controlada (v3.0) */}
        <div className="absolute inset-0 z-10">
          <div
            className="absolute inset-0"
            style={{
              background: isMobile
                ? 'linear-gradient(to bottom, rgba(27, 67, 50, 0.88) 0%, rgba(27, 67, 50, 0.80) 30%, rgba(27, 67, 50, 0.70) 60%, rgba(27, 67, 50, 0.55) 100%)'
                : 'linear-gradient(135deg, rgba(27, 67, 50, 0.92) 0%, rgba(27, 67, 50, 0.82) 30%, rgba(27, 67, 50, 0.70) 70%, rgba(27, 67, 50, 0.55) 100%)'
            }}
          />

          {/* Gradiente inferior sutil */}
          <div
            className="absolute bottom-0 left-0 right-0 h-1/4 opacity-30"
            style={{
              background: 'linear-gradient(to top, rgba(241, 250, 238, 0.15) 0%, transparent 80%)',
              mask: 'linear-gradient(to top, black 0%, transparent 100%)'
            }}
          />
        </div>
      </div>

      {/* Contenido principal */}
      <div className="container mx-auto px-4 md:px-6 py-8 md:py-12 lg:py-16 relative z-30">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row items-center gap-6 lg:gap-8 xl:gap-10">

            {/* Columna izquierda - Contenido principal */}
            <div className="flex-1 w-full lg:w-7/12">
              {/* Badge destacado */}
              <div className="inline-flex items-center gap-2 bg-surface-alt/25 backdrop-blur-sm rounded-full px-4 py-2 md:py-2.5 mb-4 md:mb-5 border border-white/40 max-w-max shadow-lg">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-origen-hoja" />
                  <span className="text-xs md:text-sm font-semibold text-white whitespace-nowrap">
                    Para productores locales
                  </span>
                </div>
                <CheckCircle className="w-3.5 h-3.5 text-origen-hoja" />
              </div>

              {/* Título */}
              <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold mb-4 md:mb-5 leading-tight text-white drop-shadow-xl">
                Vende tus productos
                <span className="block text-white mt-1 md:mt-2 drop-shadow-2xl">
                  a toda España
                </span>
              </h1>

              {/* Descripción */}
              <p className="text-sm sm:text-base md:text-lg text-white/95 mb-6 md:mb-7 max-w-xl leading-relaxed drop-shadow-md">
                Abre tu tienda online en Origen y llega a consumidores que buscan producto local.
                Nosotros te ayudamos con las fichas, las fotos, los cobros y los envíos
                para que tú te dediques a lo que mejor sabes: producir.
              </p>

              {/* Stats destacadas */}
              <div className="mb-6 md:mb-7">
                <div className="grid grid-cols-2 gap-3 md:gap-4">
                  {STATS.map((stat, index) => {
                    const Icon = stat.icon;
                    return (
                      <StatHighlightCard
                        key={index}
                        icon={<Icon className="w-5 h-5 md:w-6 md:h-6" />}
                        value={stat.value}
                        label={stat.label}
                        sublabel={stat.sublabel}
                        gradient={stat.gradient}
                      />
                    );
                  })}
                </div>
              </div>

              {/* CTA principal y social proof */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <Button
                  variant="primary"
                  size="lg"
                  rightIcon={<ArrowRight className="w-5 h-5 shrink-0" />}
                  className="h-auto text-sm sm:text-base md:text-lg px-5 sm:px-8 md:px-10 py-3 sm:py-4 rounded-xl transition-all duration-300 transform hover:-translate-y-0.5 w-full sm:w-auto font-semibold border-2 border-white/30 whitespace-nowrap"
                  onClick={scrollToRegistration}
                >
                  Empezar registro gratuito
                </Button>

                <ul className="flex flex-col gap-1.5 text-white/90 text-xs sm:text-sm" aria-label="Garantías">
                  <li className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-origen-pradera shrink-0" aria-hidden="true" /> Productores verificados</li>
                  <li className="flex items-center gap-2"><Phone className="w-4 h-4 text-origen-pradera shrink-0" aria-hidden="true" /> Te atiende una persona, por teléfono</li>
                </ul>
              </div>
            </div>

            {/* Columna derecha - solo escritorio: qué incluye tu tienda (el formulario real está más abajo) */}
            <div className="hidden lg:block flex-1 w-full lg:w-5/12 mt-8 lg:mt-0">
              <div className="relative">
                <div className="absolute -inset-1 bg-origen-bosque/5 rounded-3xl blur-xl" />
                <div className="relative bg-surface-alt rounded-3xl p-7 shadow-2xl border border-border">
                  <div className="mb-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-origen-hoja mb-1">Tu tienda en Origen</p>
                    <h2 className="text-2xl font-bold text-origen-bosque leading-tight">Todo lo que necesitas para vender online</h2>
                  </div>
                  <ul className="space-y-3 mb-6">
                    {SHOP_INCLUDES.map(({ icon: Icon, text }) => (
                      <li key={text} className="flex items-center gap-3 rounded-xl bg-origen-crema/50 p-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-origen-hoja/15 text-origen-bosque">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="text-sm font-medium text-origen-bosque">{text}</span>
                      </li>
                    ))}
                  </ul>
                  <Button variant="primary" size="lg" fullWidth rightIcon={<ArrowRight className="w-5 h-5 shrink-0" />} onClick={scrollToRegistration}>
                    Quiero abrir mi tienda
                  </Button>
                  <p className="mt-3 text-center text-xs text-muted-foreground">
                    Registro totalmente online • Sin permanencia • Aprobación en 24-48h
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

HeroSection.displayName = 'HeroSection';
