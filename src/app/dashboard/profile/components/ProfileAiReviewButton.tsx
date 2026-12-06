/**
 * @component ProfileAiReviewButton
 * @description "Mejorar con IA" del perfil comercial ("Mi negocio", petición
 * del humano, 2026-11-08, ampliado a fotos y hecho más prominente
 * 2026-11-09): gasta 2 créditos del asistente para revisar los textos ya
 * escritos (eslogan, historia, filosofía de producción, bienestar animal) Y,
 * si hay, hasta 3 fotos (la primera de cada galería: equipo, entorno,
 * proceso), y propone mejoras -- de redacción para el texto, de luz/nitidez
 * para las fotos (nunca genera una escena nueva). La IA solo sugiere -- el
 * productor acepta o descarta cada sugerencia por separado; nada se aplica
 * al formulario hasta que el propio productor lo acepta, y nada se guarda de
 * verdad hasta que pulsa "Guardar" en el resto de la página.
 *
 * `variant="banner"` (usado en "Mi negocio") muestra un aviso destacado al
 * principio de la página, igual de prominente que `AiAssistBanner` en el
 * alta de producto, con los créditos restantes siempre a la vista.
 * `variant="button"` (por defecto) es el disparador pequeño original, por si
 * se reutiliza en otro sitio más compacto.
 *
 * Misma bolsa de créditos que crear un producto con el asistente -- reutiliza
 * `getAiAssistQuota`/`AddCreditsModal` tal cual. 2 créditos cubren la revisión
 * completa (texto + fotos) de una sola vez, nunca 1 por foto.
 */

'use client';

import { useEffect, useState } from 'react';
import { Check, FileText, Image as ImageIcon, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@arcediano/ux-library';
import { AiAssistError, draftProfile, getAiAssistQuota, refineProfileText, reviewProfile } from '@/lib/api/ai-assist';
import { ProfileBuyerPreview } from './ProfileBuyerPreview';
import { PROFILE_DRAFT_FORM_ID, ProfileDraftForm } from './ProfileDraftForm';
import { AiProgressSteps, useStageProgress } from '@/app/dashboard/products/components/ai-onboarding/AiProgressSteps';
import { AddCreditsModal } from '@/app/dashboard/products/components/ai-onboarding/AddCreditsModal';
import type { AiAssistQuota } from '@/lib/ai-assist/label-proposal';
import {
  PROFILE_PHOTO_COLLECTION_LABELS,
  PROFILE_REVIEW_FIELD_LABELS,
  type ProfilePhotoCandidate,
  type ProfilePhotoCollection,
  type ProfilePhotoSuggestion,
  REFINE_OPTIONS,
  type ProfileDraftInput,
  type RefineInstruction,
  type ProfileReviewFieldKey,
  type ProfileReviewFields,
  type ProfileReviewSuggestion,
} from '@/lib/ai-assist/profile-review';
import { AI_CREDIT_COST, creditsLabel } from '@/lib/ai-assist/credit-costs';

type Step = 'idle' | 'confirm' | 'draft' | 'loading' | 'review' | 'empty' | 'error';
/** `review`: mejora lo que ya hay escrito; `draft`: redacta desde cero con lo que el productor cuenta. */
type Mode = 'review' | 'draft';

interface ProfileAiReviewButtonProps {
  fields: ProfileReviewFields;
  onApply: (field: ProfileReviewFieldKey, value: string) => void;
  /** Primera foto activa y ya guardada de cada galería no vacía -- hasta 3 (una por galería). */
  photos?: ProfilePhotoCandidate[];
  onApplyPhoto?: (collection: ProfilePhotoCollection, itemId: string, file: File) => void;
  /** Guarda en el perfil el paquete «Crear mi perfil con IA» (foto de cabecera + textos), sin pasar por «Editar». */
  onSavePackage: (pkg: ProfilePackageToSave) => Promise<void>;
  variant?: 'button' | 'banner';
  disabled?: boolean;
  /** Nombre del negocio, para la vista previa "así lo verá el comprador". */
  businessName?: string;
}

/** Convierte la data URL que devuelve el backend en un `File` para aplicarla como foto sustituida. */
async function dataUrlToFile(dataUrl: string, filename: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, { type: blob.type || 'image/jpeg' });
}

export function ProfileAiReviewButton({
  fields,
  onApply,
  photos = [],
  onApplyPhoto,
  onSavePackage,
  variant = 'button',
  disabled,
  businessName,
}: ProfileAiReviewButtonProps) {
  const [step, setStep] = useState<Step>('idle');
  const [mode, setMode] = useState<Mode>('review');
  const [suggestions, setSuggestions] = useState<ProfileReviewSuggestion[]>([]);
  const [photoSuggestions, setPhotoSuggestions] = useState<ProfilePhotoSuggestion[]>([]);
  const [decided, setDecided] = useState<Record<string, 'accepted' | 'discarded'>>({});
  const [photoDecided, setPhotoDecided] = useState<Record<ProfilePhotoCollection, 'accepted' | 'discarded'>>(
    {} as Record<ProfilePhotoCollection, 'accepted' | 'discarded'>,
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [refining, setRefining] = useState<ProfileReviewFieldKey | null>(null);
  const [refineError, setRefineError] = useState('');
  /** Versiones anteriores de cada propuesta, para poder deshacer un ajuste. */
  const [history, setHistory] = useState<Partial<Record<ProfileReviewFieldKey, string[]>>>({});
  const [showPreview, setShowPreview] = useState(false);
  const [showAddCredits, setShowAddCredits] = useState(false);
  const [quota, setQuota] = useState<AiAssistQuota | null>(null);

  const hasAnyText = Object.values(fields).some((v) => v?.trim());
  const canReview = hasAnyText || photos.length > 0;

  // El banner muestra los créditos restantes siempre visibles, no solo al abrir el diálogo.
  useEffect(() => {
    if (variant !== 'banner') return;
    let cancelled = false;
    getAiAssistQuota()
      .then((q) => {
        if (!cancelled) setQuota(q);
      })
      .catch(() => {
        // Degradación silenciosa: el banner sigue mostrando el CTA sin la cifra de créditos.
      });
    return () => {
      cancelled = true;
    };
  }, [variant]);

  async function handleOpen(next: Mode = 'review') {
    setMode(next);
    setErrorMessage('');
    try {
      const q = await getAiAssistQuota();
      setQuota(q);
      if (!q.enabled) {
        setErrorMessage('El asistente de IA no está disponible en este momento.');
        setStep('error');
        return;
      }
      if (q.total - q.used < AI_CREDIT_COST.PROFILE_REVIEW) {
        setShowAddCredits(true);
        return;
      }
      setStep(next === 'draft' ? 'draft' : 'confirm');
    } catch (error) {
      setErrorMessage(
        error instanceof AiAssistError ? error.message : 'No se ha podido comprobar tus créditos.',
      );
      setStep('error');
    }
  }

  async function handleConfirm() {
    setStep('loading');
    try {
      const result = await reviewProfile(
        fields,
        photos.map(({ collection, key, url }) => ({ collection, key, url })),
      );
      const textSuggestions = result.suggestions ?? [];
      const photoResults = result.photoSuggestions ?? [];
      if (textSuggestions.length === 0 && photoResults.length === 0) {
        setStep('empty');
        return;
      }
      setSuggestions(textSuggestions);
      setPhotoSuggestions(photoResults);
      setDecided({});
      setPhotoDecided({} as Record<ProfilePhotoCollection, 'accepted' | 'discarded'>);
      setStep('review');
    } catch (error) {
      setErrorMessage(
        error instanceof AiAssistError ? error.message : 'El asistente de IA no ha podido revisar tu perfil.',
      );
      setStep('error');
    }
  }

  async function handleDraftSubmit(input: ProfileDraftInput) {
    setStep('loading');
    try {
      const result = await draftProfile(input);
      const drafted = result.suggestions ?? [];
      if (drafted.length === 0) {
        setStep('empty');
        return;
      }
      setSuggestions(drafted);
      setPhotoSuggestions([]);
      setDecided({});
      setPhotoDecided({} as Record<ProfilePhotoCollection, 'accepted' | 'discarded'>);
      setStep('review');
      void getAiAssistQuota().then(setQuota).catch(() => undefined);
    } catch (error) {
      if (error instanceof AiAssistError && error.code === 'AI_PRODUCER_QUOTA_EXCEEDED') {
        setStep('idle');
        setShowAddCredits(true);
        return;
      }
      setErrorMessage(
        error instanceof AiAssistError ? error.message : 'El asistente de IA no ha podido redactar tu perfil.',
      );
      setStep('error');
    }
  }

  async function handleRefine(suggestion: ProfileReviewSuggestion, instruction: RefineInstruction) {
    if (refining) return;
    setRefining(suggestion.field);
    setRefineError('');
    try {
      const refined = await refineProfileText(suggestion.field, suggestion.suggested, instruction);
      setHistory((prev) => ({ ...prev, [suggestion.field]: [...(prev[suggestion.field] ?? []), suggestion.suggested] }));
      setSuggestions((prev) => prev.map((s) => (s.field === suggestion.field ? { ...s, suggested: refined } : s)));
    } catch (error) {
      setRefineError(
        error instanceof AiAssistError ? error.message : 'No hemos podido ajustar el texto. Inténtalo de nuevo.',
      );
    } finally {
      setRefining(null);
    }
  }

  function handleUndoRefine(field: ProfileReviewFieldKey) {
    const previous = history[field]?.at(-1);
    if (previous === undefined) return;
    setHistory((prev) => ({ ...prev, [field]: (prev[field] ?? []).slice(0, -1) }));
    setSuggestions((prev) => prev.map((s) => (s.field === field ? { ...s, suggested: previous } : s)));
  }

  function handleAccept(suggestion: ProfileReviewSuggestion) {
    onApply(suggestion.field, suggestion.suggested);
    setDecided((prev) => ({ ...prev, [suggestion.field]: 'accepted' }));
  }

  function handleDiscard(suggestion: ProfileReviewSuggestion) {
    setDecided((prev) => ({ ...prev, [suggestion.field]: 'discarded' }));
  }

  async function handleAcceptPhoto(suggestion: ProfilePhotoSuggestion) {
    const candidate = photos.find((p) => p.collection === suggestion.collection);
    if (!candidate || !onApplyPhoto) return;
    try {
      const file = await dataUrlToFile(suggestion.after, `${suggestion.collection}-mejorada.jpg`);
      onApplyPhoto(suggestion.collection, candidate.itemId, file);
      setPhotoDecided((prev) => ({ ...prev, [suggestion.collection]: 'accepted' }));
    } catch {
      setPhotoDecided((prev) => ({ ...prev, [suggestion.collection]: 'discarded' }));
    }
  }

  function handleDiscardPhoto(suggestion: ProfilePhotoSuggestion) {
    setPhotoDecided((prev) => ({ ...prev, [suggestion.collection]: 'discarded' }));
  }

  function close() {
    setStep('idle');
    setSuggestions([]);
    setPhotoSuggestions([]);
    setDecided({});
    setPhotoDecided({} as Record<ProfilePhotoCollection, 'accepted' | 'discarded'>);
    setErrorMessage('');
    setHistory({});
    setRefineError('');
    setShowPreview(false);
  }

  const open = step !== 'idle';
  const allTextDecided = suggestions.every((s) => decided[s.field]);
  const allPhotosDecided = photoSuggestions.every((s) => photoDecided[s.collection]);
  const allDecided = (suggestions.length > 0 || photoSuggestions.length > 0) && allTextDecided && allPhotosDecided;

  const anyAccepted =
    Object.values(decided).includes('accepted') || Object.values(photoDecided).includes('accepted');
  const loadingStages =
    mode === 'draft'
      ? ['Leyendo lo que nos has contado', 'Redactando eslogan, historia y producción', 'Comprobando que no inventa nada']
      : [
          'Leyendo tus textos',
          'Proponiendo mejoras',
          ...(photos.length > 0 ? ['Mejorando la luz de tus fotos'] : []),
          'Comprobando que no cambia el significado',
        ];
  const stageIndex = useStageProgress(loadingStages.length, 7000, step === 'loading');
  const previewValues: Partial<Record<ProfileReviewFieldKey, string>> = { ...fields };
  for (const s of suggestions) {
    if (decided[s.field] !== 'discarded') previewValues[s.field] = s.suggested;
  }
  const textCount = Object.values(fields).filter((v) => v?.trim()).length;
  const remaining = quota ? Math.max(0, quota.total - quota.used) : null;

  const trigger =
    variant === 'banner' ? (
      <section
        data-testid="profile-ai-review-banner"
        aria-labelledby="profile-ai-review-banner-title"
        className="rounded-[28px] border border-origen-pradera/30 bg-surface-alt p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-origen-pradera/15">
              <Sparkles className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="profile-ai-review-banner-title" className="text-lg font-semibold text-origen-bosque sm:text-xl">
                Asistente de IA para tu perfil
              </h2>
              <p className="mt-1 text-sm text-text-subtle">
                Un perfil cuidado transmite confianza y ayuda a que más clientes compren tus productos. Cuéntale lo
                básico de tu negocio y el asistente lo redacta, o mejora lo que ya tienes. Tú decides qué aceptar.
              </p>
            </div>
          </div>
          <p className="shrink-0 text-sm text-text-subtle sm:text-right" data-testid="profile-ai-review-banner-credits">
            {remaining !== null ? (
              <>
                Te {remaining === 1 ? 'queda' : 'quedan'}{' '}
                <strong className="text-origen-bosque">{creditsLabel(remaining)}</strong>
              </>
            ) : null}
          </p>
        </div>

        <div className="mt-5 grid gap-3 lg:grid-cols-3">
          <article className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-origen-bosque">
                <Sparkles className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                Crear el perfil completo
              </h3>
              <Badge variant="leaf" size="xs">{creditsLabel(AI_CREDIT_COST.PROFILE_REVIEW)}</Badge>
            </div>
            <p className="text-sm text-text-subtle">Foto de cabecera, eslogan, historia y producción a partir de lo que tú cuentas.</p>
            {!canReview && (
              <ol className="space-y-1.5 text-sm text-text-subtle" data-testid="profile-ai-draft-steps">
                <li>1 · Cuéntale tu negocio.</li>
                <li>2 · Sube una foto horizontal (obligatoria; si no lo es, la ajusta él).</li>
                <li>3 · Revisa y guarda, sin pulsar «Editar».</li>
              </ol>
            )}
            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={disabled}
              leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
              onClick={() => handleOpen(canReview ? 'review' : 'draft')}
            >
              {canReview ? 'Mejorar con IA' : 'Redactar mi perfil con IA'}
            </Button>
            {canReview && (
              <Button
                type="button"
                variant="ghost"
                disabled={disabled}
                onClick={() => handleOpen('draft')}
                data-testid="profile-ai-draft-secondary"
              >
                Redactar de nuevo desde cero
              </Button>
            )}
            {!canReview && (
              <p
                data-testid="profile-ai-review-start-hint"
                className="rounded-xl bg-origen-pradera/10 px-3 py-2 text-sm font-medium text-origen-bosque lg:max-w-xs lg:text-right"
              >
                Aún no tienes textos escritos: cuéntale al asistente lo básico (unas preguntas, un texto o fotos) y
                lo redacta por ti.
              </p>
            )}
            <p className="text-sm text-text-subtle lg:text-right" data-testid="profile-ai-review-banner-credits">
              {remaining !== null ? (
                <>
                  Te {remaining === 1 ? 'queda' : 'quedan'}{' '}
                  <strong className="text-origen-bosque">{creditsLabel(remaining)}</strong> ·{' '}
                </>
              ) : null}
              Redactar o revisar tu perfil cuesta {creditsLabel(AI_CREDIT_COST.PROFILE_REVIEW)}
            </p>
            <Button
              type="button"
              variant="ghost"
              className={cn(TINTED_BUTTON, 'mt-auto')}
              disabled={disabled}
              leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setHeaderOpen(true)}
              data-testid="profile-ai-header-open"
            >
              Crear cabecera con IA
            </Button>
          </article>
        </div>

        {canReview ? (
        <ul className="relative mt-5 grid gap-3 sm:grid-cols-3">
            <li className="flex items-start gap-2.5 rounded-2xl border border-border-subtle bg-surface p-3">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
              <span className="text-sm text-text-subtle">
                <strong className="block text-base font-semibold text-origen-bosque">Textos más claros</strong>
                Pule la redacción de tu eslogan, historia, filosofía y bienestar animal sin cambiar su
                significado.
                {textCount > 0 && <span className="mt-1 block font-medium text-origen-bosque">{textCount} {textCount === 1 ? 'texto' : 'textos'} listos para revisar</span>}
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-2xl border border-border-subtle bg-surface p-3">
              <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
              <span className="text-sm text-text-subtle">
                <strong className="block text-base font-semibold text-origen-bosque">Fotos con mejor calidad</strong>
                Mejora la luz y la nitidez de hasta 3 fotos de tus galerías (equipo, entorno y proceso).
                {photos.length > 0 ? (
                  <span className="mt-1 block font-medium text-origen-bosque">{photos.length} {photos.length === 1 ? 'foto' : 'fotos'} listas para revisar</span>
                ) : (
                  <span className="mt-1 block">Sube fotos a tus galerías para poder mejorarlas.</span>
                )}
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-2xl border border-border-subtle bg-surface p-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
              <span className="text-sm text-text-subtle">
                <strong className="block text-base font-semibold text-origen-bosque">Tú tienes el control</strong>
                Nunca inventa datos ni crea fotos nuevas. Aceptas o descartas cada sugerencia y solo se
                guarda al pulsar Guardar.
              </span>
            </li>
          </ul>
        ) : (
          <ol className="relative mt-5 grid gap-3 sm:grid-cols-3" data-testid="profile-ai-draft-steps">
            {[
              ['1 · Cuéntale tu negocio', 'Responde a unas preguntas, pega un texto o sube fotos. Con una o dos respuestas basta.'],
              ['2 · Revisa lo que propone', 'Te escribe el eslogan, la historia y cómo produces, solo con lo que has contado.'],
              ['3 · Acepta y guarda', 'Aceptas o descartas cada texto; nada se publica hasta que pulses Guardar.'],
            ].map(([title, text]) => (
              <li key={title} className="rounded-2xl border border-border-subtle bg-surface p-3">
                <strong className="block text-base font-semibold text-origen-bosque">{title}</strong>
                <span className="text-sm text-text-subtle">{text}</span>
              </li>
            ))}
          </ol>
        )}
        <p className="relative mt-3 text-xs text-text-subtle">
          Solo se gastan los créditos si el asistente encuentra alguna mejora real.
        </p>
      </section>
    ) : (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
        onClick={() => handleOpen(canReview ? 'review' : 'draft')}
      >
        {canReview ? 'Mejorar con IA' : 'Redactar con IA'}
      </Button>
    );

  return (
    <>
      {trigger}

      <ProfilePackageWizard open={wizardOpen} onOpenChange={setWizardOpen} onSave={onSavePackage} />

      <Dialog
        open={headerOpen}
        onOpenChange={(next) => {
          if (next) setHeaderOpen(true);
          else requestCloseHeader();
        }}
      >
        <DialogContent className="sm:max-w-2xl" showCloseButton={false} data-testid="profile-ai-header-dialog">
          <DialogHeaderWithClose onClose={requestCloseHeader}>
            <DialogTitle>Crear la cabecera con IA</DialogTitle>
            <DialogDescription>Se guarda como cabecera de tu tienda solo cuando la aceptas.</DialogDescription>
          </DialogHeaderWithClose>
          <div className="px-6 py-5">
            {headerOpen && (
              <BannerAiGenerator
                embedded
                initialOpen
                businessName={businessName}
                onClose={() => setHeaderOpen(false)}
                onDirtyChange={setHeaderDirty}
                leaveSignal={headerLeaveSignal}
                onAccept={(file) => onSavePackage({ fields: {}, banner: file })}
              />
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={requestCloseHeader}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open} onOpenChange={(next) => !next && close()}>
        <DialogContent className="sm:max-w-xl">
          {step === 'draft' && (
            <>
              <DialogHeader>
                <DialogTitle>Redacta tu perfil con IA</DialogTitle>
                <DialogDescription>
                  Cuéntale al asistente lo básico de tu negocio y propondrá tu eslogan, tu historia y cómo produces.
                  Cuesta {creditsLabel(AI_CREDIT_COST.PROFILE_REVIEW)} y solo se gastan si te entrega textos. Tú decides
                  qué aceptar.
                </DialogDescription>
              </DialogHeader>
              <ProfileDraftForm onSubmit={(input) => void handleDraftSubmit(input)} />
              <DialogFooter>
                <Button type="button" variant="ghost" size="sm" onClick={close}>
                  Cancelar
                </Button>
                <Button type="submit" form={PROFILE_DRAFT_FORM_ID} variant="primary" size="sm" className="whitespace-nowrap">
                  Redactar ({creditsLabel(AI_CREDIT_COST.PROFILE_REVIEW)})
                </Button>
              </DialogFooter>
            </>
          )}

          {step === 'confirm' && (
            <>
              <DialogHeaderWithClose>
                <DialogTitle>Revisar con el asistente de IA</DialogTitle>
                <DialogDescription>
                  Va a leer el eslogan, la historia, la filosofía de producción y el bienestar animal que ya
                  tienes escritos
                  {photos.length > 0
                    ? `, y a mejorar la luz y nitidez de ${photos.length === 1 ? 'una foto de ' + PROFILE_PHOTO_COLLECTION_LABELS[photos[0].collection].toLowerCase() : `${photos.length} fotos de tus galerías`}`
                    : ''}
                  . Nunca inventa datos ni genera fotos nuevas, ni cambia el significado de tus textos -- tú
                  decides, una a una, qué sugerencia aceptar. Cuesta {creditsLabel(AI_CREDIT_COST.PROFILE_REVIEW)} en total.
                </DialogDescription>
              </DialogHeaderWithClose>
              <DialogFooter>
                <Button type="button" variant="ghost" size="sm" className={TINTED_BUTTON} onClick={close}>
                  Cancelar
                </Button>
                <Button type="button" variant="primary" size="sm" onClick={handleConfirm}>
                  Gastar {creditsLabel(AI_CREDIT_COST.PROFILE_REVIEW)} y revisar
                </Button>
              </DialogFooter>
            </>
          )}

          {step === 'loading' && (
            <div className="flex flex-col items-center gap-4 py-8 text-center">
              <DialogTitle className="text-base">
                {mode === 'draft' ? 'Redactando tu perfil…' : 'Revisando tu perfil…'}
              </DialogTitle>
              <AiProgressSteps stages={loadingStages} current={stageIndex} className="mx-auto max-w-xs" />
              <p className="text-sm text-text-subtle">Puede tardar hasta un minuto. No cierres esta ventana.</p>
            </div>
          )}

          {step === 'empty' && (
            <>
              <DialogHeader>
                <DialogTitle>{mode === 'draft' ? 'Necesitamos algo más de información' : 'Tu perfil ya está bien'}</DialogTitle>
                <DialogDescription>
                  {mode === 'draft'
                    ? 'Con lo que nos has contado no hemos podido redactar nada fiable (no inventamos datos). Añade algún detalle más y vuelve a intentarlo. No se han gastado créditos.'
                    : 'El asistente no ha encontrado ninguna mejora real que proponer. No se han gastado créditos.'}
                </DialogDescription>
              </DialogHeaderWithClose>
              <DialogFooter>
                {mode === 'draft' && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setStep('draft')}>
                    Añadir información
                  </Button>
                )}
                <Button type="button" variant="primary" size="sm" onClick={close}>
                  Entendido
                </Button>
              </DialogFooter>
            </>
          )}

          {step === 'error' && (
            <>
              <DialogHeaderWithClose>
                <DialogTitle>No se ha podido revisar tu perfil</DialogTitle>
              </DialogHeaderWithClose>
              <Alert variant="error">
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
              <DialogFooter>
                <Button type="button" variant="primary" size="sm" onClick={close}>
                  Cerrar
                </Button>
              </DialogFooter>
            </>
          )}

          {step === 'review' && (
            <>
              <DialogHeader>
                <DialogTitle>{mode === 'draft' ? 'Tu perfil, redactado' : 'Sugerencias del asistente'}</DialogTitle>
                <DialogDescription>
                  Acepta cada sugerencia por separado para aplicarla -- recuerda pulsar &quot;Guardar&quot; al
                  terminar para que se guarde de verdad.
                </DialogDescription>
              </DialogHeaderWithClose>

              <div className="max-h-[60vh] space-y-4 overflow-y-auto px-3 pb-1">
                {suggestions.length > 0 && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      aria-expanded={showPreview}
                      onClick={() => setShowPreview((v) => !v)}
                      data-testid="toggle-buyer-preview"
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-subtle bg-white px-4 text-sm font-semibold text-origen-bosque hover:bg-origen-pradera/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
                    >
                      {showPreview ? 'Ocultar la vista del comprador' : 'Ver cómo lo verá el comprador'}
                    </button>
                    {showPreview && <ProfileBuyerPreview businessName={businessName} values={previewValues} />}
                  </div>
                )}
                {refineError && (
                  <p role="alert" className="text-sm font-medium text-feedback-danger-text">
                    {refineError}
                  </p>
                )}
                {suggestions.map((suggestion) => {
                  const state = decided[suggestion.field];
                  return (
                    <div
                      key={suggestion.field}
                      className="space-y-2 rounded-xl border border-border-subtle bg-surface-alt p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-origen-bosque">
                          {PROFILE_REVIEW_FIELD_LABELS[suggestion.field]}
                        </span>
                        {state === 'accepted' && (
                          <Badge variant="leaf" size="xs">
                            Aplicada
                          </Badge>
                        )}
                        {state === 'discarded' && (
                          <Badge variant="outline" size="xs">
                            Descartada
                          </Badge>
                        )}
                      </div>

                      {suggestion.current.trim() && (
                        <p className="text-sm text-text-subtle line-clamp-3">
                          <span className="font-medium">Antes: </span>
                          {suggestion.current}
                        </p>
                      )}
                      <p className="text-sm text-origen-oscuro">
                        <span className="font-medium text-origen-bosque">Propuesta: </span>
                        {suggestion.suggested}
                      </p>
                      {suggestion.reason && <p className="text-sm italic text-text-subtle">{suggestion.reason}</p>}

                      {!state && (
                        <div className="space-y-2 pt-1" data-testid={`refine-${suggestion.field}`}>
                          <p className="text-sm font-medium text-origen-bosque">¿No te convence? Ajústalo (gratis):</p>
                          <div className="flex flex-wrap gap-2">
                            {REFINE_OPTIONS.map(({ value, label }) => (
                              <button
                                key={value}
                                type="button"
                                disabled={refining !== null}
                                onClick={() => void handleRefine(suggestion, value)}
                                className="min-h-11 rounded-full border border-border-subtle bg-white px-4 text-sm font-medium text-origen-bosque hover:bg-origen-pradera/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:opacity-50"
                              >
                                {refining === suggestion.field ? '…' : label}
                              </button>
                            ))}
                            {(history[suggestion.field]?.length ?? 0) > 0 && (
                              <button
                                type="button"
                                disabled={refining !== null}
                                onClick={() => handleUndoRefine(suggestion.field)}
                                className="min-h-11 px-2 text-sm font-semibold text-origen-bosque underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
                              >
                                Deshacer
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                      {!state && (
                        <div className="flex gap-2 pt-1">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            leftIcon={<Check className="h-4 w-4" aria-hidden="true" />}
                            onClick={() => handleAccept(suggestion)}
                          >
                            Aceptar
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className={TINTED_BUTTON}
                            leftIcon={<X className="h-4 w-4" aria-hidden="true" />}
                            onClick={() => handleDiscard(suggestion)}
                          >
                            Descartar
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {photoSuggestions.map((suggestion) => {
                  const state = photoDecided[suggestion.collection];
                  const candidate = photos.find((p) => p.collection === suggestion.collection);
                  return (
                    <div
                      key={suggestion.collection}
                      className="space-y-2 rounded-xl border border-border-subtle bg-surface-alt p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-origen-bosque">
                          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          {PROFILE_PHOTO_COLLECTION_LABELS[suggestion.collection]}
                        </span>
                        {state === 'accepted' && (
                          <Badge variant="leaf" size="xs">
                            Aplicada
                          </Badge>
                        )}
                        {state === 'discarded' && (
                          <Badge variant="outline" size="xs">
                            Descartada
                          </Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="mb-1 text-[10px] font-medium text-text-subtle">Antes</p>
                          {candidate && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={candidate.url}
                              alt="Foto original"
                              className="aspect-4/3 w-full rounded-lg object-cover"
                            />
                          )}
                        </div>
                        <div>
                          <p className="mb-1 text-[10px] font-medium text-text-subtle">Propuesta</p>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={suggestion.after}
                            alt="Foto mejorada"
                            className="aspect-4/3 w-full rounded-lg object-cover"
                          />
                        </div>
                      </div>

                      {!state && (
                        <div className="flex gap-2 pt-1">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            leftIcon={<Check className="h-4 w-4" aria-hidden="true" />}
                            onClick={() => handleAcceptPhoto(suggestion)}
                          >
                            Aceptar
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className={TINTED_BUTTON}
                            leftIcon={<X className="h-4 w-4" aria-hidden="true" />}
                            onClick={() => handleDiscardPhoto(suggestion)}
                          >
                            Descartar
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {anyAccepted && (
                <p className="text-xs text-text-subtle" data-testid="profile-ai-review-save-hint">
                  Las mejoras aceptadas quedan aplicadas en tu perfil, pero no se publican hasta que pulses
                  «Guardar cambios».
                </p>
              )}

              <DialogFooter>
                <Button type="button" variant="primary" size="sm" onClick={close} disabled={!allDecided}>
                  {allDecided ? 'Terminar' : 'Decide todas las sugerencias para terminar'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AddCreditsModal
        open={showAddCredits}
        onOpenChange={setShowAddCredits}
        onCreditsPurchased={() => {
          setShowAddCredits(false);
          setStep(mode === 'draft' ? 'draft' : 'confirm');
        }}
      />
    </>
  );
}
