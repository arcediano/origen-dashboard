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
import { AiAssistError, getAiAssistQuota, refineProfileText, reviewProfile } from '@/lib/api/ai-assist';
import { ProfileBuyerPreview } from './ProfileBuyerPreview';
import { BannerAiGenerator } from './BannerAiGenerator';
import { DialogHeaderWithClose } from '@/components/shared/DialogHeaderWithClose';
import { PACKAGE_COST, ProfilePackageWizard, type ProfilePackageToSave } from './ProfilePackageWizard';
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
  type RefineInstruction,
  type ProfileReviewFieldKey,
  type ProfileReviewFields,
  type ProfileReviewSuggestion,
} from '@/lib/ai-assist/profile-review';
import { AI_CREDIT_COST, creditsLabel } from '@/lib/ai-assist/credit-costs';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { dataUrlToFile } from '@/lib/profile/data-url';

type Step = 'idle' | 'confirm' | 'loading' | 'review' | 'empty' | 'error';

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
  const [wizardOpen, setWizardOpen] = useState(false);
  const [headerDirty, setHeaderDirty] = useState(false);
  const [headerLeaveSignal, setHeaderLeaveSignal] = useState(0);

  // Cerrar el diálogo de la cabecera: con una imagen ya pagada sin usar no se cierra a la primera, el generador pide confirmación.
  const requestCloseHeader = () => {
    if (headerDirty) setHeaderLeaveSignal((n) => n + 1);
    else setHeaderOpen(false);
  };
  const [headerOpen, setHeaderOpen] = useState(false);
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

  /** «Crear mi perfil con IA»: el asistente de pasos comprueba él mismo los créditos. */
  function handleCreate() {
    setWizardOpen(true);
  }

  async function handleOpen() {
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
      setStep('confirm');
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
  const loadingStages = [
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
              <p className="text-sm text-text-subtle">Elige qué quieres que haga. Tú decides qué aceptar y nada se publica sin tu confirmación.</p>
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
              className="mt-auto"
              disabled={disabled}
              leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
              onClick={handleCreate}
              data-testid={canReview ? 'profile-ai-draft-secondary' : 'profile-ai-create-primary'}
            >
              Crear mi perfil con IA
            </Button>
          </article>

          <article className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-origen-bosque">
                <FileText className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                Mejorar lo que ya tienes
              </h3>
              <Badge variant="leaf" size="xs">{creditsLabel(AI_CREDIT_COST.PROFILE_REVIEW)}</Badge>
            </div>
            <p className="text-sm text-text-subtle">
              Pule la redacción de tus textos y la luz de hasta 3 fotos de tus galerías, sin cambiar su significado.
            </p>
            <p className="text-sm font-medium text-origen-bosque">
              {canReview
                ? `${textCount} ${textCount === 1 ? 'texto' : 'textos'} · ${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'} listos para revisar`
                : 'Escribe algún texto o sube fotos a tus galerías para poder mejorarlos.'}
            </p>
            <Button
              type="button"
              variant="ghost"
              className={cn(TINTED_BUTTON, 'mt-auto')}
              disabled={disabled || !canReview}
              leftIcon={<ImageIcon className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void handleOpen()}
              data-testid="profile-ai-review-primary"
            >
              Mejorar con IA
            </Button>
          </article>

          <article className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-origen-bosque">
                <ImageIcon className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                Generar solo la cabecera
              </h3>
              <Badge variant="leaf" size="xs">{creditsLabel(AI_CREDIT_COST.PHOTO)}</Badge>
            </div>
            <p className="text-sm text-text-subtle">
              Una foto panorámica creada con IA a partir de lo que haces. Se marca como «creada con IA» y no lleva texto ni logos.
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

        <p className="mt-4 flex items-start gap-2 text-xs text-text-subtle">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
          <span>
            ¿Prefieres hacerlo tú? Usa «Editar información del negocio» más abajo. La IA nunca inventa datos y solo se
            gastan créditos si te entrega algo.
          </span>
        </p>
      </section>
    ) : (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={TINTED_BUTTON}
        disabled={disabled}
        leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
        onClick={() => (canReview ? void handleOpen() : handleCreate())}
      >
        {canReview ? 'Mejorar con IA' : 'Crear perfil con IA'}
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
        <DialogContent showCloseButton={false} className={step === 'review' ? 'sm:max-w-2xl' : 'sm:max-w-xl'}>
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
                Revisando tu perfil…
              </DialogTitle>
              <AiProgressSteps stages={loadingStages} current={stageIndex} className="mx-auto max-w-xs" />
              <p className="text-sm text-text-subtle">Puede tardar hasta un minuto. No cierres esta ventana.</p>
            </div>
          )}

          {step === 'empty' && (
            <>
              <DialogHeaderWithClose>
                <DialogTitle>Tu perfil ya está bien</DialogTitle>
                <DialogDescription>
                  El asistente no ha encontrado ninguna mejora real que proponer. No se han gastado créditos.
                </DialogDescription>
              </DialogHeaderWithClose>
              <DialogFooter>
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
              <DialogHeaderWithClose>
                <DialogTitle>Sugerencias del asistente</DialogTitle>
                <DialogDescription>
                  Acepta cada sugerencia por separado para aplicarla -- recuerda pulsar &quot;Guardar&quot; al
                  terminar para que se guarde de verdad.
                </DialogDescription>
              </DialogHeaderWithClose>

              <div className="space-y-4 px-3 pb-1">
                {suggestions.length > 0 && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      aria-expanded={showPreview}
                      onClick={() => setShowPreview((v) => !v)}
                      data-testid="toggle-buyer-preview"
                className={cn(TINTED_BUTTON, 'inline-flex min-h-11 items-center gap-2 px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera')}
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
                                className={cn(TINTED_BUTTON, 'min-h-11 px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:opacity-50')}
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
          setStep('confirm');
        }}
      />
    </>
  );
}
