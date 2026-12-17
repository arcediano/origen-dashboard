/**
 * @component ProfilePackageWizard
 * @description «Crear mi perfil con IA» como UN solo paquete (petición del humano, 2026-12-03): foto de cabecera + textos
 * por 2 créditos, descontados una sola vez y solo si el asistente entrega todo. El productor responde a unas preguntas y
 * sube la foto (obligatoria y horizontal: así se ve en el perfil y en las secciones de publicidad); revisa la propuesta
 * y pulsa «Guardar mi perfil»: se guarda al momento, sin pasar por «Editar».
 *
 * Pasos: `form` (preguntas + foto) → `loading` (etapas) → `review` (foto y textos, editables) → `saving` → `saved`.
 */

'use client';

import { useEffect, useMemo, useState } from 'react';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { DialogHeaderWithClose } from '@/components/shared/DialogHeaderWithClose';
import { CheckCircle2, Loader2, Plus, Sparkles } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Textarea,
} from '@arcediano/ux-library';
import { AiAssistError, draftProfilePackage, getAiAssistQuota, refineProfileText } from '@/lib/api/ai-assist';
import { checkProfileInput } from '@/lib/ai-assist/profile-input-check';
import { AI_CREDIT_COST, creditsLabel } from '@/lib/ai-assist/credit-costs';
import type { AiAssistQuota } from '@/lib/ai-assist/label-proposal';
import {
  PROFILE_DRAFT_QUESTIONS,
  PROFILE_REVIEW_FIELD_LABELS,
  REFINE_OPTIONS,
  type ProfileDraftAnswers,
  type ProfileReviewFieldKey,
  type RefineInstruction,
} from '@/lib/ai-assist/profile-review';
import type { BannerPhotoVerdict } from '@/lib/profile/banner-photo';
import { VoiceInputButton, appendDictation } from '@/components/shared/VoiceInputButton';
import { AddCreditsModal } from '@/app/dashboard/products/components/ai-onboarding/AddCreditsModal';
import { AiProgressSteps, useStageProgress } from '@/app/dashboard/products/components/ai-onboarding/AiProgressSteps';
import { BannerPhotoField } from './BannerPhotoField';
import { BannerAiGenerator } from './BannerAiGenerator';
import { BannerHeroPreview } from './BannerHeroPreview';
import { dataUrlToFile } from '@/lib/profile/data-url';

const PACKAGE_COST = AI_CREDIT_COST.PROFILE_REVIEW;

const MAX_ANSWER = 1500;
const MAX_NOTES = 4000;
/** Preguntas que se enseñan de entrada; el resto, plegadas. «Con una o dos respuestas basta». */
const PRIMARY_QUESTIONS = 2;
const ANSWER_EXAMPLES = [
  '«Somos una explotación familiar de huevos camperos en la Sierra Norte de Madrid; las gallinas salen al campo cada día.»',
  '«Elaboro queso de cabra artesano en Asturias con leche de mi propio rebaño, curado al menos 60 días.»',
];
const LOADING_STAGES = [
  'Leyendo lo que nos has contado',
  'Preparando tu foto de cabecera',
  'Redactando eslogan, historia y producción',
  'Comprobando que no inventa nada',
];

export interface ProfilePackageToSave {
  fields: Partial<Record<ProfileReviewFieldKey, string>>;
  banner: File;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Guarda el paquete aceptado en el perfil (subir la foto + guardar los textos). Lanza si falla. */
  onSave: (pkg: ProfilePackageToSave) => Promise<void>;
}

type Step = 'form' | 'loading' | 'review' | 'saving' | 'saved';

interface Draft {
  field: ProfileReviewFieldKey;
  text: string;
  reason: string;
  include: boolean;
}

export function ProfilePackageWizard({ open, onOpenChange, onSave }: Props) {
  const [step, setStep] = useState<Step>('form');
  const [part, setPart] = useState<1 | 2>(1);
  const [answers, setAnswers] = useState<ProfileDraftAnswers>({});
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [verdict, setVerdict] = useState<BannerPhotoVerdict | null>(null);
  const [quota, setQuota] = useState<AiAssistQuota | null>(null);
  const [showCredits, setShowCredits] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [bannerAdjusted, setBannerAdjusted] = useState(false);
  const [bannerLoaded, setBannerLoaded] = useState(false);
  const [bannerSize, setBannerSize] = useState<{ width: number; height: number } | null>(null);
  const [refining, setRefining] = useState<ProfileReviewFieldKey | null>(null);
  /** Pide confirmar antes de cerrar con el paquete ya creado (y pagado) sin guardar. */
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const stage = useStageProgress(LOADING_STAGES.length, 6000, step === 'loading');

  const filledAnswers = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(answers).filter(([, v]) => typeof v === 'string' && v.trim()),
      ) as ProfileDraftAnswers,
    [answers],
  );
  const hasText = Object.keys(filledAnswers).length > 0 || notes.trim() !== '';
  const photoReady = !!photo && !!verdict && verdict.kind !== 'error';
  const canSubmit = hasText && photoReady;
  const remaining = quota ? Math.max(0, quota.total - quota.used) : null;
  const includedCount = drafts.filter((d) => d.include && d.text.trim()).length;
  const previewTagline = drafts.find((d) => d.field === 'tagline' && d.include)?.text.trim() ?? '';
  const bannerFromAi = bannerAdjusted && !!photo && photo.name === 'cabecera-ia.jpg';

  // Al abrir: créditos disponibles (y si el asistente está activo).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    getAiAssistQuota()
      .then((q) => !cancelled && setQuota(q))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open]);

  function reset() {
    setStep('form');
    setPart(1);
    setAnswers({});
    setNotes('');
    setPhoto(null);
    setVerdict(null);
    setError(null);
    setDrafts([]);
    setBannerFile(null);
    setBannerPreview(null);
    setBannerAdjusted(false);
    setBannerLoaded(false);
    setBannerSize(null);
    setRefining(null);
  }

  // Con el perfil ya creado (y pagado) sin guardar, recargar o cerrar la pestaña pide confirmación del navegador.
  const hasUnsavedPackage = step === 'review' || step === 'saving';
  useEffect(() => {
    if (!hasUnsavedPackage) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedPackage]);

  function discard() {
    setConfirmDiscard(false);
    onOpenChange(false);
    reset();
  }

  function close(next: boolean) {
    if (!next && (step === 'loading' || step === 'saving')) return; // no se cierra a mitad de un proceso
    // Ya pagado y sin guardar: no se tira a la primera (clic fuera, Esc, «Descartar»…), se pide confirmación.
    if (!next && step === 'review') {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    onOpenChange(next);
    if (!next) reset();
  }

  // Se comprueba el texto antes de pasar a la foto: si falta información o no es válido se explica aquí, sin coste.
  function goToPhoto() {
    const inputCheck = checkProfileInput([...Object.values(filledAnswers), notes]);
    if (!inputCheck.ok) {
      setError(inputCheck.message);
      return;
    }
    setError(null);
    setPart(2);
  }

  async function submit() {
    if (!canSubmit || !photo) return;
    setError(null);
    const inputCheck = checkProfileInput([...Object.values(filledAnswers), notes]);
    if (!inputCheck.ok) {
      setPart(1);
      setError(inputCheck.message);
      return;
    }
    if (quota && !quota.enabled) {
      setError('El asistente de IA no está disponible en este momento.');
      return;
    }
    if (quota && quota.total - quota.used < PACKAGE_COST) {
      setShowCredits(true);
      return;
    }
    setStep('loading');
    try {
      const result = await draftProfilePackage({
        answers: filledAnswers,
        notes,
        banner: photo,
      });
      if (!result.banner || result.suggestions.length === 0) {
        setError('El asistente no ha podido redactar con lo que has contado. Añade algo más de detalle. No se ha gastado ningún crédito.');
        setStep('form');
        return;
      }
      const dataUrl = `data:${result.banner.mediaType};base64,${result.banner.imageBase64}`;
      setBannerFile(await dataUrlToFile(dataUrl, 'cabecera-perfil.jpg'));
      setBannerPreview(dataUrl);
      setBannerAdjusted(result.banner.adjusted);
      setBannerLoaded(false);
      setBannerSize(null);
      setDrafts(result.suggestions.map((s) => ({ field: s.field, text: s.suggested, reason: s.reason, include: true })));
      setStep('review');
      getAiAssistQuota().then(setQuota).catch(() => undefined);
    } catch (e) {
      if (e instanceof AiAssistError && e.code === 'AI_PRODUCER_QUOTA_EXCEEDED') {
        setStep('form');
        setShowCredits(true);
        return;
      }
      setError(e instanceof AiAssistError ? e.message : 'El asistente no ha podido crear tu perfil. No se ha gastado ningún crédito.');
      setStep('form');
    }
  }

  async function refine(draft: Draft, instruction: RefineInstruction) {
    if (refining) return;
    setRefining(draft.field);
    setError(null);
    try {
      const text = await refineProfileText(draft.field, draft.text, instruction);
      setDrafts((prev) => prev.map((d) => (d.field === draft.field ? { ...d, text } : d)));
    } catch (e) {
      setError(e instanceof AiAssistError ? e.message : 'No hemos podido ajustar el texto. Inténtalo de nuevo.');
    } finally {
      setRefining(null);
    }
  }

  async function save() {
    if (!bannerFile) return;
    setError(null);
    setStep('saving');
    try {
      const fields = Object.fromEntries(
        drafts.filter((d) => d.include && d.text.trim()).map((d) => [d.field, d.text.trim()]),
      ) as ProfilePackageToSave['fields'];
      await onSave({ fields, banner: bannerFile });
      setStep('saved');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido guardar el perfil. Inténtalo de nuevo: no se te cobrará otra vez.');
      setStep('review');
    }
  }

  const questions = PROFILE_DRAFT_QUESTIONS;

  return (
    <>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="sm:max-w-2xl" showCloseButton={false} data-testid="profile-package-wizard">
          {step === 'form' && (
            <>
              <DialogHeaderWithClose onClose={() => close(false)}>
                <DialogTitle>Crea tu perfil con el asistente</DialogTitle>
                <DialogDescription>
                  Cuéntale lo básico de tu negocio y sube una foto de cabecera horizontal. Te propone la foto lista y tu
                  eslogan, historia y cómo produces. Es un solo paquete de {creditsLabel(PACKAGE_COST)} y solo se gasta si te
                  entrega todo. Tú decides qué guardar.
                </DialogDescription>
              </DialogHeaderWithClose>

              <div className="space-y-6 px-6 pb-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-text-subtle" aria-live="polite">
                  Paso {part} de 2
                </p>

                {part === 1 && (
                <section className="space-y-4" aria-labelledby="pkg-step-1">
                  <h3 id="pkg-step-1" className="text-base font-semibold text-origen-bosque">
                    1 · Cuéntanos tu negocio
                  </h3>
                  <p className="text-sm text-text-subtle">
                    Cuéntanos qué produces, dónde trabajas y qué hace especial a tu negocio.{' '}
                    <strong className="text-origen-bosque">Con una o dos respuestas basta</strong>.
                  </p>
                  <div className="rounded-2xl bg-surface-alt p-4 text-sm text-text-subtle" data-testid="answer-examples">
                    <p className="font-semibold text-origen-bosque">Ejemplos de cómo contarlo</p>
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {ANSWER_EXAMPLES.map((ex) => (
                        <li key={ex}>{ex}</li>
                      ))}
                    </ul>
                    <p className="mt-2">Cuanto más concreto seas, mejor texto te propondremos. No inventamos datos: solo usamos lo que escribas.</p>
                  </div>
                  {questions.slice(0, PRIMARY_QUESTIONS).map((q) => (
                    <QuestionField key={q.key} q={q} value={answers[q.key] ?? ''} onChange={(v) => setAnswers((p) => ({ ...p, [q.key]: v }))} />
                  ))}
                  <details className="group rounded-2xl border border-border-subtle bg-surface-alt p-4">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-origen-bosque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera">
                      <span>Añadir más detalles (opcional)</span>
                      <Plus className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" aria-hidden="true" />
                    </summary>
                    <div className="mt-4 space-y-4">
                      {questions.slice(PRIMARY_QUESTIONS).map((q) => (
                        <QuestionField key={q.key} q={q} value={answers[q.key] ?? ''} onChange={(v) => setAnswers((p) => ({ ...p, [q.key]: v }))} />
                      ))}
                      <div className="space-y-1.5">
                        <Label htmlFor="pkg-notes" className="text-base">Pega aquí un texto</Label>
                        <p className="text-sm text-text-subtle">De un folleto, una red social o una ficha de otra tienda.</p>
                        <Textarea
                          id="pkg-notes"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          maxLength={MAX_NOTES}
                          rows={4}
                          className="min-h-[110px] resize-y bg-surface-alt text-base leading-6"
                        />
                      </div>
                    </div>
                  </details>
                </section>
                )}

                {part === 2 && (
                <section className="space-y-3" aria-labelledby="pkg-step-2">
                  <h3 id="pkg-step-2" className="flex flex-wrap items-center gap-2 text-base font-semibold text-origen-bosque">
                    2 · Tu foto de cabecera
                    <Badge variant="danger" size="xs">Obligatoria</Badge>
                  </h3>
                  <BannerPhotoField
                    file={photo}
                    verdict={verdict}
                    onChange={(f, v) => {
                      setPhoto(f);
                      setVerdict(v);
                    }}
                  />
                  <BannerAiGenerator
                    key={photo?.name ?? 'sin-foto'}
                    initialDescription={filledAnswers.whatYouDo ?? ''}
                    onAccept={(file, size) => {
                      setPhoto(file);
                      setVerdict({ kind: 'ok', ...size });
                    }}
                  />
                </section>
                )}

                {error && (
                  <Alert variant="error">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
              </div>

              <DialogFooter className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-text-subtle" data-testid="package-credits">
                  {remaining !== null ? <>Te {remaining === 1 ? 'queda' : 'quedan'} <strong className="text-origen-bosque">{creditsLabel(remaining)}</strong> · </> : null}
                  Paquete: {creditsLabel(PACKAGE_COST)}
                </p>
                <div className="flex gap-2">
                  {part === 1 ? (
                    <>
                      <Button type="button" variant="ghost" onClick={() => close(false)}>Cancelar</Button>
                      <Button type="button" variant="primary" disabled={!hasText} onClick={goToPhoto}>Siguiente</Button>
                    </>
                  ) : (
                    <>
                      <Button type="button" variant="ghost" onClick={() => setPart(1)}>Atrás</Button>
                      <Button type="button" variant="primary" disabled={!canSubmit} onClick={() => void submit()} className="whitespace-nowrap">
                        Crear mi perfil ({creditsLabel(PACKAGE_COST)})
                      </Button>
                    </>
                  )}
                </div>
              </DialogFooter>
              {part === 2 && !canSubmit && (
                <p className="px-6 pb-4 text-xs text-text-subtle" role="status">
                  {!hasText ? 'Responde al menos a una pregunta. ' : ''}
                  {!photoReady ? 'Elige una foto de cabecera válida.' : ''}
                </p>
              )}
            </>
          )}

          {step === 'loading' && (
            <div className="space-y-5 px-6 py-10 text-center" role="status" aria-live="polite" data-testid="package-loading">
              <Loader2 className="mx-auto h-9 w-9 animate-spin text-hoja-tinta" aria-hidden="true" />
              <div>
                <p className="text-lg font-semibold text-origen-bosque">Creando tu perfil…</p>
                <p className="mt-1 text-sm text-text-subtle">Puede tardar un minuto. No cierres esta ventana.</p>
              </div>
              <AiProgressSteps stages={LOADING_STAGES} current={stage} className="mx-auto max-w-sm text-left" />
            </div>
          )}

          {(step === 'review' || step === 'saving') && (
            <>
              <DialogHeaderWithClose onClose={() => close(false)} disabled={step === 'saving'}>
                <DialogTitle>Tu perfil está listo para revisar</DialogTitle>
                <DialogDescription>
                  Edita lo que quieras o quita lo que no te convenza. Al guardar, se publica en tu perfil al momento.
                </DialogDescription>
              </DialogHeaderWithClose>

              <div className="relative space-y-5 px-6 pb-2">
                <section aria-labelledby="pkg-review-photo" className="space-y-2">
                  <h3 id="pkg-review-photo" className="flex flex-wrap items-center gap-2 text-base font-semibold text-origen-bosque">
                    Foto de cabecera
                    {bannerAdjusted && <Badge variant="neutral" size="xs">Ajustada por el asistente</Badge>}
                  </h3>
                  <div className="relative">
                    {!bannerLoaded && (
                      <div className="flex h-24 items-center justify-center rounded-xl border border-border-subtle bg-surface" role="status">
                        <Loader2 className="h-6 w-6 animate-spin text-hoja-tinta" aria-hidden="true" />
                        <span className="sr-only">Cargando la foto…</span>
                      </div>
                    )}
                    {bannerPreview && (
                      // La imagen solo mide el archivo real; la vista previa fiel la dibuja BannerHeroPreview.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={bannerPreview}
                        alt="Tu foto de cabecera"
                        className="hidden"
                        onLoad={(e) => {
                          setBannerSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight });
                          setBannerLoaded(true);
                        }}
                      />
                    )}
                    {bannerLoaded && bannerPreview && bannerSize && (
                      <BannerHeroPreview src={bannerPreview} width={bannerSize.width} height={bannerSize.height} aiGenerated={bannerFromAi} />
                    )}
                  </div>
                  {previewTagline && (
                    <p className="text-center text-sm font-medium text-origen-bosque" data-testid="review-tagline-preview">
                      «{previewTagline}»
                    </p>
                  )}
                </section>

                {drafts.map((d) => (
                  <section key={d.field} aria-labelledby={`pkg-field-${d.field}`} className="space-y-2 rounded-2xl border border-border-subtle bg-surface-alt p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 id={`pkg-field-${d.field}`} className="text-base font-semibold text-origen-bosque">
                        {PROFILE_REVIEW_FIELD_LABELS[d.field]}
                      </h3>
                      <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm text-origen-oscuro">
                        <input
                          type="checkbox"
                          checked={d.include}
                          disabled={step === 'saving'}
                          onChange={(e) => setDrafts((prev) => prev.map((x) => (x.field === d.field ? { ...x, include: e.target.checked } : x)))}
                          className="h-5 w-5 accent-origen-bosque"
                        />
                        Usar
                      </label>
                    </div>
                    <Textarea
                      aria-labelledby={`pkg-field-${d.field}`}
                      value={d.text}
                      disabled={!d.include || step === 'saving'}
                      onChange={(e) => setDrafts((prev) => prev.map((x) => (x.field === d.field ? { ...x, text: e.target.value } : x)))}
                      rows={d.field === 'tagline' ? 2 : 5}
                      className="resize-y bg-surface-alt text-base leading-6"
                    />
                    {d.reason && <p className="text-xs text-text-subtle">Basado en: {d.reason}</p>}
                    {d.include && (
                      <div className="flex flex-wrap gap-2" role="group" aria-label={`Ajustar ${PROFILE_REVIEW_FIELD_LABELS[d.field]}`}>
                        {REFINE_OPTIONS.map((o) => (
                          <button
                            key={o.value}
                            type="button"
                            disabled={!!refining || step === 'saving'}
                            onClick={() => void refine(d, o.value)}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border-subtle bg-origen-pastel/60 px-3 text-sm font-medium text-hoja-tinta hover:bg-origen-pastel disabled:opacity-60"
                          >
                            {refining === d.field && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                            {o.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                ))}

                <p className="text-sm text-text-subtle" data-testid="review-summary">
                  Se guardará: {includedCount === 0 ? 'solo la foto de cabecera' : `la foto de cabecera y ${includedCount} ${includedCount === 1 ? 'texto' : 'textos'}`}.
                  Nada se publica hasta que pulses «Guardar mi perfil».
                </p>

                {error && (
                  <Alert variant="error">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                {confirmDiscard && (
                  <Alert variant="warning" data-testid="package-discard-confirm">
                    <AlertDescription>
                      <p className="font-semibold">Tu perfil con IA ya está creado y pagado ({creditsLabel(PACKAGE_COST)}), pero aún no lo has guardado.</p>
                      <p className="mt-1">Si sales ahora se perderá la foto y los textos, y no se devuelven los créditos.</p>
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <Button type="button" variant="primary" onClick={() => setConfirmDiscard(false)}>Seguir revisando</Button>
                        <Button type="button" variant="ghost" className={TINTED_BUTTON} onClick={discard}>Salir sin guardar</Button>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}

                {step === 'saving' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface-alt/85 backdrop-blur-[1px]" role="status" aria-live="polite" data-testid="package-saving">
                    <Loader2 className="h-9 w-9 animate-spin text-hoja-tinta" aria-hidden="true" />
                    <p className="text-base font-semibold text-origen-bosque">Guardando tu perfil…</p>
                    <p className="text-sm text-text-subtle">Subiendo la foto y guardando los textos.</p>
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button type="button" variant="ghost" disabled={step === 'saving'} onClick={() => close(false)}>
                  Descartar
                </Button>
                <Button type="button" variant="primary" disabled={step === 'saving'} onClick={() => void save()} leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}>
                  Guardar mi perfil
                </Button>
              </DialogFooter>
            </>
          )}

          {step === 'saved' && (
            <div className="space-y-4 px-6 py-8 text-center" data-testid="package-saved">
              <CheckCircle2 className="mx-auto h-12 w-12 text-feedback-success-text" aria-hidden="true" />
              <div>
                <p className="text-lg font-semibold text-origen-bosque">¡Perfil guardado!</p>
                <p className="mt-1 text-sm text-text-subtle">Tu foto de cabecera y tus textos ya están publicados. Puedes retocarlos cuando quieras.</p>
              </div>
              <Button type="button" variant="primary" onClick={() => close(false)}>Ver mi perfil</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AddCreditsModal
        open={showCredits}
        onOpenChange={setShowCredits}
        onCreditsPurchased={() => {
          setShowCredits(false);
          getAiAssistQuota().then(setQuota).catch(() => undefined);
        }}
      />
    </>
  );
}

function QuestionField({
  q,
  value,
  onChange,
}: {
  q: { key: string; label: string; placeholder: string };
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`pkg-${q.key}`} className="text-base">
        {q.label}
      </Label>
      <Textarea
        id={`pkg-${q.key}`}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, MAX_ANSWER))}
        placeholder={q.placeholder}
        maxLength={MAX_ANSWER}
        rows={3}
        className="min-h-[88px] resize-y bg-surface-alt text-base leading-6"
      />
      <VoiceInputButton label={`Dictar: ${q.label}`} onText={(chunk) => onChange(appendDictation(value, chunk).slice(0, MAX_ANSWER))} />
    </div>
  );
}

