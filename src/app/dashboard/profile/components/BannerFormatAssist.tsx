'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { Alert, AlertDescription } from '@arcediano/ux-library';
import { AiAssistError, adaptPhotoWithAi, getAiAssistQuota } from '@/lib/api/ai-assist';
import type { AiAssistQuota } from '@/lib/ai-assist/label-proposal';
import { AI_CREDIT_COST, creditsLabel } from '@/lib/ai-assist/credit-costs';
import { BannerAiGenerator } from './BannerAiGenerator';
import { AddCreditsModal } from '@/app/dashboard/products/components/ai-onboarding/AddCreditsModal';
import { AiProgressSteps, useStageProgress } from '@/app/dashboard/products/components/ai-onboarding/AiProgressSteps';

interface Props {
  /** La imagen rechazada. */
  file: File;
  /** Por qué no sirve como cabecera. */
  message: string;
  /** La imagen ya adaptada por la IA: el llamador la sube como si la hubiera elegido el productor. */
  onAdapted: (file: File) => void | Promise<void>;
  onDismiss: () => void;
  /** false cuando adaptarla quedaría mal: no se ofrece gastar crédito. */
  canAdapt?: boolean;
  /** Lo que el productor ya ha contado de su negocio: precarga la descripción de la cabecera creada con IA. */
  businessDescription?: string;
  businessName?: string;
}

const STAGES = ['Preparando tu foto', 'Dejándola panorámica (3:1)'];

/**
 * Error de la imagen de cabecera + ayuda del asistente: la cabecera tiene que ser panorámica; si la foto no lo es, el
 * asistente la deja en formato (sin deformarla) por 1 crédito, que solo se cobra si se entrega.
 */
export function BannerFormatAssist({ file, message, onAdapted, onDismiss, canAdapt = true, businessDescription, businessName }: Props) {
  const [quota, setQuota] = useState<AiAssistQuota | null>(null);
  const [adapting, setAdapting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCredits, setShowCredits] = useState(false);
  const [generating, setGenerating] = useState(false);
  const stage = useStageProgress(STAGES.length, 6000, adapting);

  const refreshQuota = useCallback(() => {
    getAiAssistQuota().then(setQuota).catch(() => undefined);
  }, []);
  useEffect(refreshQuota, [refreshQuota]);

  const remaining = quota ? Math.max(0, quota.total - quota.used) : null;

  async function adapt() {
    if (adapting) return;
    if (quota && quota.total - quota.used < AI_CREDIT_COST.PHOTO) {
      setShowCredits(true);
      return;
    }
    setAdapting(true);
    setError(null);
    try {
      const adapted = await adaptPhotoWithAi(file, 'banner');
      refreshQuota();
      await onAdapted(adapted);
    } catch (e) {
      if (e instanceof AiAssistError && e.code === 'AI_PRODUCER_QUOTA_EXCEEDED') setShowCredits(true);
      else setError(e instanceof AiAssistError ? e.message : 'No hemos podido adaptar la imagen. No se ha gastado ningún crédito.');
    } finally {
      setAdapting(false);
    }
  }

  return (
    <div data-testid="banner-format-assist" className="space-y-2">
      <Alert variant="error">
        <AlertDescription>
          <p>{message}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            {canAdapt && (
              <button
                type="button"
                onClick={() => void adapt()}
                disabled={adapting}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-origen-bosque px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-origen-pino disabled:opacity-60"
              >
                {adapting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
                {adapting ? 'Adaptando…' : `Adaptar con IA (${creditsLabel(AI_CREDIT_COST.PHOTO)})`}
              </button>
            )}
            <button
              type="button"
              onClick={onDismiss}
              disabled={adapting}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-origen-pastel/60 px-4 py-2 text-sm font-medium text-hoja-tinta hover:bg-origen-pastel disabled:opacity-60"
            >
              Elegir otra imagen
            </button>
          </div>
          {adapting ? (
            <AiProgressSteps stages={STAGES} current={stage} className="mt-2 sm:max-w-xs" />
          ) : canAdapt ? (
            <p className="mt-2 text-sm text-text-subtle">
              La dejamos panorámica sin deformarla. Solo se cobra si la imagen sale bien
              {remaining !== null ? ` · te ${remaining === 1 ? 'queda' : 'quedan'} ${creditsLabel(remaining)}` : ''}.
            </p>
          ) : (
            <p className="mt-2 text-sm text-text-subtle">No se ha gastado ningún crédito.</p>
          )}
          {!canAdapt && !adapting && !generating && (
            <button
              type="button"
              onClick={() => setGenerating(true)}
              className="mt-3 inline-flex min-h-11 items-center gap-2 text-left text-sm font-semibold text-hoja-tinta underline underline-offset-2 hover:text-origen-bosque"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden />
              ¿No tienes otra foto? Crea una con IA · {creditsLabel(AI_CREDIT_COST.PHOTO)}
            </button>
          )}
          {error && <p role="alert" className="mt-2 text-sm font-medium text-feedback-danger-text">{error}</p>}
        </AlertDescription>
      </Alert>
      {!canAdapt && generating && (
        <BannerAiGenerator
          initialOpen
          initialDescription={businessDescription}
          businessName={businessName}
          onClose={() => setGenerating(false)}
          onAccept={(generated) => onAdapted(generated)}
        />
      )}
      <AddCreditsModal
        open={showCredits}
        onOpenChange={setShowCredits}
        onCreditsPurchased={() => {
          setShowCredits(false);
          refreshQuota();
        }}
      />
    </div>
  );
}
