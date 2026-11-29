/**
 * CTA fijo inferior de la landing en móvil: aparece al pasar el hero y se esconde cuando el formulario de registro
 * ya está a la vista (o en pantallas >= md). Lleva siempre al formulario.
 */
'use client';

import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@arcediano/ux-library';
import { scrollToRegistration } from '../scroll-to-registration';

export function MobileStickyCta() {
  const [pastHero, setPastHero] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > window.innerHeight * 0.8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const form = document.getElementById('registration-form');
    let io: IntersectionObserver | undefined;
    if (form && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([entry]) => setFormVisible(entry.isIntersecting), { threshold: 0.05 });
      io.observe(form);
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      io?.disconnect();
    };
  }, []);

  const visible = pastHero && !formVisible;
  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface-alt/95 px-4 pt-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur md:hidden transition-transform duration-300 ${visible ? 'translate-y-0' : 'translate-y-full'}`}
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))' }}
    >
      <Button size="lg" className="w-full text-white !text-white" tabIndex={visible ? 0 : -1} rightIcon={<ArrowRight className="h-5 w-5" />} onClick={scrollToRegistration}>
        Abrir mi tienda gratis
      </Button>
    </div>
  );
}
