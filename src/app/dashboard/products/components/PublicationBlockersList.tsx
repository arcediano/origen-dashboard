/**
 * @file PublicationBlockersList.tsx
 * @description Lo que impide enviar el producto a revisión (stock, precio,
 * descripción, categoría, imagen, nutricional…), TODO junto y con la acción
 * para arreglarlo a la vista: stock y precio se corrigen en el propio panel
 * (sin entrar al formulario ni pulsar «Corregir»); el resto enlaza
 * directamente al paso del formulario que lo arregla.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { Button } from '@arcediano/ux-library';
import { updateProduct, updateProductStock, type PublicationRequirement } from '@/lib/api/products';
import { FORM_STEPS, defaultNutritionalInfo } from '@/types/product';
import type { Product } from '@/types/product';
import { cn } from '@/lib/utils';
import { NO_SPECIAL_STORAGE } from '@/lib/products/storage';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';

function InlineNumberFix({
  id,
  label,
  hint,
  unit,
  step,
  min,
  onSave,
}: {
  id: string;
  label: string;
  hint: string;
  unit?: string;
  step: string;
  min: string;
  onSave: (value: number) => Promise<string | null>;
}) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const parsed = Number(value.replace(',', '.'));
  const valid = value.trim() !== '' && Number.isFinite(parsed) && parsed > 0;

  const save = async () => {
    if (!valid) return;
    setBusy(true);
    setError(null);
    const problem = await onSave(parsed);
    setBusy(false);
    if (problem) setError(problem);
    else setDone(true);
  };

  if (done) {
    return (
      <p className="flex items-center gap-1.5 text-sm font-medium text-feedback-success-text" role="status">
        <Check className="h-4 w-4" aria-hidden="true" />
        {label} guardado.
      </p>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <p className="text-xs text-text-subtle">{hint}</p>
      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative sm:w-40">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            min={min}
            step={step}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void save()}
            className="h-11 w-full rounded-xl border border-border bg-surface px-3 pr-10 text-sm text-foreground focus:border-origen-pradera focus:outline-none focus:ring-2 focus:ring-origen-pradera/30"
          />
          {unit && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-subtle">
              {unit}
            </span>
          )}
        </div>
        <Button
          variant="primary"
          size="sm"
          className="w-full sm:w-auto"
          onClick={save}
          disabled={!valid || busy}
          loading={busy}
          loadingText="Guardando..."
        >
          Guardar
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-feedback-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}

/** «Sin condiciones especiales»: lo confirma el productor con un toque (la IA no lo inventa). */
function NoSpecialStorageButton({
  productId,
  nutritionalInfo,
  onProductUpdated,
}: {
  productId: string;
  nutritionalInfo?: Product['nutritionalInfo'];
  onProductUpdated?: (updated?: Product) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    const res = await updateProduct(productId, {
      nutritionalInfo: { ...(nutritionalInfo ?? defaultNutritionalInfo), storageInstructions: NO_SPECIAL_STORAGE },
    });
    setBusy(false);
    if (res.error) setError(res.error);
    else onProductUpdated?.(res.data);
  };
  return (
    <div className="space-y-1.5">
      <Button type="button" variant="secondary" onClick={save} loading={busy} className={cn('w-full', TINTED_BUTTON)}>
        Sin condiciones especiales de conservación
      </Button>
      {error && (
        <p role="alert" className="text-xs text-feedback-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}

export function PublicationBlockersList({
  product,
  missing,
  onProductUpdated,
}: {
  product: Pick<Product, 'id' | 'hasVariants'> & Partial<Pick<Product, 'nutritionalInfo'>>;
  missing: PublicationRequirement[];
  /** Tras guardar stock/precio: el padre recarga el producto y el estado de publicación. */
  onProductUpdated?: (updated?: Product) => void;
}) {
  const hasVariants = product.hasVariants === true;
  const editBase = `/dashboard/products/${product.id}/edit`;

  const isInline = (req: PublicationRequirement) => !hasVariants && (req.id === 'stock' || req.id === 'price');
  const inline = missing.filter(isInline);
  // Lo que se arregla en el mismo paso del formulario va junto, con un solo botón (no uno por línea).
  const groups = new Map<string, PublicationRequirement[]>();
  for (const req of missing.filter((r) => !isInline(r))) {
    groups.set(req.stepId, [...(groups.get(req.stepId) ?? []), req]);
  }

  return (
    <ul className="space-y-2.5" data-testid="publication-blockers">
      {inline.map((req) => (
        <li key={req.id} className="rounded-2xl border border-border-subtle bg-surface-alt p-3 text-foreground sm:p-4">
          {req.id === 'stock' ? (
            <InlineNumberFix
              id={`fix-${req.id}`}
              label="Stock disponible"
              hint="Indica cuántas unidades tienes para vender (mayor que 0)."
              unit="uds"
              step="1"
              min="1"
              onSave={async (n) => {
                const res = await updateProductStock(product.id, 'set', Math.floor(n));
                if (res.error) return res.error;
                onProductUpdated?.(res.data);
                return null;
              }}
            />
          ) : (
            <InlineNumberFix
              id={`fix-${req.id}`}
              label="Precio"
              hint="Precio de venta al público, IVA incluido (mayor que 0)."
              unit="€"
              step="0.01"
              min="0.01"
              onSave={async (n) => {
                const res = await updateProduct(product.id, { basePrice: n });
                if (res.error) return res.error;
                onProductUpdated?.(res.data);
                return null;
              }}
            />
          )}
        </li>
      ))}
      {[...groups.entries()].map(([stepId, reqs]) => {
        const stepLabel = FORM_STEPS.find((s) => s.id === stepId)?.label;
        return (
          <li
            key={stepId}
            className="space-y-3 rounded-2xl border border-border-subtle bg-surface-alt p-3 text-foreground sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0 sm:p-4"
          >
            <ul className="space-y-2">
              {reqs.map((req) => (
                <li key={req.id} className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-feedback-warning-text" aria-hidden="true" />
                  <span className="text-sm leading-snug text-foreground">{req.message}</span>
                </li>
              ))}
            </ul>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:max-w-xs">
            {reqs.some((r) => r.id === 'storage') && product.nutritionalInfo !== undefined && (
              <NoSpecialStorageButton productId={product.id} nutritionalInfo={product.nutritionalInfo} onProductUpdated={onProductUpdated} />
            )}
            <Link
              href={`${editBase}?step=${stepId}`}
              className={cn(
                'inline-flex min-h-11 w-full items-center justify-center gap-1.5 px-4 text-sm font-semibold',
                TINTED_BUTTON,
              )}
            >
              {stepLabel ? `Completar «${stepLabel}»` : 'Corregir'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
