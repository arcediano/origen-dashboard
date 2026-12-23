/**
 * Landing de captación (/auth/register): vende el portal y sus beneficios y NO habla de comisiones hasta que el
 * productor está suscrito (petición del humano, 2026-11-29). Se comprueba el texto de todas las secciones.
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock('@arcediano/ux-library', () => ({
  Button: ({ children, onClick, rightIcon: _r, fullWidth: _f, variant: _v, size: _s, ...rest }: any) => (
    <button type="button" onClick={onClick} {...rest}>{children}</button>
  ),
  StatHighlightCard: ({ value, label, sublabel }: any) => <div>{value} {label} {sublabel}</div>,
  MobileScrollSlider: ({ children }: any) => <div>{children}</div>,
}));

import { HeroSection } from '@/components/features/landing/components/sections/hero-section';
import { BenefitsSection } from '@/components/features/landing/components/sections/benefits-section';
import { AiAssistantSection } from '@/components/features/landing/components/sections/ai-assistant-section';
import { ProcessSection } from '@/components/features/landing/components/sections/process-section';
import { FaqSection, LANDING_FAQS } from '@/components/features/landing/components/sections/faq-section';
import { MobileStickyCta } from '@/components/features/landing/components/mobile-sticky-cta';

const FORBIDDEN = /comisi|\d+\s?%|solo pagas|pagan cuando|sin costes ocultos|tarifa/i;

function Landing() {
  return (
    <div>
      <HeroSection />
      <BenefitsSection />
      <AiAssistantSection />
      <ProcessSection />
      <FaqSection />
      <MobileStickyCta />
    </div>
  );
}

describe('landing de productores', () => {
  it('no menciona comisiones, porcentajes ni condiciones económicas en ninguna sección', () => {
    const { container } = render(<Landing />);
    expect(container.textContent).not.toMatch(FORBIDDEN);
  });

  it('las preguntas frecuentes tampoco tratan importes y se despliegan con teclado/ratón nativos', () => {
    expect(LANDING_FAQS.map((f) => `${f.q} ${f.a}`).join(' ')).not.toMatch(FORBIDDEN);
    const { container } = render(<FaqSection />);
    expect(container.querySelectorAll('details')).toHaveLength(LANDING_FAQS.length);
  });

  it('avisa antes de registrarse de que la venta se activa tras la verificación y qué se pedirá', () => {
    const { container } = render(<Landing />);
    const text = container.textContent ?? '';
    expect(text).toContain('completas tu verificación como vendedor');
    const faq = LANDING_FAQS.find((f) => f.q.includes('empezar a vender'));
    expect(faq?.a).toMatch(/situación censal/);
    expect(faq?.a).toMatch(/Stripe/);
    expect(faq?.a).toMatch(/declaración responsable/);
    expect(faq?.a).toMatch(/no se publican ni reciben pedidos/);
  });

  it('vende el portal: IA, cobros, envíos, panel y reseñas', () => {
    const { container } = render(<Landing />);
    const text = container.textContent ?? '';
    for (const word of ['Asistente con IA', 'Stripe', 'Envíos', 'Alta gratuita', 'Reseñas']) {
      expect(text).toContain(word);
    }
  });

  it('todos los botones de la landing llevan al formulario de registro', () => {
    const scrollIntoView = vi.fn();
    const form = document.createElement('section');
    form.id = 'registration-form';
    form.scrollIntoView = scrollIntoView;
    document.body.appendChild(form);
    render(<Landing />);
    const ctas = screen.getAllByRole('button').filter((b) => /registro gratuito|abrir mi tienda|quiero|probarlo/i.test(b.textContent ?? ''));
    expect(ctas.length).toBeGreaterThanOrEqual(5);
    ctas.forEach((b) => fireEvent.click(b));
    expect(scrollIntoView).toHaveBeenCalledTimes(ctas.length);
    form.remove();
  });
});
