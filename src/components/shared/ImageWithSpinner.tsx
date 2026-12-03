'use client';

import { useEffect, useState } from 'react';
import { ImageOff, Loader2 } from 'lucide-react';

interface Props {
  src: string;
  alt: string;
  className?: string;
}

/** Imagen que enseña un spinner mientras carga (y un aviso si no se puede cargar), para que nunca quede un hueco vacío. */
export function ImageWithSpinner({ src, alt, className = '' }: Props) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');

  // Una imagen nueva (p. ej. tras subir otra cabecera) vuelve a mostrar el spinner.
  useEffect(() => {
    setState('loading');
  }, [src]);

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
        key={src}
        src={src}
        alt={alt}
        onLoad={() => setState('loaded')}
        onError={() => setState('error')}
        className={`${className} transition-opacity ${state === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
}
