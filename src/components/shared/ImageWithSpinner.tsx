'use client';

import { useEffect, useRef, useState } from 'react';
import { ImageOff, Loader2 } from 'lucide-react';

interface Props {
  src: string;
  alt: string;
  className?: string;
}

/**
 * Imagen que enseña un spinner mientras carga (y un aviso si no se puede cargar), para que nunca quede un hueco vacío.
 *
 * Una imagen nueva (otro `src`) se monta de cero con `key`, así el estado vuelve a «cargando» sin efectos. Antes se reponía
 * con un `useEffect`: si la imagen ya estaba en caché, su evento `load` podía llegar ANTES de que React ejecutara ese efecto,
 * que entonces lo pisaba y dejaba el spinner girando para siempre con la imagen oculta (visto en Safari/iPhone con la cabecera
 * de «Mi negocio»). Por la misma razón, al montar se comprueba si el navegador ya la había terminado de cargar.
 */
export function ImageWithSpinner({ src, alt, className = '' }: Props) {
  return <LoadingImage key={src} src={src} alt={alt} className={className} />;
}

function LoadingImage({ src, alt, className }: Required<Props>) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const ref = useRef<HTMLImageElement>(null);

  // Si el `load`/`error` ya ocurrió antes de que React enganchara los manejadores, no volverá a dispararse.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? 'loaded' : 'error');
  }, []);

  return (
    <>
      {state === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center" role="status" data-testid="image-spinner">
          <Loader2 className="h-7 w-7 animate-spin text-white/90" aria-hidden="true" />
          <span className="sr-only">Cargando imagen…</span>
        </div>
      )}
      {state === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-white/90" role="alert">
          <ImageOff className="h-8 w-8" aria-hidden="true" />
          <span className="text-sm font-medium">No se ha podido cargar la imagen</span>
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        src={src}
        alt={alt}
        onLoad={() => setState('loaded')}
        onError={() => setState('error')}
        className={`${className} transition-opacity ${state === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
}
