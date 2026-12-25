'use client';

/**
 * @component ProductImprovementCard
 * @description «Mejorar con IA» para una ficha ya creada (propuesta A, 2026-12-25): una tarjeta con las mejoras que
 * tiene sentido pedir (foto con fondo blanco, descripción y categoría, alérgenos e ingredientes desde la etiqueta).
 * La IA devuelve PROPUESTAS que el productor acepta o descarta una a una; nada se guarda sin su clic y solo se cobra
 * 1 crédito por cada mejora que se entrega.
 */

import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Sparkles } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle, Button } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import type { Product } from '@/types/product';
import {
  AiAssistError,
  getAiAssistQuota,
  improveProductCopy,
  improveProductLabel,
  improveProductPhoto,
  type ImproveCopyProposal,
  type ImproveLabelImages,
  type ImproveLabelProposal,
  type RegeneratedProductPhoto,
} from '@/lib/api/ai-assist';
import type { AiAssistQuota } from '@/lib/ai-assist/label-proposal';
import { resizeLabelImage } from '@/lib/ai-assist/resize-label-image';
import { AddCreditsModal } from './ai-onboarding/AddCreditsModal';

type Kind = 'photo' | 'copy' | 'label';

interface Outcome<T> {
  status: 'ready' | 'applied' | 'discarded' | 'error';
  proposal?: T;
  error?: string;
}

export interface ProductImprovementCardProps {
  product: Pick<
    Product,
    'id' | 'name' | 'mainImage' | 'fullDescription' | 'categoryName' | 'nutritionalInfo' | 'nutritionalExemption'
  >;
  onApplyPhoto: (photo: RegeneratedProductPhoto) => Promise<void>;
  onApplyCopy: (proposal: ImproveCopyProposal) => Promise<void>;
  onApplyLabel: (proposal: ImproveLabelProposal) => Promise<void>;
  className?: string;
}

const plainLength = (html?: string) => (html ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().length;

export function ProductImprovementCard({ product, onApplyPhoto, onApplyCopy, onApplyLabel, className }: ProductImprovementCardProps) {
  const offerPhoto = !!product.mainImage;
  const shortText = plainLength(product.fullDescription) < 200;
  const needsLabel =
    !product.nutritionalExemption &&
    !(product.nutritionalInfo?.allergens?.length || product.nutritionalInfo?.ingredients?.length);

  const [selected, setSelected] = useState<Record<Kind, boolean>>({ photo: offerPhoto, copy: shortText, label: false });
  const [labelFiles, setLabelFiles] = useState<{ nutrition?: File; ingredients?: File }>({});
  const [quota, setQuota] = useState<AiAssistQuota | null>(null);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<{
    photo?: Outcome<RegeneratedProductPhoto>;
    copy?: Outcome<ImproveCopyProposal>;
    label?: Outcome<ImproveLabelProposal>;
  } | null>(null);
  const [showCredits, setShowCredits] = useState(false);
  const [applying, setApplying] = useState<Kind | null>(null);
  const nutritionInput = useRef<HTMLInputElement>(null);
  const ingredientsInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    getAiAssistQuota()
      .then((q) => !cancelled && setQuota(q))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const hasLabelPhotos = !!(labelFiles.nutrition || labelFiles.ingredients);
  const active: Kind[] = (['photo', 'copy', 'label'] as Kind[]).filter(
    (k) => selected[k] && (k !== 'label' || hasLabelPhotos),
  );
  const remaining = quota ? Math.max(0, quota.total - quota.used) : null;
  const notEnough = remaining !== null && remaining < active.length;
  const unavailable = quota?.enabled === false;

  const refreshQuota = () => getAiAssistQuota().then(setQuota).catch(() => undefined);

  const run = async () => {
    setRunning(true);
    setResults(null);
    const message = (e: unknown) => (e instanceof Error ? e.message : 'No se ha podido completar. No se ha cobrado ningún crédito.');
    const guard = async <T,>(fn: () => Promise<T>): Promise<Outcome<T>> => {
      try {
        return { status: 'ready', proposal: await fn() };
      } catch (e) {
        if (e instanceof AiAssistError && e.code === 'AI_PRODUCER_QUOTA_EXCEEDED') setShowCredits(true);
        return { status: 'error', error: message(e) };
      }
    };
    const toPayload = async (file?: File) => (file ? await resizeLabelImage(file) : undefined);
    const [photo, copy, label] = await Promise.all([
      active.includes('photo') ? guard(() => improveProductPhoto(product.id)) : undefined,
      active.includes('copy') ? guard(() => improveProductCopy(product.id)) : undefined,
      active.includes('label')
        ? guard(async () => {
            const images: ImproveLabelImages = {
              nutrition: await toPayload(labelFiles.nutrition),
              ingredients: await toPayload(labelFiles.ingredients),
            };
            return improveProductLabel(product.id, images);
          })
        : undefined,
    ]);
    setResults({ photo, copy, label });
    setRunning(false);
    void refreshQuota();
  };

  const resolve = <K extends Kind>(kind: K, status: 'applied' | 'discarded' | 'error', error?: string) =>
    setResults((prev) => (prev ? { ...prev, [kind]: { ...(prev[kind] as object), status, error } } : prev));

  const apply = async (kind: Kind) => {
    if (!results) return;
    setApplying(kind);
    try {
      if (kind === 'photo' && results.photo?.proposal) await onApplyPhoto(results.photo.proposal);
      if (kind === 'copy' && results.copy?.proposal) await onApplyCopy(results.copy.proposal);
      if (kind === 'label' && results.label?.proposal) await onApplyLabel(results.label.proposal);
      resolve(kind, 'applied');
    } catch (e) {
      resolve(kind, 'error', e instanceof Error ? e.message : 'No se ha podido guardar el cambio.');
    } finally {
      setApplying(null);
    }
  };

  if (!offerPhoto && !shortText && !needsLabel) return null;

  const allResolved =
    !!results && (['photo', 'copy', 'label'] as Kind[]).every((k) => !results[k] || results[k]!.status !== 'ready');

  return (
    <section
      data-testid="product-improvement"
      aria-labelledby="improve-title"
      className={cn('rounded-2xl border-[1.5px] border-hoja-tinta/70 bg-surface p-4 shadow-md sm:p-5', className)}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-origen-pradera/15">
          <Sparkles className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="improve-title" className="text-base font-semibold text-origen-bosque">
            Tu ficha se puede mejorar con IA
          </h2>
          <p className="mt-1 text-sm text-text-subtle">Marca lo que quieres que haga. Verás cada propuesta antes de aplicarla.</p>
        </div>
      </div>

      {!results && (
        <div className="mt-4 space-y-3">
          {offerPhoto && (
            <Choice
              id="improve-photo"
              checked={selected.photo}
              onChange={(v) => setSelected((s) => ({ ...s, photo: v }))}
              title="Foto con fondo blanco y cuadrada"
              hint="Se mantiene el mismo producto; si la IA lo cambia, no se aplica ni se cobra."
            />
          )}
          <Choice
            id="improve-copy"
            checked={selected.copy}
            onChange={(v) => setSelected((s) => ({ ...s, copy: v }))}
            title="Descripción y categoría"
            hint={shortText ? 'La descripción actual es muy corta.' : 'Propone un texto más completo y revisa la categoría.'}
          />
          {needsLabel && (
            <div className="space-y-2">
              <Choice
                id="improve-label"
                checked={selected.label}
                onChange={(v) => setSelected((s) => ({ ...s, label: v }))}
                title="Alérgenos e ingredientes"
                hint="Necesita una foto de la etiqueta. Sin ella no se inventan."
              />
              {selected.label && (
                <div className="ml-9 flex flex-wrap gap-2">
                  <input ref={nutritionInput} type="file" accept="image/*" hidden onChange={(e) => setLabelFiles((f) => ({ ...f, nutrition: e.target.files?.[0] }))} />
                  <input ref={ingredientsInput} type="file" accept="image/*" hidden onChange={(e) => setLabelFiles((f) => ({ ...f, ingredients: e.target.files?.[0] }))} />
                  <Button type="button" variant="secondary" size="sm" onClick={() => ingredientsInput.current?.click()}>
                    <ImagePlus className="mr-2 h-4 w-4" aria-hidden="true" />
                    {labelFiles.ingredients ? 'Ingredientes ✓' : 'Foto de ingredientes'}
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={() => nutritionInput.current?.click()}>
                    <ImagePlus className="mr-2 h-4 w-4" aria-hidden="true" />
                    {labelFiles.nutrition ? 'Tabla nutricional ✓' : 'Foto de la tabla nutricional'}
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 px-1 text-sm text-text-subtle" data-testid="improve-cost">
            <span>Total si se entrega todo</span>
            <span className="font-semibold text-origen-bosque">
              {active.length} {active.length === 1 ? 'crédito' : 'créditos'}
              {remaining !== null ? ` · tienes ${remaining}` : ''}
            </span>
          </div>

          {unavailable && <p className="text-sm text-text-subtle">El asistente de IA no está disponible en este momento.</p>}
          {notEnough && !unavailable && (
            <p className="text-sm text-feedback-warning-text" role="status">
              No te llegan los créditos para todo lo marcado: desmarca alguna mejora o recarga.
            </p>
          )}

          <Button type="button" className="w-full" onClick={run} disabled={running || active.length === 0 || notEnough || unavailable} loading={running}>
            Mejorar con IA
          </Button>
          <button
            type="button"
            onClick={() => setShowCredits(true)}
            className="inline-flex min-h-11 w-full items-center justify-center text-sm font-semibold text-origen-bosque underline decoration-origen-pradera underline-offset-4"
          >
            Recargar créditos
          </button>
        </div>
      )}

      {results && (
        <div className="mt-4 space-y-4" data-testid="improve-results">
          {results.photo && (
            <Result title="Foto" outcome={results.photo} applying={applying === 'photo'} onApply={() => apply('photo')} onDiscard={() => resolve('photo', 'discarded')}>
              {results.photo.proposal && (
                <div className="flex items-center gap-3">
                  {product.mainImage && <img src={product.mainImage.url} alt="Foto actual" className="h-20 w-20 rounded-xl object-cover" />}
                  <span aria-hidden="true">→</span>
                  <img src={results.photo.proposal.url} alt="Foto propuesta por la IA" className="h-20 w-20 rounded-xl border border-border object-cover" />
                </div>
              )}
            </Result>
          )}
          {results.copy && (
            <Result title="Descripción y categoría" outcome={results.copy} applying={applying === 'copy'} onApply={() => apply('copy')} onDiscard={() => resolve('copy', 'discarded')}>
              {results.copy.proposal && (
                <div className="space-y-2">
                  <div
                    className="text-sm leading-relaxed text-foreground [&_p]:mb-2"
                    // El backend devuelve párrafos <p> generados desde texto plano.
                    dangerouslySetInnerHTML={{ __html: results.copy.proposal.fullDescription }}
                  />
                  <p className="text-xs text-text-subtle">
                    Categoría: {results.copy.proposal.categoryName}
                    {results.copy.proposal.subcategoryName ? ` · ${results.copy.proposal.subcategoryName}` : ''}
                    {product.categoryName && product.categoryName !== results.copy.proposal.categoryName ? ` (ahora: ${product.categoryName})` : ''}
                  </p>
                </div>
              )}
            </Result>
          )}
          {results.label && (
            <Result title="Alérgenos e ingredientes" outcome={results.label} applying={applying === 'label'} onApply={() => apply('label')} onDiscard={() => resolve('label', 'discarded')}>
              {results.label.proposal && <LabelSummary info={results.label.proposal.nutritionalInfo} />}
            </Result>
          )}
          {allResolved && (
            <Button type="button" variant="secondary" onClick={() => setResults(null)}>
              Hacer otra mejora
            </Button>
          )}
        </div>
      )}

      <AddCreditsModal open={showCredits} onOpenChange={setShowCredits} onCreditsPurchased={refreshQuota} />
    </section>
  );
}

function Choice({ id, checked, onChange, title, hint }: { id: string; checked: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border p-3',
        checked ? 'border-origen-pradera/50 bg-origen-pradera/10' : 'border-dashed border-border bg-surface',
      )}
    >
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#1d4a37]" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-origen-bosque">{title}</span>
        <span className="mt-0.5 block text-xs text-text-subtle">{hint}</span>
      </span>
      <span className="whitespace-nowrap text-xs font-bold text-hoja-tinta">1 crédito</span>
    </label>
  );
}

function Result<T>({
  title,
  outcome,
  applying,
  onApply,
  onDiscard,
  children,
}: {
  title: string;
  outcome: Outcome<T>;
  applying: boolean;
  onApply: () => void;
  onDiscard: () => void;
  children?: React.ReactNode;
}) {
  if (outcome.status === 'error') {
    return (
      <Alert variant="warning">
        <AlertTitle>{title}: no se ha podido</AlertTitle>
        <AlertDescription>{outcome.error}</AlertDescription>
      </Alert>
    );
  }
  return (
    <div className="space-y-3 rounded-2xl border border-origen-pradera/40 bg-origen-pradera/5 p-3" data-testid={`improve-result-${title}`}>
      <p className="text-xs font-bold uppercase tracking-wide text-hoja-tinta">{title} · propuesta de la IA</p>
      {children}
      {outcome.status === 'ready' && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={onApply} loading={applying}>
            Usar esta propuesta
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={onDiscard} disabled={applying}>
            Descartar
          </Button>
        </div>
      )}
      {outcome.status === 'applied' && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-hoja-tinta">
          <Check className="h-4 w-4" aria-hidden="true" /> Aplicado a la ficha
        </p>
      )}
      {outcome.status === 'discarded' && <p className="text-sm text-text-subtle">Descartada (ya se descontó el crédito de la propuesta entregada).</p>}
    </div>
  );
}

function LabelSummary({ info }: { info: Record<string, unknown> }) {
  const list = (key: string) => (Array.isArray(info[key]) ? (info[key] as string[]) : []);
  const rows: Array<[string, string]> = [
    ['Ingredientes', list('ingredients').join(', ')],
    ['Alérgenos', list('allergens').join(', ')],
    ['Puede contener', list('mayContain').join(', ')],
    ['Conservación', typeof info.storageInstructions === 'string' ? info.storageInstructions : ''],
    ['Energía', typeof info.calories === 'number' ? `${info.calories} kcal / 100 g` : ''],
  ];
  return (
    <dl className="space-y-1 text-sm">
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k} className="flex flex-wrap gap-x-2">
            <dt className="font-semibold text-origen-bosque">{k}:</dt>
            <dd className="text-foreground">{v}</dd>
          </div>
        ))}
    </dl>
  );
}
