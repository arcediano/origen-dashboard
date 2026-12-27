/**
 * @component AiProductWizard
 * @description "Origen Assist" como formulario guiado por pasos (2026-11-05,
 * pantalla de fotos por secciones 2026-11-14): sustituye al chat. Primero una
 * única pantalla con una sección clara por imagen (producto, tabla
 * nutricional, ingredientes, conservación) — no una conversación libre.
 * Después, el productor responde pregunta a pregunta lo que la IA necesite
 * para completar la ficha (con aclaraciones de qué hará con cada respuesta),
 * revisa un resumen y, con un único envío, el backend lee las etiquetas,
 * redacta los textos comerciales y crea el producto en borrador. Al terminar
 * redirige a su ficha.
 */
'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Loader2, Sparkles } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle, Badge, Button, Card, Progress } from '@arcediano/ux-library';
import { resizeLabelImage } from '@/lib/ai-assist/resize-label-image';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { AiAssistError, createAssistedProduct, getAssistedProductStatus } from '@/lib/api/ai-assist';
import { AiProgressSteps } from './AiProgressSteps';
import {
  QUESTION_STEP_IDS,
  WIZARD_STEP_IDS,
  WIZARD_STEP_LABELS,
  buildAssistedProductInput,
  firstInvalidStep,
  validateStep,
  type WizardStepId,
} from '@/lib/ai-assist/assisted-product';
import { useAssistedProductForm, type PhotoKey } from './useAssistedProductForm';
import { AiWizardStepper } from './AiWizardStepper';
import {
  DetailsStep,
  ImagesStep,
  IntroStep,
  OriginStep,
  ProductStep,
  ProductionStep,
  ReviewStep,
} from './AiWizardSteps';
import { AI_CREDIT_COST, creditsLabel } from '@/lib/ai-assist/credit-costs';

interface AiProductWizardProps {
  quota: { used: number; total: number } | null;
  /** Salir del asistente y rellenar el producto a mano. */
  onManual: () => void;
  onRecharge?: () => void;
}

const PROGRESS_MESSAGES = [
  'Subiendo tus fotos…',
  'Leyendo tus etiquetas…',
  'Redactando tu ficha con un tono cuidado…',
  'Preparando tu borrador…',
];
const PROGRESS_INTERVAL_MS = 7000;
/** Si la respuesta se pierde (conexión móvil), se consulta el estado del intento antes de dar el error por bueno. */
const RECOVERY_POLL_MS = 5000;
const RECOVERY_ATTEMPTS = 14;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const newRequestId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/** Errores en los que el backend puede haber terminado aunque el navegador no lo sepa. */
const isLostResponse = (error: unknown) =>
  error instanceof AiAssistError &&
  (error.status === 0 ||
    error.status === 408 ||
    error.status === 502 ||
    error.status === 504 ||
    error.code === 'AI_REQUEST_IN_PROGRESS');

function friendlyError(error: unknown): string {
  if (error instanceof AiAssistError) {
    switch (error.code) {
      case 'AI_PRODUCER_QUOTA_EXCEEDED':
        return 'No tienes créditos suficientes del asistente para este paso. Recarga para seguir usándolo, o rellena este producto a mano.';
      case 'AI_PRODUCER_BUDGET_REACHED':
        return 'Has alcanzado tu límite mensual de uso de la IA. Se renueva el mes que viene; mientras tanto puedes crear el producto rellenándolo a mano.';
      case 'AI_MONTHLY_CAP_REACHED':
      case 'AI_DISABLED':
      case 'AI_NOT_CONFIGURED':
        return 'El asistente no está disponible ahora mismo. Puedes crear el producto rellenándolo a mano.';
      case 'AI_CALL_FAILED':
        return 'No hemos podido completar el proceso. No se te ha cobrado nada: puedes reintentarlo o crear el producto a mano.';
      default:
        break;
    }
    // Sin respuesta a tiempo: el backend puede haber terminado igualmente, así que se avisa antes de reintentar.
    if (error.status === 0 || error.status === 408 || error.status === 504) {
      return 'No hemos podido confirmar que tu producto se creara. Puedes reintentarlo: si ya estaba creado no se duplicará ni se cobrará dos veces. También puedes mirar en «Mis productos».';
    }
    return error.message;
  }
  return error instanceof Error ? error.message : 'Algo ha ido mal.';
}

export function AiProductWizard({ quota, onManual, onRecharge }: AiProductWizardProps) {
  const router = useRouter();
  const { step, setStep, text, updateText, photos, setPhoto, recoveredAnswers, clearDraft } = useAssistedProductForm();
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);
  const [recovering, setRecovering] = useState(false);
  /** Un identificador por intento: se conserva entre reintentos para no crear ni cobrar dos veces. */
  const requestIdRef = useRef<string | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const remainingCredits = quota ? Math.max(0, quota.total - quota.used) : null;
  const quotaExhausted = remainingCredits !== null && remainingCredits < AI_CREDIT_COST.PRODUCT;
  const stepIndex = WIZARD_STEP_IDS.indexOf(step);
  const questionIndex = QUESTION_STEP_IDS.indexOf(step) + 1;
  const isReview = step === 'review';
  const validationInput = { ...text, hasProductPhoto: !!photos.product };

  useEffect(() => {
    if (!isSubmitting) return;
    setMessageIndex(0);
    const timer = window.setInterval(
      () => setMessageIndex((i) => Math.min(i + 1, PROGRESS_MESSAGES.length - 1)),
      PROGRESS_INTERVAL_MS,
    );
    return () => window.clearInterval(timer);
  }, [isSubmitting]);

  // Al cambiar de paso, volver al principio del formulario y llevar el foco allí (lectores de pantalla y móvil).
  useEffect(() => {
    frameRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    frameRef.current?.focus({ preventScroll: true });
  }, [step]);

  const goTo = (target: WizardStepId) => {
    setStepError(null);
    setSubmitError(null);
    setStep(target);
  };

  const handleNext = () => {
    const error = validateStep(step, validationInput);
    if (error) {
      setStepError(error);
      return;
    }
    goTo(WIZARD_STEP_IDS[Math.min(stepIndex + 1, WIZARD_STEP_IDS.length - 1)]);
  };

  const handleBack = () => {
    if (stepIndex > 0) goTo(WIZARD_STEP_IDS[stepIndex - 1]);
  };

  /** La respuesta se perdió: el producto puede estar ya creado. Se consulta su estado hasta confirmarlo. */
  const recoverLostResponse = async (requestId: string, original: unknown) => {
    setRecovering(true);
    try {
      for (let attempt = 0; attempt < RECOVERY_ATTEMPTS; attempt += 1) {
        await wait(RECOVERY_POLL_MS);
        try {
          const status = await getAssistedProductStatus(requestId);
          if (status.status === 'completed' && status.productId) {
            return { productId: status.productId, charged: true as const, nutritionSource: status.nutritionSource ?? null };
          }
          if (status.status === 'failed' || status.status === 'unknown') break;
        } catch {
          // Sin conexión todavía: se sigue intentando durante la ventana de recuperación.
        }
      }
      throw original;
    } finally {
      setRecovering(false);
    }
  };

  const handleSubmit = async () => {
    const invalid = firstInvalidStep(validationInput);
    if (invalid) {
      goTo(invalid);
      setStepError(validateStep(invalid, validationInput));
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    setQuotaExceeded(false);
    try {
      const resize = async (key: PhotoKey) => {
        const photo = photos[key];
        return photo ? resizeLabelImage(photo.file) : undefined;
      };
      const [product, nutrition, ingredients, conservation] = await Promise.all(
        (['product', 'nutrition', 'ingredients', 'conservation'] as const).map(resize),
      );
      requestIdRef.current ??= newRequestId();
      const requestId = requestIdRef.current;
      let result;
      try {
        result = await createAssistedProduct({
          ...buildAssistedProductInput(text, {
            product: product as NonNullable<typeof product>,
            nutrition,
            ingredients,
            conservation,
          }),
          clientRequestId: requestId,
        });
      } catch (error) {
        if (!isLostResponse(error)) throw error;
        result = await recoverLostResponse(requestId, error);
      }
      requestIdRef.current = null;
      clearDraft();
      setIsRedirecting(true);
      // Siempre se informa de dónde salió la nutrición (label / usda / none) para que la ficha lo explique.
      const nutritionParam = `&nutrition=${result.nutritionSource ?? 'none'}`;
      // `charged: false`: la IA no llegó a ejecutarse (p. ej. sin créditos suficientes) y no se cobró nada; la ficha lo explica.
      const aiParam = result.charged === false ? '&ai=skipped' : '';
      // `formats=1`: dijo que vende en más de un formato → la ficha pone «añadir formatos» como siguiente paso.
      const formatsParam = text.multipleFormats ? '&formats=1' : '';
      router.push(`/dashboard/products/${result.productId}?fromAssistant=1${nutritionParam}${aiParam}${formatsParam}`);
    } catch (error) {
      setSubmitError(friendlyError(error));
      setQuotaExceeded(error instanceof AiAssistError && error.code === 'AI_PRODUCER_QUOTA_EXCEEDED');
      setIsSubmitting(false);
    }
  };

  const pickPhoto = (key: PhotoKey) => (file: File) => {
    setStepError(null);
    return setPhoto(key, file);
  };

  if (isSubmitting || isRedirecting) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <Card variant="elevated" className="flex flex-col items-center gap-5 p-8 text-center sm:p-14" aria-busy="true">
          <Loader2 className="h-9 w-9 animate-spin text-origen-bosque" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-origen-bosque">
            {isRedirecting ? 'Preparando tu ficha…' : recovering ? 'Comprobando que tu producto se haya creado' : 'Origen Assist está creando tu producto'}
          </h2>
          {isRedirecting || recovering ? (
            <p role="status" aria-live="polite" className="text-sm text-text-subtle">
              {isRedirecting ? 'Te llevamos a revisarla.' : 'Se ha cortado la conexión, pero tu producto puede estar ya creado. No cierres esta página.'}
            </p>
          ) : (
            <AiProgressSteps stages={PROGRESS_MESSAGES} current={messageIndex} className="mx-auto max-w-xs" />
          )}
          {!isRedirecting && (
            <p className="text-sm text-text-subtle">Puede tardar hasta un minuto y medio. No cierres esta página.</p>
          )}
        </Card>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="w-full space-y-4 sm:space-y-6"
    >
      {step !== 'intro' && (
        <div className="rounded-2xl border border-border-subtle bg-surface-alt p-3 shadow-sm sm:p-4 xl:hidden">
          <Progress
            value={questionIndex}
            max={QUESTION_STEP_IDS.length}
            showLabel
            label={`Paso ${questionIndex} de ${QUESTION_STEP_IDS.length} · ${WIZARD_STEP_LABELS[step]}`}
            size="sm"
          />
        </div>
      )}

      <Card variant="elevated" className="overflow-hidden p-0">
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle bg-origen-pastel/40 px-4 py-3 sm:px-8 sm:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface-alt text-origen-bosque shadow-sm">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="truncate text-sm font-semibold text-origen-bosque">Origen Assist</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {remainingCredits !== null && (
              <span className="hidden text-xs font-medium text-text-subtle sm:inline" data-testid="ai-wizard-credits">
                {remainingCredits === 1 ? '1 crédito disponible' : `${remainingCredits} créditos disponibles`}
              </span>
            )}
            <Badge variant="neutral" size="xs" className="shrink-0">
              {step === 'intro' ? 'Asistente de IA' : 'En curso'}
            </Badge>
          </div>
        </div>

        {step !== 'intro' && (
          <AiWizardStepper
            step={step}
            onGoTo={goTo}
            className="hidden border-b border-border-subtle bg-surface-alt px-8 py-2 xl:block"
          />
        )}

        <div ref={frameRef} tabIndex={-1} className="p-4 outline-none sm:p-8">
          {step === 'intro' && <IntroStep remainingCredits={remainingCredits} />}
          {step === 'images' && (
            <ImagesStep
              photos={photos}
              name={text.name}
              recoveredAnswers={recoveredAnswers}
              onPick={(key, file) => pickPhoto(key)(file)}
              onRemove={(key) => setPhoto(key, null)}
              onName={(value) => updateText('name', value)}
            />
          )}
          {step === 'product' && (
            <ProductStep value={text.productDescription} onChange={(v) => updateText('productDescription', v)} />
          )}
          {step === 'origin' && <OriginStep value={text.originStory} onChange={(v) => updateText('originStory', v)} />}
          {step === 'production' && (
            <ProductionStep value={text.productionProcess} onChange={(v) => updateText('productionProcess', v)} />
          )}
          {step === 'details' && <DetailsStep state={text} onChange={updateText} />}
          {step === 'review' && (
            <ReviewStep state={text} photos={photos} remainingCredits={remainingCredits} onEdit={goTo} />
          )}

          {stepError && (
            <p role="alert" className="mt-4 text-sm font-medium text-feedback-danger">
              {stepError}
            </p>
          )}

          {quotaExhausted && (
            <Alert variant="warning" className="mt-4">
              <AlertTitle>Sin créditos</AlertTitle>
              <AlertDescription>
                <p>Recarga créditos para usar el asistente, o crea el producto a mano.</p>
              </AlertDescription>
            </Alert>
          )}

          {submitError && (
            <Alert variant={quotaExceeded ? 'warning' : 'error'} className="mt-4">
              <AlertTitle>
                {quotaExceeded ? 'Sin créditos' : 'No se ha podido crear el producto'}
              </AlertTitle>
              <AlertDescription>
                <p>{submitError}</p>
                {quotaExceeded && onRecharge && (
                  <Button type="button" variant="primary" size="sm" className="mt-2 w-auto" onClick={onRecharge}>
                    Recargar créditos
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border-subtle bg-surface-alt/40 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-4">
          <div className="flex items-center gap-2">
            {step !== 'intro' && (
              <Button
                type="button"
                variant="secondary"
                className={TINTED_BUTTON}
                onClick={handleBack}
                leftIcon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
              >
                Atrás
              </Button>
            )}
            <Button type="button" variant="ghost" className={TINTED_BUTTON} onClick={onManual}>
              Prefiero hacerlo a mano
            </Button>
          </div>

          {isReview ? (
            <Button
              type="button"
              variant="primary"
              onClick={handleSubmit}
              disabled={quotaExhausted}
              leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
            >
              Crear mi producto con IA
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              onClick={handleNext}
              disabled={quotaExhausted}
              rightIcon={<ChevronRight className="h-4 w-4" aria-hidden="true" />}
            >
              {step === 'intro' ? 'Empezar' : 'Siguiente'}
            </Button>
          )}
        </div>
      </Card>
    </motion.div>
  );
}
