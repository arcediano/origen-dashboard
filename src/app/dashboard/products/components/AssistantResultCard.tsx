'use client';

/**
 * Resultado del asistente IA al crear un producto: un único bloque claro con lo que ya está listo y
 * lo que falta, cada punto con su acción. Sustituye al aviso genérico de «añade el precio» (que
 * seguía saliendo aunque el precio ya estuviera) y ofrece el formato de venta con sus variantes.
 */
import Link from 'next/link';
import { CheckCircle2, Circle, ChevronRight } from 'lucide-react';
import { Button } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import type { Product } from '@/types/product';

export type AssistantNutritionSource = 'label' | 'usda' | 'exempt' | 'none' | null;

type ResultProduct = Pick<Product, 'id' | 'basePrice' | 'hasVariants' | 'variants' | 'netContent' | 'netContentUnit'> &
  Partial<Pick<Product, 'isSeasonal' | 'seasonMonths'>>;

export interface ResultItem {
  id: 'texts' | 'price' | 'format' | 'season' | 'nutrition';
  done: boolean;
  title: string;
  detail: string;
  action?: { label: string; step: 'basic' | 'pricing' | 'nutritional' | 'production' };
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** «junio, julio y agosto» a partir de los números de mes (1-12). */
function formatMonths(months: number[]): string {
  const names = [...new Set(months)].filter((m) => m >= 1 && m <= 12).sort((a, b) => a - b).map((m) => MONTHS[m - 1]);
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

const eur = (v: number) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(v);

/** Qué ha dejado hecho el asistente y qué falta, a partir del producto real y del origen de la nutrición. */
export function buildResultItems(
  product: ResultProduct,
  nutrition: AssistantNutritionSource,
  moreFormats = false,
): ResultItem[] {
  const variantPrices = (product.variants ?? []).map((v) => Number((v as { price?: number }).price ?? 0)).filter((p) => p > 0);
  const hasPrice = product.hasVariants ? variantPrices.length > 0 : (product.basePrice ?? 0) > 0;
  const priceLabel = product.hasVariants
    ? variantPrices.length
      ? `Desde ${eur(Math.min(...variantPrices))}`
      : ''
    : eur(product.basePrice ?? 0);
  const format = product.netContent ? `${product.netContent} ${product.netContentUnit ?? ''}`.trim() : '';

  return [
    {
      id: 'texts',
      done: true,
      title: 'Textos redactados por la IA',
      detail: 'Descripción, origen y elaboración. Léelos y corrige lo que no te encaje.',
      action: { label: 'Revisar textos', step: 'basic' },
    },
    hasPrice
      ? { id: 'price', done: true, title: 'Precio', detail: priceLabel, action: { label: 'Cambiar', step: 'pricing' } }
      : { id: 'price', done: false, title: 'Falta el precio', detail: 'Es obligatorio para publicar.', action: { label: 'Añadir precio', step: 'pricing' } },
    {
      id: 'format',
      // Dijo en el asistente que vende en más de un formato y aún no ha añadido ninguna variante.
      done: !(moreFormats && !product.hasVariants),
      title: moreFormats && !product.hasVariants
        ? 'Añade tus otros formatos'
        : product.hasVariants ? 'Varios formatos de venta' : format ? `Se vende por ${format}` : 'Formato de venta',
      detail: moreFormats && !product.hasVariants
        ? `Lo de ${format || 'la ficha'} es el formato principal. Añade los demás como variantes, cada uno con su precio y stock.`
        : product.hasVariants
        ? `${product.variants.length} formato${product.variants.length === 1 ? '' : 's'} con su precio y stock.`
        : '¿Lo vendes también en otros formatos (250 g, 500 g…)? Añádelos como variantes, cada uno con su precio.',
      action: { label: product.hasVariants ? 'Gestionar formatos' : 'Añadir formatos', step: 'pricing' },
    },
    ...(product.isSeasonal && (product.seasonMonths?.length ?? 0) > 0
      ? [
          {
            id: 'season' as const,
            done: true,
            title: 'Producto de temporada',
            detail: `La IA sugiere ${formatMonths(product.seasonMonths ?? [])}. Compruébalo: solo se destaca como «de temporada» en esos meses.`,
            action: { label: 'Revisar meses', step: 'production' as const },
          },
        ]
      : []),
    nutrition === 'exempt'
      ? { id: 'nutrition', done: true, title: 'Información nutricional', detail: 'No hace falta: las aguas están exentas de tabla nutricional e ingredientes.' }
      : nutrition === 'none'
      ? { id: 'nutrition', done: false, title: 'Información nutricional', detail: 'No hemos podido rellenarla. Añádela antes de publicar.', action: { label: 'Añadir', step: 'nutritional' } }
      : nutrition === 'usda'
        ? { id: 'nutrition', done: true, title: 'Información nutricional orientativa', detail: 'Valores por 100 g de la base pública de USDA, no de tu etiqueta: revísalos.', action: { label: 'Revisar', step: 'nutritional' } }
        : { id: 'nutrition', done: true, title: 'Información nutricional', detail: 'Leída de la foto de tu etiqueta: compruébala.', action: { label: 'Comprobar', step: 'nutritional' } },
  ];
}

export function AssistantResultCard({
  product,
  nutrition,
  moreFormats = false,
  onLater,
  className,
}: {
  product: ResultProduct;
  nutrition: AssistantNutritionSource;
  moreFormats?: boolean;
  onLater: () => void;
  className?: string;
}) {
  const items = buildResultItems(product, nutrition, moreFormats);
  const pending = items.filter((i) => !i.done).length;
  const edit = (step?: string) => `/dashboard/products/${product.id}/edit${step ? `?step=${step}` : ''}`;

  return (
    <section
      data-testid="assistant-result"
      aria-labelledby="assistant-result-title"
      className={cn('rounded-[28px] border border-origen-pradera/25 bg-surface-alt p-5 shadow-sm sm:p-6', className)}
    >
      <h2 id="assistant-result-title" className="text-lg font-semibold text-origen-bosque sm:text-xl">
        Tu borrador está listo
      </h2>
      <p className="mt-1 text-sm text-text-subtle">
        {pending > 0
          ? `Revísalo y completa ${pending === 1 ? 'lo que falta' : `los ${pending} puntos que faltan`} para publicarlo.`
          : 'Revísalo con calma y publícalo cuando quieras.'}
      </p>

      <ul className="mt-4 divide-y divide-border-subtle">
        {items.map((item) => (
          <li key={item.id} data-testid={`assistant-item-${item.id}`} data-done={item.done}>
            <Link
              href={edit(item.action?.step)}
              className="flex min-h-14 items-start gap-3 py-3 text-left transition-colors hover:bg-origen-crema/40"
            >
              {item.done ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-origen-hoja" aria-hidden="true" />
              ) : (
                <Circle className="mt-0.5 h-5 w-5 shrink-0 text-feedback-warning-text" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-origen-bosque">{item.title}</span>
                <span className="mt-0.5 block text-sm text-text-subtle">{item.detail}</span>
              </span>
              {item.action && (
                <span className="flex shrink-0 items-center gap-0.5 pt-0.5 text-sm font-medium text-hoja-tinta">
                  <span className="hidden sm:inline">{item.action.label}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Link href={edit()} className="sm:w-auto">
          <Button variant="primary" size="lg" className="w-full">
            Revisar y completar
          </Button>
        </Link>
        <Button variant="ghost" className={TINTED_BUTTON} onClick={onLater}>
          Revisar más tarde
        </Button>
      </div>
    </section>
  );
}
