/**
 * @component VoiceInputButton
 * @description Dictado por voz para los campos de texto del asistente: muchos productores escriben poco desde el
 * móvil, y hablar con sus palabras da mejores respuestas. Usa el reconocimiento de voz del navegador (no sube audio a
 * nuestros servidores y no cuesta nada); si el navegador no lo soporta, el botón no aparece. Cada frase reconocida se
 * entrega a `onText` para que el campo la añada al final.
 */

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<RecognitionResultLike>;
}
interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => RecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Añade un fragmento dictado al texto actual con un solo espacio de separación. */
export function appendDictation(current: string, chunk: string): string {
  const text = chunk.trim();
  if (!text) return current;
  if (!current.trim()) return text.charAt(0).toUpperCase() + text.slice(1);
  return `${current.replace(/\s+$/, '')} ${text}`;
}

export function VoiceInputButton({
  onText,
  label = 'Dictar',
  className,
}: {
  onText: (text: string) => void;
  /** Qué se dicta, para el nombre accesible ("Dictar tu historia"). */
  label?: string;
  className?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  // Se decide tras montar: en servidor no hay `window` y no debe desajustar la hidratación.
  useEffect(() => {
    setSupported(getRecognitionCtor() !== null);
    return () => recognitionRef.current?.abort();
  }, []);

  const stop = useCallback(() => recognitionRef.current?.stop(), []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    setError('');
    const rec = new Ctor();
    rec.lang = 'es-ES';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const result = e.results[i];
        if (result.isFinal) onTextRef.current(result[0].transcript);
      }
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError('No tenemos permiso para usar el micrófono. Actívalo en el navegador y vuelve a probar.');
      } else if (e.error && e.error !== 'no-speech' && e.error !== 'aborted') {
        setError('No hemos podido escucharte. Prueba otra vez o escribe tu respuesta.');
      }
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, []);

  if (!supported) return null;

  return (
    <div className={cn('flex flex-col items-start gap-1', className)}>
      <button
        type="button"
        onClick={listening ? stop : start}
        aria-pressed={listening}
        aria-label={listening ? `Parar el dictado: ${label}` : `${label} con la voz`}
        data-testid="voice-input-button"
        className={cn(
          'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera',
          listening
            ? 'border-origen-cereza/50 bg-origen-cereza/10 text-feedback-danger-text'
            : 'border-border-subtle bg-surface-alt text-origen-bosque hover:bg-origen-pradera/10',
        )}
      >
        {listening ? <Square className="h-4 w-4 fill-current" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
        {listening ? 'Parar (te estamos escuchando…)' : 'Hablar en vez de escribir'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-feedback-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
