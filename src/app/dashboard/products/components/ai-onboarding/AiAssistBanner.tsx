/**
 * @component AiAssistBanner
 * @description Aviso destacado, al principio del alta manual de producto, que
 * explica que se puede crear el producto con ayuda de la IA en unos sencillos
 * pasos (petición del humano, 2026-11-05: sustituye al botón suelto "Probar
 * IA"). Se puede plegar a una versión compacta, pero nunca desaparece: el
 * acceso al asistente siempre queda a la vista.
 */
'use client';

import { useEffect, useState } from 'react';
import { Camera, FileText, Sparkles } from 'lucide-react';
import { Button } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import { AiCreditsPanel } from './AiCreditsPanel';
import { AI_CREDIT_COST, creditsLabel } from '@/lib/ai-assist/credit-costs';

const COLLAPSED_STORAGE_KEY = 'origen-ai-assist-banner-collapsed';

interface AiAssistBannerProps {
  quota: { used: number; total: number; free?: number; purchased?: number };
  onStart: () => void;
  onRecharge: () => void;
  className?: string;
}

const BENEFITS = [
  { icon: Camera, title: 'Foto lista para vender', text: 'Fondo limpio y luz de estudio, sin cambiar tu producto.' },
  { icon: FileText, title: 'Textos que convencen', text: 'Descripción, origen y elaboración redactados por ti, con tono comercial.' },
];

export function AiAssistBanner({ quota, onStart, onRecharge, className }: AiAssistBannerProps) {
  const remaining = Math.max(0, quota.total - quota.used);
  const [collapsed, setCollapsed] = useState(false);

  // Leído en cliente tras montar para no desajustar la hidratación.
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSED_STORAGE_KEY) === '1');
    } catch {
      // Sin almacenamiento: el banner se muestra desplegado.
    }
  }, []);

  const setCollapsedPersisted = (value: boolean) => {
    setCollapsed(value);
    try {
      if (value) localStorage.setItem(COLLAPSED_STORAGE_KEY, '1');
      else localStorage.removeItem(COLLAPSED_STORAGE_KEY);
    } catch {
      // Preferencia no persistida; sigue funcionando en esta visita.
    }
  };

  if (remaining < AI_CREDIT_COST.PRODUCT) {
    return <AiCreditsPanel quota={quota} onRecharge={onRecharge} className={className} />;
  }

  if (collapsed) {
    // Versión plegada: sigue siendo un reclamo, no un aviso gris. Bloque de marca (bosque) con
    // el beneficio por delante y un único botón claro; el texto va en blanco sobre el color de marca.
    return (
      <section
        data-testid="ai-assist-banner-compact"
        aria-label="Crear el producto con ayuda de la IA"
        className={cn(
          'flex flex-col gap-4 rounded-[28px] bg-origen-bosque p-5 text-white shadow-origen sm:flex-row sm:items-center sm:justify-between sm:p-6',
          className,
        )}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-snug sm:text-xl">Vende más con una ficha que enamora</p>
            <p className="mt-1 text-sm text-white/80">
              La IA mejora tu foto y redacta tu descripción en unos 5 minutos. Tú revisas antes de publicar.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:items-end">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onStart}
            leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
          >
            Crear con IA
          </Button>
          <button
            type="button"
            onClick={() => setCollapsedPersisted(false)}
            className="min-h-11 text-sm font-medium text-white/85 underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            Ver cómo funciona
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="ai-assist-banner"
      aria-labelledby="ai-assist-banner-title"
      // Banner hero (guía de diseño 1.3/4): rounded-[28px], card blanca con borde de acento.
      className={cn('rounded-[28px] border border-origen-pradera/25 bg-surface-alt p-5 shadow-sm sm:p-6', className)}
    >
      <div className="flex flex-col gap-5">
        {/* Directo y orientado a vender: qué consigue el productor, no cómo funciona. */}
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-origen-pradera/15">
            <Sparkles className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="ai-assist-banner-title" className="text-lg font-semibold leading-snug text-origen-bosque sm:text-xl">
              Una ficha mejor vende más
            </h2>
            <p className="mt-1 text-sm text-text-subtle sm:text-base">
              La foto y el texto deciden la compra. Deja que la IA los mejore en unos 5 minutos; tú revisas antes de publicar.
            </p>
          </div>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Qué mejora la IA">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-2xl bg-origen-pastel/40 p-3.5">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-origen-bosque" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-origen-bosque">{title}</p>
                <p className="mt-0.5 text-sm text-text-subtle">{text}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={onStart}
            leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
          >
            Empezar con el asistente
          </Button>
          <Button type="button" variant="ghost" onClick={() => setCollapsedPersisted(true)}>
            Prefiero rellenarlo a mano
          </Button>
        </div>

        <p className="text-xs text-text-subtle" data-testid="ai-assist-banner-credits">
          Te {remaining === 1 ? 'queda' : 'quedan'} <strong className="text-origen-bosque">{remaining}</strong>{' '}
          {remaining === 1 ? 'crédito' : 'créditos'} · un producto cuesta {creditsLabel(AI_CREDIT_COST.PRODUCT)}, solo se usan si la ficha se crea.{' '}
          <button
            type="button"
            onClick={onRecharge}
            className="font-semibold text-origen-bosque underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
          >
            Recargar créditos
          </button>
        </p>
      </div>
    </section>
  );
}
