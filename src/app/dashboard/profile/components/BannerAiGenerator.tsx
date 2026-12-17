'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { Alert, AlertDescription, Button, Label, Textarea } from '@arcediano/ux-library';
import { AiAssistError, generateProfileBanner } from '@/lib/api/ai-assist';
import { checkProfileInput } from '@/lib/ai-assist/profile-input-check';
import { AI_CREDIT_COST, creditsLabel } from '@/lib/ai-assist/credit-costs';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { cn } from '@/lib/utils';
import { BannerHeroPreview } from './BannerHeroPreview';
import { dataUrlToFile } from '@/lib/profile/data-url';
import { clearPendingBanner, loadPendingBanner, savePendingBanner } from '@/lib/profile/pending-banner';

interface Props {
  /** Descripción inicial (lo que el productor ya ha contado en el asistente). */
  initialDescription?: string;
  businessName?: string;
  disabled?: boolean;
  /** Dentro de un diálogo que ya pone título, cabecera con «×» y pie: sin tarjeta, título ni cerrar propios. */
  embedded?: boolean;
  /** Abre ya el panel (p. ej. dentro de un diálogo) en vez de mostrar el botón. */
  initialOpen?: boolean;
  /** Se llama al cerrar el panel o tras usar la imagen. */
  onClose?: () => void;
  /** Avisa de si hay imágenes ya pagadas sin usar (para que el diálogo que lo contiene no se cierre sin avisar). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Cada vez que cambia, el contenedor pide salir (p. ej. clic fuera o Esc): con imágenes sin usar se pide confirmación. */
  leaveSignal?: number;
  /** Usa la imagen aceptada. Si lanza, se muestra el error y se puede reintentar sin generar (ni pagar) otra vez. */
  onAccept: (file: File, size: { width: number; height: number }) => void | Promise<void>;
}

type Generated = { dataUrl: string; width: number; height: number; token: string; attemptsLeft: number };

const COST = AI_CREDIT_COST.PHOTO;

/**
 * Alternativa cuando la foto no sirve o no hay: se crea una cabecera con IA a partir de lo que el productor cuenta.
 * Deja claro el coste y cuándo se cobra, enseña la imagen real (marcada como creada con IA) y solo se usa si la acepta.
 */
export function BannerAiGenerator({ initialDescription = '', businessName, disabled, initialOpen = false, embedded = false, onClose, onDirtyChange, leaveSignal = 0, onAccept }: Props) {
  // Lo ya creado (y pagado) y no usado se recupera si el diálogo se cerró o se volvió a montar.
  const restored = useRef(loadPendingBanner()).current;
  const [open, setOpen] = useState(initialOpen || !!restored);
  const [description, setDescription] = useState(restored?.description || initialDescription);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  /** Las imágenes creadas con este crédito (máx. 2: la segunda es gratis) y la elegida; se usa la elegida. */
  const [results, setResults] = useState<Generated[]>(restored?.images ?? []);
  const [selected, setSelected] = useState(restored ? Math.min(restored.selected, restored.images.length - 1) : 0);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const result: Generated | null = results[selected] ?? null;
  const latest: Generated | null = results[results.length - 1] ?? null;

  const dirty = results.length > 0;

  // Se guarda lo pendiente y se avisa al contenedor.
  useEffect(() => {
    savePendingBanner({ images: results, selected, description });
    onDirtyChange?.(dirty);
  }, [results, selected, description, dirty, onDirtyChange]);

  // Con una imagen ya pagada sin usar, recargar o cerrar la pestaña pide confirmación del navegador.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // El aviso sale arriba del todo: se trae a la vista aunque el cuerpo estuviera desplazado hacia la imagen.
  useEffect(() => {
    if (confirmLeave) confirmRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [confirmLeave]);

  function leave() {
    setConfirmLeave(false);
    setOpen(false);
    onClose?.();
  }

  function requestLeave() {
    if (dirty) setConfirmLeave(true);
    else leave();
  }

  // El contenedor pide salir (clic fuera, Esc…): mismo trato que el botón de cerrar.
  const lastSignal = useRef(leaveSignal);
  useEffect(() => {
    if (leaveSignal === lastSignal.current) return;
    lastSignal.current = leaveSignal;
    requestLeave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaveSignal]);

  async function generate() {
    setError(null);
    setQuestion(null);
    const check = checkProfileInput([description]);
    if (!check.ok) {
      setError(check.message);
      return;
    }
    setLoading(true);
    try {
      const res = await generateProfileBanner(description, latest?.token);
      if (res.status === 'NEEDS_INFO') {
        setQuestion(res.question);
        return;
      }
      const created: Generated = {
        dataUrl: `data:${res.mediaType};base64,${res.imageBase64}`,
        width: res.width,
        height: res.height,
        token: res.attemptToken,
        attemptsLeft: res.attemptsLeft,
      };
      // Se conserva la anterior para poder elegir entre las dos; la nueva queda seleccionada.
      const next = [...results, created].slice(-2);
      setResults(next);
      setSelected(next.length - 1);
    } catch (e) {
      setError(e instanceof AiAssistError ? e.message : 'No hemos podido crear la imagen. No se ha gastado ningún crédito.');
    } finally {
      setLoading(false);
    }
  }

  async function accept() {
    if (!result) return;
    setError(null);
    setLoading(true);
    try {
      await onAccept(dataUrlToFile(result.dataUrl, 'cabecera-ia.jpg'), { width: result.width, height: result.height });
      clearPendingBanner();
      setResults([]);
      setSelected(0);
      setConfirmLeave(false);
      setOpen(false);
      onClose?.();
    } catch (e) {
      const detail = e instanceof Error && e.message ? ` (${e.message})` : '';
      setError(`No se ha podido guardar la cabecera${detail}. Tu imagen sigue aquí: vuelve a pulsar «Usar» para reintentarlo, no se te cobrará otra vez.`);
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={cn(TINTED_BUTTON, 'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60 sm:w-auto')}
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        ¿No tienes una foto adecuada? Crear una con IA
      </button>
    );
  }

  return (
    <div
      className={cn('space-y-3', !embedded && 'rounded-2xl border border-border-subtle bg-surface p-4')}
      data-testid="banner-ai-generator"
    >
      {confirmLeave && (
        <div ref={confirmRef}>
        <Alert variant="warning" data-testid="banner-leave-confirm">
          <AlertDescription>
            <p className="font-semibold">Ya has pagado esta imagen y todavía no la has usado.</p>
            <p className="mt-1">
              Si sales, la guardamos mientras no recargues la página; si la recargas o cierras, se perderá y no se devuelve el crédito.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Button type="button" variant="primary" onClick={() => setConfirmLeave(false)}>Seguir aquí</Button>
              <Button type="button" variant="ghost" className={TINTED_BUTTON} onClick={leave}>Salir sin usarla</Button>
            </div>
          </AlertDescription>
        </Alert>
        </div>
      )}

      <div className="flex items-start justify-between gap-2">
        <div>
          {!embedded && <p className="text-sm font-semibold text-origen-bosque">Crear la cabecera con IA</p>}
          <p className="text-sm text-text-subtle">
            Cuéntanos a qué te dedicas y la IA creará una foto panorámica adaptada a tu tienda. Cuesta {creditsLabel(COST)} y se descuenta solo
            cuando recibes la imagen. Puedes generar una segunda opción sin coste extra.
          </p>
        </div>
        {!embedded && (
          <button type="button" aria-label="Cerrar" onClick={requestLeave} className="rounded-full p-2 text-text-subtle hover:bg-surface-alt">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="banner-ai-description">¿Qué produces y dónde?</Label>
        <Textarea
          id="banner-ai-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={1500}
          placeholder="Somos una pequeña explotación familiar dedicada a la producción de huevos camperos en la Sierra Norte de Madrid."
          className="resize-y bg-surface-alt text-base"
        />
        <p className="text-xs text-text-subtle">
          La imagen no incluirá texto, logotipos ni certificaciones, y se marcará como creada con IA. Después, crear el perfil con la IA cuesta{' '}
          {creditsLabel(AI_CREDIT_COST.PROFILE_REVIEW)} aparte.
        </p>
      </div>

      {question && (
        <Alert variant="warning">
          <AlertDescription>
            Para crear una buena imagen necesitamos un dato más: <strong>{question}</strong> Añádelo a la descripción. No se ha gastado ningún crédito.
          </AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}


      {result && (
        <div className="space-y-3">
          {results.length > 1 && (
            <div role="radiogroup" aria-label="Elige la imagen" className="grid grid-cols-2 gap-2">
              {results.map((option, index) => {
                const active = index === selected;
                return (
                  <button
                    key={option.token + index}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelected(index)}
                    disabled={loading}
                    className={cn(
                      'overflow-hidden rounded-xl border-2 bg-surface-alt text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:opacity-60',
                      active ? 'border-origen-bosque' : 'border-border-subtle hover:border-origen-pradera/60',
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={option.dataUrl} alt={`Opción ${index + 1}`} className="aspect-[3/1] w-full object-cover" />
                    <span className={cn('flex min-h-11 items-center justify-center gap-1.5 px-2 text-sm font-semibold', active ? 'text-origen-bosque' : 'text-text-subtle')}>
                      {active && <Check className="h-4 w-4" aria-hidden="true" />}
                      Opción {index + 1}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <BannerHeroPreview src={result.dataUrl} width={result.width} height={result.height} businessName={businessName} aiGenerated />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="primary" onClick={() => void accept()} disabled={loading} leftIcon={<Check className="h-4 w-4" aria-hidden="true" />}>
              {results.length > 1 ? `Usar la opción ${selected + 1}` : 'Usar esta imagen'}
            </Button>
            {latest && latest.attemptsLeft > 0 && (
              <Button type="button" variant="ghost" className={TINTED_BUTTON} onClick={() => void generate()} disabled={loading} leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
                Probar otra (sin coste extra)
              </Button>
            )}
          </div>
        </div>
      )}

      {results.length === 0 && (
        <Button type="button" variant="primary" onClick={() => void generate()} disabled={loading || description.trim().length < 10} leftIcon={loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}>
          {loading ? 'Creando la imagen…' : `Crear imagen (${creditsLabel(COST)})`}
        </Button>
      )}
    </div>
  );
}
