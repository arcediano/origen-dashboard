'use client';

/**
 * Reservar un punto de publicidad (CPD): el productor elige DÓNDE se verá su banner, QUÉ promociona (un producto o su perfil),
 * CUÁNDO (días desde mañana), escribe los textos del banner viendo cómo quedará y paga con tarjeta o con créditos. La foto no se sube ni se
 * retoca: es la de su producto (o, en un perfil, el collage de sus más vendidos o una foto de su perfil). Los textos los escribe
 * él (sin asistente de IA); antes de pagar se corrige la ortografía y se bloquea lo no permitido. La campaña queda pendiente de
 * revisión; si se rechaza se devuelve todo el importe.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Check, Eye, ImageIcon, Lightbulb, Megaphone, Monitor, Pencil, ShieldCheck, Smartphone } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardIconHeader,
  EmptyState,
  Input,
  Label,
  PageError,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  appShellPaddingClass,
  NAV_HEIGHT_MOBILE_DASHBOARD,
} from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import {
  CTA_MAX,
  FORMAT_INFO,
  PACK_DAYS,
  PACK_DISCOUNT_PERCENT,
  SHOWCASE_PRODUCTS,
  type PackDays,
  packTotalCents,
  HEADLINE_MAX,
  SURFACE_LABELS,
  TAGLINE_MAX,
  bannerIssues,
  firstBookableDay,
  madridToday,
  formatDay,
  formatCredits,
  formatEur,
  isReservable,
  OBJECTIVE_INFO,
  CPD_TERMS,
  placementsForObjective,
  type AdObjective,
  windowError,
  addDays,
} from '@/lib/ad-reservation-flow';
import {
  fetchAdAvailability,
  fetchAdPlacements,
  type PlacementAvailability,
  fetchMyTerritories,
  type MyTerritory,
  quoteReservation,
  type AdPlacement,
  type AdTargetType,
  type CreateReservationInput,
  type ReservationQuote,
  type ReservationSummary,
} from '@/lib/api/ad-reservations';
import { fetchProducts } from '@/lib/api/products';
import { fetchCategories, type CategoryOption } from '@/lib/api/categories';
import { getProducerProfile } from '@/lib/api/producers';
import { reviewAdBannerText, type AdTextReview } from '@/lib/api/ai-assist';
import { AdBannerPreview, type PreviewDevice } from './components/AdBannerPreview';
import { EDITORIAL_PLACEMENTS, PRODUCER_CARD_PLACEMENTS, SponsoredPreview } from './components/SponsoredPreview';
import { packSelection, toDayMap } from '@/lib/ad-calendar';
import { PlacementExample } from './components/PlacementExample';
import { AvailabilityCalendar } from './components/AvailabilityCalendar';
import { ReservationPayment } from './components/ReservationPayment';
import { CreditsReservationPayment } from './components/CreditsReservationPayment';

type Step = 'punto' | 'destino' | 'fechas' | 'banner' | 'pago';
/** `hint`: lo que se decide en el paso (cabecera compacta); `title`/`intro`/`needs`: la explicación completa de cada paso. */
const STEPS: { id: Step; label: string; hint: string; title: string; intro: string; needs: string }[] = [
  {
    id: 'punto',
    label: 'Dónde',
    hint: 'Sitio de la web y la app',
    title: 'Elige tu objetivo y dónde se verá',
    intro: 'Empieza por lo que quieres conseguir: dar visibilidad a tu tienda o promocionar un producto. Te enseñamos solo los puntos de Origen compatibles, en la web y en la app.',
    needs: 'Elige un objetivo y un punto. El precio por día es orientativo: el total lo ves en el paso 3.',
  },
  {
    id: 'destino',
    label: 'Qué',
    hint: 'Producto o tu perfil',
    title: 'Elige qué quieres destacar',
    intro: 'El banner llevará al comprador directamente a un producto o a tu perfil de productor. Si promocionas tu perfil, se le enseña quién eres y qué vendes.',
    needs: 'Necesitas un producto activo con foto, o tu perfil publicado. Algunos puntos piden además una categoría o territorio.',
  },
  {
    id: 'fechas',
    label: 'Cuándo',
    hint: 'Primer día y duración',
    title: 'Elige cuántos días y desde cuándo',
    intro: 'Contratas días seguidos, sin permanencia. Cuantos más días, menos pagas por cada uno. Solo se cobra lo que reservas, con el IVA incluido.',
    needs: 'Elige un pack de días y pulsa el primer día en el calendario. Se reserva desde mañana; los días en rojo ya están completos.',
  },
  {
    id: 'banner',
    label: 'Banner',
    hint: 'Textos y vista previa',
    title: 'Escribe los textos y comprueba cómo se verá',
    intro: 'La foto es la de tu producto o de tu perfil, sin retocar. Tú pones el titular, una frase y el botón; a la derecha ves el resultado en móvil y en escritorio.',
    needs: 'Un titular claro y un botón con una acción («Pídelo», «Conócenos»). Revisamos la ortografía antes de pasar al pago.',
  },
  {
    id: 'pago',
    label: 'Pago',
    hint: 'Revisión y tarjeta',
    title: 'Revisa tu reserva y paga',
    intro: 'Pagas una sola vez con tarjeta. Una persona del equipo revisa el banner antes de publicarlo; si no se aprueba, te devolvemos todo el importe.',
    needs: 'Comprueba el resumen. No hay cuotas ni renovaciones: la campaña termina sola el último día.',
  },
];

interface ProductChoice {
  slug: string;
  name: string;
  categoryId: string;
  description: string;
  image: string | null;
  images: string[];
  /** Precio base (€), para enseñar «Desde X €» en la vista previa */
  price: number | null;
  /** Ventas, para elegir sus productos más vendidos (collage del banner de perfil) */
  sales: number;
}

interface ProducerChoice {
  name: string;
  tagline: string;
  description: string;
  images: string[];
  /** Logo real y ciudad: salen en el banner de perfil (en la web, del perfil publicado) */
  logoUrl: string | null;
  city: string | null;
}

function uniqueUrls(urls: Array<string | null | undefined>): string[] {
  return Array.from(new Set(urls.filter((u): u is string => typeof u === 'string' && u.startsWith('https://')))).slice(0, 24);
}

function StepHeader({ current, credits = false }: { current: Step; credits?: boolean }) {
  const idx = STEPS.findIndex((s) => s.id === current);
  const hintOf = (s: (typeof STEPS)[number]) => (credits && s.id === 'pago' ? 'Revisión y créditos' : s.hint);
  return (
    <nav aria-label="Pasos de la reserva">
      {/* Móvil: «Paso 2 de 5 · Qué», lo que se decide y una barra de progreso (el listado completo no cabe en 360 px) */}
      <div className="sm:hidden" data-testid="steps-compact">
        <p className="text-sm text-origen-oscuro">
          <strong className="text-origen-bosque">Paso {idx + 1} de {STEPS.length}</strong> · {STEPS[idx].label}
          <span className="text-text-subtle"> — {hintOf(STEPS[idx])}</span>
        </p>
        <div className="mt-2 flex gap-1" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s.id} className={cn('h-1.5 flex-1 rounded-full', i <= idx ? 'bg-origen-bosque' : 'bg-origen-pastel')} />
          ))}
        </div>
      </div>
      {/* Escritorio: los cinco pasos con su estado y lo que se decide en cada uno */}
      <ol className="hidden items-start gap-2 sm:flex">
        {STEPS.map((s, i) => (
          <li key={s.id} className="flex min-w-0 flex-1 items-start gap-2.5" aria-current={i === idx ? 'step' : undefined}>
            <span
              className={cn(
                'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                i < idx ? 'bg-origen-bosque text-white' : i === idx ? 'bg-origen-pradera/20 text-hoja-tinta ring-2 ring-origen-pradera' : 'bg-origen-pastel text-text-subtle',
              )}
            >
              {i < idx ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className={cn('block text-sm font-semibold', i === idx ? 'text-origen-bosque' : 'text-text-subtle')}>{s.label}</span>
              <span className="block truncate text-xs text-text-subtle">{hintOf(s)}</span>
            </span>
            {i < STEPS.length - 1 && <span className="mt-3.5 hidden h-px flex-1 bg-border lg:block" aria-hidden="true" />}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Qué se pide en el paso actual y por qué: un título, una explicación y qué hace falta tener a mano. */
const CREDITS_STEP_TEXT: Partial<Record<Step, { title?: string; intro?: string }>> = {
  fechas: { intro: 'Contratas días seguidos, sin permanencia. Cada día cuesta unos créditos según el punto, y el total lo ves aquí mismo.' },
  pago: {
    title: 'Revisa tu reserva y confírmala',
    intro: 'Los créditos se descuentan al reservar, sin pasar por tu tarjeta. Una persona del equipo revisa el banner antes de publicarlo; si no se aprueba, te devolvemos los créditos.',
  },
};

function StepIntro({ current, credits = false }: { current: Step; credits?: boolean }) {
  const base = STEPS.find((x) => x.id === current)!;
  const s = credits ? { ...base, ...CREDITS_STEP_TEXT[current] } : base;
  return (
    <div className="rounded-2xl border border-border-subtle border-l-4 border-l-origen-hoja bg-surface-alt px-4 py-4 shadow-subtle sm:px-5" data-testid="step-intro">
      <h2 className="text-base font-bold text-origen-bosque sm:text-lg">{s.title}</h2>
      <p className="mt-1 text-sm text-origen-oscuro">{s.intro}</p>
      <p className="mt-2 flex items-start gap-1.5 text-xs text-text-subtle">
        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-hoja-tinta" aria-hidden="true" />
        {s.needs}
      </p>
    </div>
  );
}

/** Ayuda de un campo de texto y su contador (el del Input de la librería no cuenta valores precargados). */
function FieldHint({ hint, value, max }: { hint?: string; value: string; max: number }) {
  const n = value.trim().length;
  return (
    <p className="mt-1.5 flex items-start justify-between gap-3 text-xs text-text-subtle">
      <span>{hint}</span>
      <span className={cn('shrink-0 tabular-nums', n >= max && 'font-semibold text-feedback-warning-text')} aria-label={`${n} de ${max} caracteres`}>{n}/{max}</span>
    </p>
  );
}

function ChoiceCard({ selected, onClick, children, testId }: { selected: boolean; onClick: () => void; children: React.ReactNode; testId?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      data-testid={testId}
      className={cn(
        'relative w-full rounded-2xl border-2 p-4 text-left transition-colors sm:p-5',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera',
        selected ? 'border-origen-bosque bg-origen-pastel/40 shadow-subtle' : 'border-border-subtle bg-surface-alt hover:border-origen-pradera/60',
      )}
    >
      {selected && (
        <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-origen-bosque text-white" aria-hidden="true">
          <Check className="h-3 w-3" />
        </span>
      )}
      {children}
    </button>
  );
}

export default function ReservarPuntoPage() {
  const [step, setStep] = useState<Step>('punto');
  const [placements, setPlacements] = useState<AdPlacement[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [placement, setPlacement] = useState<AdPlacement | null>(null);
  const [objective, setObjective] = useState<AdObjective | null>(null);
  const visiblePlacements = useMemo(() => (placements && objective ? placementsForObjective(placements, objective) : []), [placements, objective]);
  /** Las reservas se pagan con créditos (en vez de tarjeta): textos y precios en créditos. */
  const creditsMode = placement ? !!placement.payWithCredits : !!placements?.some((p) => p.payWithCredits);

  // Destino
  const [targetType, setTargetType] = useState<AdTargetType | null>(null);
  const [products, setProducts] = useState<ProductChoice[] | null>(null);
  const [product, setProduct] = useState<ProductChoice | null>(null);
  const [producer, setProducer] = useState<ProducerChoice | null>(null);
  const [useShowcase, setUseShowcase] = useState(true);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [categorySlug, setCategorySlug] = useState('');
  const [territories, setTerritories] = useState<MyTerritory[] | null>(null);
  const [territorySlug, setTerritorySlug] = useState('');

  // Fechas
  // El tramo se elige en el calendario: empieza vacío (no se asume ninguna semana).
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [packDays, setPackDays] = useState<PackDays>(3);
  const [availability, setAvailability] = useState<PlacementAvailability | null>(null);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [calendarNotice, setCalendarNotice] = useState<string | null>(null);
  const [quote, setQuote] = useState<ReservationQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);

  // Banner
  const [headline, setHeadline] = useState('');
  const [tagline, setTagline] = useState('');
  const [ctaText, setCtaText] = useState('Descubrir');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [textBlock, setTextBlock] = useState<string[] | null>(null);
  const [spellFix, setSpellFix] = useState<AdTextReview | null>(null);
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  // En un móvil la vista previa parte de «Móvil»: es lo que más se parece a lo que ve el productor.
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(max-width: 639px)')?.matches) setDevice('mobile');
  }, []);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [paid, setPaid] = useState<ReservationSummary | null>(null);

  useEffect(() => {
    void fetchAdPlacements().then((r) => {
      if (r.error || !r.data) setLoadError(r.error ?? 'No se han podido cargar los puntos.');
      else setPlacements(r.data.filter(isReservable).sort((a, b) => a.sortOrder - b.sortOrder));
    });
  }, []);

  const loadTargets = useCallback(async () => {
    if (products !== null) return;
    const [list, profile, cats, zones] = await Promise.all([
      fetchProducts({ status: 'active', limit: 100 }),
      getProducerProfile().catch(() => null),
      fetchCategories().catch(() => [] as CategoryOption[]),
      fetchMyTerritories(),
    ]);
    setCategories(cats);
    setTerritories(zones.data ?? []);
    setProducts(
      (list.data?.items ?? []).map((p) => ({
        slug: p.slug,
        name: p.name,
        categoryId: p.categoryId,
        description: p.fullDescription ?? '',
        image: p.mainImage?.url ?? null,
        images: uniqueUrls([p.mainImage?.url, ...(p.gallery ?? []).map((g) => g.url)]),
        price: typeof p.basePrice === 'number' && p.basePrice > 0 ? p.basePrice : null,
        sales: typeof p.sales === 'number' ? p.sales : 0,
      })),
    );
    const story = profile?.data?.story;
    const visual = profile?.data?.visual;
    setProducer({
      name: story?.businessName ?? profile?.data?.fiscal?.businessName ?? 'Mi negocio',
      tagline: story?.tagline ?? '',
      description: story?.description ?? '',
      logoUrl: visual?.logoUrl ?? null,
      city: profile?.data?.location?.city?.trim() || null,
      // El logo no es una foto del banner: va aparte, tal cual, junto al nombre.
      images: uniqueUrls([
        visual?.bannerUrl,
        ...[...(visual?.galleryImages ?? []), ...(visual?.locationImages ?? []), ...(visual?.teamPhotos ?? [])].map((i) => i.url),
      ]),
    });
  }, [products]);

  const needsCategory = placement?.scope === 'CATEGORY';
  const needsTerritory = placement?.scope === 'TERRITORY';
  // La publicidad de categoría se contrata sobre la categoría principal y se ve en todas sus subcategorías: si el producto es de una
  // subcategoría, el contexto es su categoría principal.
  const productCategory = useMemo(() => {
    if (!product) return undefined;
    const own = categories.find((c) => c.id === product.categoryId);
    return own?.parentId ? (categories.find((c) => c.id === own.parentId) ?? own) : own;
  }, [product, categories]);
  const productCategorySlug = productCategory?.slug ?? '';
  const mainCategories = useMemo(() => categories.filter((c) => !c.parentId), [categories]);
  const contextCategory = needsCategory ? (targetType === 'PRODUCT' ? productCategorySlug : categorySlug) : '';

  const destinoReady =
    targetType !== null &&
    (targetType === 'PRODUCT' ? product !== null : producer !== null) &&
    (!needsCategory || contextCategory !== '') &&
    (!needsTerritory || territorySlug !== '');

  const subject = targetType === 'PRODUCT' ? product?.name : producer?.name;
  // Cambiar de punto o de contexto cambia los días libres: el tramo elegido deja de ser fiable.
  useEffect(() => {
    setStart('');
    setEnd('');
    setQuote(null);
    setCalendarNotice(null);
  }, [placement?.key, contextCategory, territorySlug]);

  const rangeChosen = start !== '' && end !== '';
  const dateError = rangeChosen ? windowError(start, end) : null;

  // Calendario del punto: ocupación de los próximos ~6 meses para el contexto elegido (categoría o zona).
  useEffect(() => {
    if (step !== 'fechas' || !placement) return;
    let cancelled = false;
    setAvailability(null);
    setAvailabilityError(null);
    const from = firstBookableDay();
    const to = new Date(`${from}T00:00:00Z`);
    to.setUTCDate(to.getUTCDate() + 179);
    void fetchAdAvailability({
      placement: placement.key,
      start: from,
      end: to.toISOString().slice(0, 10),
      ...(contextCategory ? { categorySlug: contextCategory } : {}),
      ...(needsTerritory && territorySlug ? { territorySlug } : {}),
    }).then((r) => {
      if (cancelled) return;
      if (r.error || !r.data) setAvailabilityError(r.error ?? 'No se ha podido cargar el calendario.');
      else setAvailability(r.data);
    });
    return () => {
      cancelled = true;
    };
  }, [step, placement, contextCategory, needsTerritory, territorySlug]);

  const runQuote = useCallback(async () => {
    if (!placement || !rangeChosen || dateError) return;
    setQuoting(true);
    setQuoteError(null);
    const r = await quoteReservation({ placement: placement.key, start, end, ...(contextCategory ? { categorySlug: contextCategory } : {}), ...(needsTerritory && territorySlug ? { territorySlug } : {}) });
    setQuoting(false);
    if (r.error || !r.data) {
      setQuote(null);
      setQuoteError(r.error ?? 'No se ha podido calcular la reserva.');
    } else setQuote(r.data);
  }, [placement, start, end, rangeChosen, contextCategory, needsTerritory, territorySlug, dateError]);

  useEffect(() => {
    if (step !== 'fechas') return;
    void runQuote();
  }, [step, runQuote]);

  // Cambiar de pack recoloca el mismo día de inicio; si ya no cabe, se vacía la selección.
  const choosePack = (d: PackDays) => {
    setPackDays(d);
    setQuote(null);
    if (!start) return;
    const lastDay = availability?.days.length ? availability.days[availability.days.length - 1].date : addDays(start, d);
    const map = toDayMap(availability?.days ?? []);
    const r = packSelection({ start, end }, start, d, map, availability?.firstBookableDay ?? start, lastDay);
    setCalendarNotice(r.notice ?? null);
    if (r.notice) { setStart(''); setEnd(''); } else { setStart(r.start); setEnd(r.end); }
  };

  // Collage de sus 3 productos más vendidos (con foto): solo al promocionar el perfil y si tiene al menos 2.
  const topProducts = useMemo(
    () => [...(products ?? [])].filter((p) => !!p.image).sort((a, b) => b.sales - a.sales).slice(0, SHOWCASE_PRODUCTS),
    [products],
  );
  const showcaseAvailable = targetType === 'PRODUCER' && topProducts.length >= 2;
  const showcase = showcaseAvailable && useShowcase;
  // La foto única es el respaldo del collage: sin elegir otra, se usa la del producto más vendido.
  useEffect(() => {
    if (showcase && !imageUrl && topProducts[0]?.image) setImageUrl(topProducts[0].image);
  }, [showcase, imageUrl, topProducts]);

  // Banner de un perfil: el botón por defecto es «Conocer al productor» (si el productor no lo ha cambiado).
  useEffect(() => {
    if (targetType === 'PRODUCER') setCtaText((c) => (c === 'Descubrir' ? 'Conocer al productor' : c));
    else setCtaText((c) => (c === 'Conocer al productor' ? 'Descubrir' : c));
  }, [targetType]);

  const issues = bannerIssues({ headline, tagline, ctaText, imageUrl });

  // La foto del banner nunca se sube: en un producto es SIEMPRE la suya (la principal del catálogo); en un perfil, el collage de
  // sus más vendidos o una foto de su perfil (portada, galería, local o equipo).
  const productPhoto = targetType === 'PRODUCT' ? (product?.image ?? null) : null;
  useEffect(() => {
    setImageUrl(targetType === 'PRODUCT' ? productPhoto : null);
  }, [targetType, productPhoto]);
  const profilePhotos = targetType === 'PRODUCER' ? (producer?.images ?? []) : [];
  const clearReview = () => {
    setTextBlock(null);
    setSpellFix(null);
  };

  // Punto de partida de los textos, para que nadie se enfrente a un campo vacío: el nombre del producto (o del negocio) y,
  // en un perfil, su lema. Solo si todavía no ha escrito nada.
  const prefillTexts = () => {
    const base = targetType === 'PRODUCT' ? product?.name : producer?.name;
    if (headline.trim() === '' && base) setHeadline(base.slice(0, HEADLINE_MAX));
    if (tagline.trim() === '' && targetType === 'PRODUCER' && producer?.tagline) setTagline(producer.tagline.slice(0, TAGLINE_MAX));
  };

  const pickPhoto = (url: string) => setImageUrl(url); // la foto elegida se usa entera, sin retocar

  // Antes de pagar se revisan los textos: lo no permitido se bloquea y la ortografía se corrige (con tu visto bueno).
  const continueToPay = async () => {
    setBannerError(null);
    clearReview();
    setReviewing(true);
    try {
      const r = await reviewAdBannerText({ headline: headline.trim(), tagline: tagline.trim(), ctaText: ctaText.trim() });
      if (r.blocked) {
        setTextBlock(r.issues.map((i) => i.message));
        return;
      }
      if (r.changedFields.length > 0) {
        setSpellFix(r);
        return;
      }
      setStep('pago');
    } catch {
      // Sin la revisión se sigue: el servidor vuelve a bloquear lo no permitido al reservar.
      setStep('pago');
    } finally {
      setReviewing(false);
    }
  };

  const applySpellFix = () => {
    if (!spellFix) return;
    setHeadline(spellFix.corrected.headline.slice(0, 80));
    setTagline(spellFix.corrected.tagline);
    setCtaText(spellFix.corrected.ctaText);
    clearReview();
    setStep('pago');
  };

  const reservationInput: CreateReservationInput | null =
    placement && targetType
      ? {
          placement: placement.key,
          start,
          end,
          targetType,
          ...(targetType === 'PRODUCT' && product ? { productSlug: product.slug } : {}),
          ...(contextCategory ? { categorySlug: contextCategory } : {}),
          ...(needsTerritory && territorySlug ? { territorySlug } : {}),
          headline: headline.trim(),
          ...(tagline.trim() ? { tagline: tagline.trim() } : {}),
          ctaText: ctaText.trim(),
          ...(imageUrl ? { imageUrl } : {}),
          layout: showcase ? 'SHOWCASE' : 'SPLIT',
        }
      : null;

  const shell = `container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8 space-y-4 sm:space-y-6`;

  if (loadError) return <PageError title="No se han podido cargar los puntos" message={loadError} onRetry={() => window.location.reload()} />;

  if (paid) {
    return (
      <div className={shell}>
        <Card variant="section" padding="md" className="mx-auto max-w-xl text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-origen-pradera/10 text-hoja-tinta">
            <Check className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-3 text-xl font-semibold text-origen-bosque">{creditsMode ? '¡Reserva confirmada!' : '¡Reserva pagada!'}</h1>
          <p className="mt-1 text-sm text-text-subtle">
            Tu banner queda en revisión. Si lo aprobamos, se publicará el {formatDay(start)} y se verá hasta el {formatDay(end)}. Si no lo aprobamos, {creditsMode ? 'te devolvemos los créditos' : 'te devolvemos todo el importe'}.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href="/dashboard/account/advertising"><Button variant="primary" className="w-full sm:w-auto">Ver mis campañas</Button></Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className={shell}>
        <header>
          <Link href="/dashboard/account/advertising" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-hoja-tinta hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Campañas y rendimiento
          </Link>
          <h1 className="text-xl font-semibold text-origen-bosque sm:text-2xl">Reservar publicidad</h1>
          <p className="mt-0.5 text-sm text-text-subtle">Elige dónde se verá tu banner en la web y la app, {creditsMode ? 'escribe sus textos y resérvalo con tus créditos en 5 pasos.' : 'escribe sus textos y paga con tarjeta en 5 pasos.'}</p>
        </header>
        <div className="rounded-2xl border border-border bg-surface-alt p-4 shadow-subtle">
          <StepHeader current={step} credits={creditsMode} />
          {placement && step !== 'punto' && step !== 'pago' && (
            <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-border-subtle pt-3 text-sm" data-testid="reservation-recap">
              <div className="flex gap-1.5"><dt className="text-text-subtle">Punto:</dt><dd className="font-medium text-origen-bosque">{placement.label}</dd></div>
              {subject && <div className="flex gap-1.5"><dt className="text-text-subtle">Promocionas:</dt><dd className="font-medium text-origen-bosque">{subject}</dd></div>}
              {rangeChosen && <div className="flex gap-1.5"><dt className="text-text-subtle">Días:</dt><dd className="font-medium text-origen-bosque">{start === end ? formatDay(start) : `${formatDay(start)} – ${formatDay(end)}`}</dd></div>}
              {quote?.available && <div className="flex gap-1.5"><dt className="text-text-subtle">Total:</dt><dd className="font-semibold text-origen-bosque">{quote.payWithCredits ? formatCredits(quote.totalCredits ?? 0) : `${formatEur(quote.totalCents)} (IVA incl.)`}</dd></div>}
            </dl>
          )}
        </div>

        <StepIntro current={step} credits={creditsMode} />

        {/* 1 · Dónde */}
        {step === 'punto' && (
          <section className="space-y-3" aria-label="Elige un punto">
            <ul className="grid gap-2 sm:grid-cols-3" data-testid="reservation-guarantees">
              {[
                { icon: Eye, text: 'Tu producto o perfil, delante de quien compra en Origen' },
                { icon: Check, text: creditsMode ? 'Sin permanencia: gastas créditos solo por los días que eliges' : 'Sin permanencia: pagas solo los días que eliges' },
                { icon: ShieldCheck, text: creditsMode ? 'Si no aprobamos el banner, te devolvemos los créditos' : 'Si no aprobamos el banner, te devolvemos todo' },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2.5                 rounded-2xl border border-border-subtle bg-surface-alt px-3.5 py-3 text-xs font-medium text-origen-oscuro shadow-subtle sm:text-sm">
                                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-origen-pastel">
                                    <Icon className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                                  </span>
                                  {text}
                </li>
              ))}
            </ul>
            {placements === null ? (
              <div className="grid gap-3 sm:grid-cols-2" aria-busy="true">
                {[0, 1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl border border-border-subtle bg-surface-alt" />)}
              </div>
            ) : placements.length === 0 ? (
              <Card><EmptyState size="sm" icon={<Megaphone className="h-6 w-6" />} title="Sin puntos disponibles" description="Ahora mismo no hay puntos de publicidad abiertos a reserva. Vuelve a mirar más adelante." /></Card>
            ) : (
              <>
                <div role="group" aria-label="Objetivo de la campaña" className="grid gap-3 sm:grid-cols-2">
                  {(Object.keys(OBJECTIVE_INFO) as AdObjective[]).map((o) => (
                    <ChoiceCard
                      key={o}
                      selected={objective === o}
                      testId={`objective-${o.toLowerCase()}`}
                      onClick={() => { setObjective(o); setPlacement(null); setTargetType(null); setProduct(null); setQuote(null); }}
                    >
                      <p className="font-semibold text-origen-bosque">{OBJECTIVE_INFO[o].label}</p>
                      <p className="mt-1 text-sm text-text-subtle">{OBJECTIVE_INFO[o].description}</p>
                    </ChoiceCard>
                  ))}
                </div>
                {objective === null ? (
                  <p className="text-sm text-text-subtle" data-testid="objective-hint">Elige primero qué quieres conseguir y te enseñaremos los puntos compatibles.</p>
                ) : visiblePlacements.length === 0 ? (
                  <Card><EmptyState size="sm" icon={<Megaphone className="h-6 w-6" />} title="Sin puntos para este objetivo" description="Ahora mismo no hay puntos abiertos a reserva para este objetivo. Prueba con el otro o vuelve más adelante." /></Card>
                ) : (
                  <div className="space-y-3">
                    <Alert variant="info" data-testid="billing-terms"><AlertDescription><strong>Cómo se cobra:</strong> {CPD_TERMS}</AlertDescription></Alert>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {visiblePlacements.map((p) => (
                        <ChoiceCard key={p.key} selected={placement?.key === p.key} onClick={() => { setPlacement(p); setTargetType(OBJECTIVE_INFO[objective].target); setProduct(null); setQuote(null); }} testId={`placement-${p.key}`}>
                          <div className="flex items-start justify-between gap-2 pr-6">
                            <p className="font-semibold text-origen-bosque">{p.label}</p>
                            <Badge variant="neutral" size="sm">{SURFACE_LABELS[p.surface]}</Badge>
                          </div>
                          <p className="mt-1 text-sm text-text-subtle">{p.description}</p>
                          <p className="mt-2 text-xs text-text-subtle">{FORMAT_INFO[p.format].label} · {FORMAT_INFO[p.format].size} · Pago por días</p>
                          <PlacementExample placementKey={p.key} format={p.format} className="mt-3" />
                          <p className="mt-3 text-sm"><span className="text-text-subtle">Desde </span><strong className="text-origen-bosque">{p.payWithCredits && p.dailyPriceCredits ? formatCredits(p.dailyPriceCredits) : formatEur(Math.round(p.dailyRate * 100))}</strong> <span className="text-text-subtle">/ día{p.payWithCredits ? '' : ' (IVA incl.)'} · los días se eligen en el paso 3</span></p>
                        </ChoiceCard>
                      ))}
                    </div>
                  </div>
                )}
                {objective === 'PRODUCT' && (
                  <p className="text-xs text-text-subtle" data-testid="cpc-notice">Los productos también podrán promocionarse en catálogo, búsqueda y categorías con pago por clic. Aún no está disponible para contratar.</p>
                )}
              </>
            )}
            <div className="flex justify-end">
              <Button variant="primary" className="w-full sm:w-auto" disabled={!placement} onClick={() => { void loadTargets(); setStep('destino'); }}>Continuar</Button>
            </div>
          </section>
        )}

        {/* 2 · Qué */}
        {step === 'destino' && placement && (
          <section className="space-y-4" aria-label="Qué promocionas">
            {/* El objetivo del paso 1 ya decide qué se promociona: aquí solo se concreta (producto o perfil). */}
            {targetType === 'PRODUCT' && (
              <div className="space-y-2">
                <Label className="text-xs font-medium text-text-subtle">Producto</Label>
                {products === null ? (
                  <div className="h-10 animate-pulse rounded-lg bg-origen-pastel/40" aria-busy="true" />
                ) : products.length === 0 ? (
                  <Alert variant="warning"><AlertDescription>No tienes productos publicados todavía. Solo se pueden promocionar productos activos.</AlertDescription></Alert>
                ) : (
                  <Select value={product?.slug ?? ''} onValueChange={(v) => setProduct(products.find((p) => p.slug === v) ?? null)}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="Elige un producto…" /></SelectTrigger>
                    <SelectContent>{products.map((p) => <SelectItem key={p.slug} value={p.slug}>{p.name}</SelectItem>)}</SelectContent>
                  </Select>
                )}
              </div>
            )}
            {targetType === 'PRODUCER' && producer && (
              <p className="rounded-xl border border-border-subtle bg-surface-alt p-3 text-sm text-origen-oscuro">Promocionarás el perfil de <strong>{producer.name}</strong>.</p>
            )}
            {needsCategory && targetType === 'PRODUCER' && (
              <div className="space-y-2">
                <Label className="text-xs font-medium text-text-subtle">Categoría donde se verá el banner</Label>
                <p className="text-xs text-text-subtle">Se contrata sobre la categoría y se ve también en todas sus subcategorías.</p>
                <Select value={categorySlug} onValueChange={setCategorySlug}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="Elige una categoría…" /></SelectTrigger>
                  <SelectContent>{mainCategories.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            {needsTerritory && (
              <div className="space-y-2">
                <Label className="text-xs font-medium text-text-subtle">Zona donde se verá el banner</Label>
                {territories === null ? (
                  <div className="h-10 animate-pulse rounded-lg bg-origen-pastel/40" aria-busy="true" />
                ) : territories.length === 0 ? (
                  <Alert variant="warning"><AlertDescription>No produces en ninguna de las zonas promocionadas ahora mismo, así que este punto no está disponible para ti. Solo puedes anunciarte en zonas donde produces.</AlertDescription></Alert>
                ) : (
                  <Select value={territorySlug} onValueChange={setTerritorySlug}>
                    <SelectTrigger className="w-full" data-testid="territory-select"><SelectValue placeholder="Elige una zona…" /></SelectTrigger>
                    <SelectContent>{territories.map((z) => <SelectItem key={z.slug} value={z.slug}>{z.name}</SelectItem>)}</SelectContent>
                  </Select>
                )}
              </div>
            )}
            {needsCategory && targetType === 'PRODUCT' && product && productCategory && (
              <p className="rounded-xl border border-border-subtle bg-surface-alt p-3 text-sm text-origen-oscuro" data-testid="ad-category-scope">
                El banner se verá en la categoría <strong>{productCategory.name}</strong> y en todas sus subcategorías.
              </p>
            )}
            {needsCategory && targetType === 'PRODUCT' && product && !productCategorySlug && (
              <Alert variant="warning"><AlertDescription>No hemos podido identificar la categoría de este producto. Elige otro producto o revisa su categoría.</AlertDescription></Alert>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <Button variant="ghost" className="w-full sm:w-auto" onClick={() => setStep('punto')}>Atrás</Button>
              <Button variant="primary" className="w-full sm:w-auto" disabled={!destinoReady} onClick={() => setStep('fechas')}>Continuar</Button>
            </div>
          </section>
        )}

        {/* 3 · Cuándo */}
        {step === 'fechas' && placement && (
          <section className="space-y-4" aria-label="Fechas">
            <div role="radiogroup" aria-label="Duración" className="grid grid-cols-3 gap-2" data-testid="packs">
              {PACK_DAYS.map((d) => {
                const total = packTotalCents(placement.dailyRate, d);
                const off = creditsMode ? 0 : PACK_DISCOUNT_PERCENT[d];
                const perDay = placement.dailyPriceCredits ?? 0;
                return (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={packDays === d}
                    data-testid={`pack-${d}`}
                    onClick={() => choosePack(d)}
                    className={cn(
                      'rounded-xl border-2 p-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera',
                      packDays === d ? 'border-origen-bosque bg-origen-pradera/5' : 'border-border-subtle bg-surface-alt hover:border-origen-pradera/60',
                    )}
                  >
                    <span className="block text-base font-semibold text-origen-bosque">{d} {d === 1 ? 'día' : 'días'}</span>
                    <span className="block text-sm text-origen-oscuro">{creditsMode ? formatCredits(perDay * d) : formatEur(total)}</span>
                    <span className="block text-[11px] text-text-subtle">{creditsMode ? `${formatCredits(perDay)}/día` : `${formatEur(Math.round(total / d))}/día`}</span>
                    {off > 0 && <Badge variant="success" size="sm" className="mt-1">-{off} %</Badge>}
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-text-subtle">
              Elige el primer día: tu publicidad ocupa {packDays} {packDays === 1 ? 'día' : 'días seguidos'} desde ahí. {creditsMode ? '' : 'Cuantos más días, mejor precio por día. '}Se reserva desde mañana; los días en rojo ya están completos en este punto.{creditsMode ? '' : ' Precios con IVA incluido.'}
            </p>
            {availabilityError && <Alert variant="error"><AlertDescription>{availabilityError}</AlertDescription></Alert>}
            {!availability && !availabilityError && <div className="h-72 animate-pulse rounded-2xl bg-origen-pastel/40" aria-busy="true" />}
            {availability && (
              <AvailabilityCalendar
                days={availability.days}
                capacity={availability.capacity}
                firstBookableDay={availability.firstBookableDay}
                start={start}
                end={end}
                packDays={packDays}
                onChange={(s2, e2) => { setStart(s2); setEnd(e2); setQuote(null); }}
                onNotice={setCalendarNotice}
              />
            )}
            {calendarNotice && <Alert variant="warning"><AlertDescription>{calendarNotice}</AlertDescription></Alert>}
            <p className="text-sm text-origen-oscuro" data-testid="range-summary" aria-live="polite">
              {rangeChosen ? (start === end ? <>El <strong>{formatDay(start)}</strong></> : <>Del <strong>{formatDay(start)}</strong> al <strong>{formatDay(end)}</strong></>) : 'Todavía no has elegido el día de inicio.'}
            </p>
            {dateError && <Alert variant="warning"><AlertDescription>{dateError}</AlertDescription></Alert>}
            {quoteError && <Alert variant="error"><AlertDescription>{quoteError}</AlertDescription></Alert>}
            {quote && !dateError && (
              <Card padding="md" data-testid="quote">
                <p className="text-sm text-text-subtle">{quote.days} {quote.days === 1 ? 'día' : 'días'} × {quote.payWithCredits ? formatCredits(quote.dailyPriceCredits ?? 0) : formatEur(Math.round(quote.dailyRate * 100))}{!quote.payWithCredits && quote.discountPercent > 0 && <> · <strong className="text-hoja-tinta">-{quote.discountPercent} % por el pack</strong></>}</p>
                <p className="text-2xl font-semibold text-origen-bosque">{quote.payWithCredits ? formatCredits(quote.totalCredits ?? 0) : <>{formatEur(quote.totalCents)} <span className="text-sm font-normal text-text-subtle">IVA incluido</span></>}</p>
                {!quote.available && (
                  <Alert variant="error" className="mt-3"><AlertDescription>Estos días ya están ocupados en este punto: {quote.fullDays.slice(0, 6).map(formatDay).join(', ')}{quote.fullDays.length > 6 ? '…' : ''}. Prueba con otras fechas.</AlertDescription></Alert>
                )}
              </Card>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <Button variant="ghost" className="w-full sm:w-auto" onClick={() => setStep('destino')}>Atrás</Button>
              <Button variant="primary" className="w-full sm:w-auto" disabled={!rangeChosen || !!dateError || quoting || !quote?.available} loading={quoting} onClick={() => { prefillTexts(); setStep('banner'); }}>Continuar</Button>
            </div>
          </section>
        )}

        {/* 4 · Banner */}
        {step === 'banner' && placement && (
          <section className="grid gap-4 lg:grid-cols-2 lg:gap-6" aria-label="Diseña tu banner">
            <div className="space-y-4">
              {/* Foto: no se sube ni se cambia aquí */}
              <Card variant="section" padding="md" className="space-y-3" data-testid="photo-card">
                <CardIconHeader
                  size="sm"
                  icon={<ImageIcon className="h-5 w-5 text-hoja-tinta" />}
                  title="Foto del banner"
                  description={targetType === 'PRODUCT' ? 'Es la foto de tu producto, tal cual está en el catálogo.' : 'Elige entre tus productos más vendidos o una foto de tu perfil.'}
                />
                {targetType === 'PRODUCT' && (
                  product?.image ? (
                    <div className="flex items-center gap-3 rounded-xl border border-border-subtle bg-surface p-3" data-testid="product-photo">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={product.image} alt={product.name} className="h-20 w-20 shrink-0 rounded-lg border border-border-subtle object-cover sm:h-24 sm:w-24" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-origen-bosque">{product.name}</p>
                        <p className="mt-0.5 text-xs text-text-subtle">
                          Se usa sin retocar y llenando todo su espacio: una foto cuadrada se ve completa; si es apaisada, se recortan un poco los lados.
                          {' '}Para cambiarla, edítala en <Link href="/dashboard/products" className="font-medium text-hoja-tinta underline">tus productos</Link>.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <Alert variant="warning" data-testid="product-no-photo">
                      <AlertDescription>
                        Este producto no tiene foto. Añádela en <Link href="/dashboard/products" className="font-medium underline">tus productos</Link> para poder promocionarlo.
                      </AlertDescription>
                    </Alert>
                  )
                )}
                {targetType === 'PRODUCER' && (
                  <div role="radiogroup" aria-label="Imagen del banner de perfil" className="grid gap-2 sm:grid-cols-2" data-testid="showcase-choice">
                    {[
                      { id: 'collage', on: true, label: `Mis ${SHOWCASE_PRODUCTS} productos más vendidos`, hint: showcaseAvailable ? 'Fotos reales de tu catálogo, sin retocar: se ve qué vendes sin salir del banner.' : 'Necesitas al menos 2 productos activos con foto.', disabled: !showcaseAvailable },
                      { id: 'photo', on: false, label: 'Una foto de mi perfil', hint: 'Portada, galería, local o equipo, tal cual las tienes en tu perfil.', disabled: false },
                    ].map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={o.on ? showcase : !showcase}
                        disabled={o.disabled}
                        data-testid={`showcase-${o.id}`}
                        onClick={() => {
                          setUseShowcase(o.on);
                          // Al pasar a «una foto de mi perfil» la vista previa debe enseñar una foto del perfil, no la del producto que quedó del collage.
                          if (!o.on && (!imageUrl || !profilePhotos.includes(imageUrl))) setImageUrl(profilePhotos[0] ?? null);
                        }}
                        className={cn('min-h-11 rounded-xl border-2 p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:cursor-not-allowed disabled:opacity-60', (o.on ? showcase : !showcase) ? 'border-origen-bosque bg-origen-pradera/5' : 'border-border-subtle bg-surface-alt hover:border-origen-pradera/60')}
                      >
                        <span className="block text-sm font-semibold text-origen-bosque">{o.label}</span>
                        <span className="mt-0.5 block text-xs text-text-subtle">{o.hint}</span>
                      </button>
                    ))}
                  </div>
                )}
                {targetType === 'PRODUCER' && !showcase && profilePhotos.length > 0 && (
                  <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Fotos de tu perfil">
                    {profilePhotos.map((url, i) => (
                      <li key={url}>
                        <button
                          type="button"
                          onClick={() => pickPhoto(url)}
                          aria-pressed={imageUrl === url}
                          aria-label={`Usar la foto ${i + 1}`}
                          data-testid="source-image"
                          className={cn('block aspect-square w-full overflow-hidden rounded-lg border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera', imageUrl === url ? 'border-origen-bosque' : 'border-border-subtle hover:border-origen-pradera/60')}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {targetType === 'PRODUCER' && !showcase && profilePhotos.length === 0 && (
                  <Alert variant="warning"><AlertDescription>Tu perfil no tiene fotos todavía. Añádelas en tu perfil comercial para usarlas aquí.</AlertDescription></Alert>
                )}
                {showcase && (
                  <ul className="grid grid-cols-3 gap-2" aria-label="Productos del collage" data-testid="showcase-products">
                    {topProducts.map((p) => (
                      <li key={p.slug} className="overflow-hidden rounded-lg border border-border-subtle bg-surface-alt">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.image as string} alt={p.name} className="aspect-square w-full object-cover" loading="lazy" />
                        <p className="truncate px-1.5 py-1 text-[11px] text-text-subtle">{p.name}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              {/* Textos: los escribe el productor */}
              <Card variant="section" padding="md" className="space-y-4" data-testid="text-card">
                <CardIconHeader
                  size="sm"
                  icon={<Pencil className="h-5 w-5 text-hoja-tinta" />}
                  title="Textos del banner"
                  description="Escríbelos tú, con tus palabras. Ya te hemos puesto un punto de partida."
                />
                <div>
                  <Input data-testid="banner-headline" label="Titular" value={headline} onChange={(e) => { setHeadline(e.target.value); clearReview(); }} maxLength={HEADLINE_MAX} />
                  <FieldHint hint={targetType === 'PRODUCT' ? 'Lo primero que se lee. Ej.: «Queso curado de oveja»' : 'Ej.: «Quesos de oveja de Albarracín»'} value={headline} max={HEADLINE_MAX} />
                </div>
                <div>
                  <Input data-testid="banner-tagline" label="Subtítulo (opcional)" value={tagline} onChange={(e) => { setTagline(e.target.value); clearReview(); }} maxLength={TAGLINE_MAX} />
                  <FieldHint hint="Una frase con lo que te hace distinto: origen, elaboración o formato." value={tagline} max={TAGLINE_MAX} />
                </div>
                <div className="space-y-2">
                  <div>
                    <Input data-testid="banner-cta" label="Texto del botón" value={ctaText} onChange={(e) => { setCtaText(e.target.value); clearReview(); }} maxLength={CTA_MAX} />
                    <FieldHint value={ctaText} max={CTA_MAX} />
                  </div>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Sugerencias para el botón">
                    {(targetType === 'PRODUCER' ? ['Conocer al productor', 'Ver mis productos', 'Visitar tienda'] : ['Descubrir', 'Comprar ahora', 'Ver producto']).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => { setCtaText(t); clearReview(); }}
                        aria-pressed={ctaText === t}
                        className={cn('min-h-9 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera', ctaText === t ? 'border-origen-bosque bg-origen-pradera/10 text-origen-bosque' : 'border-border-subtle bg-surface-alt text-text-subtle hover:border-origen-pradera/60')}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2.5 rounded-xl bg-origen-pastel/40 p-3 text-xs text-text-subtle" data-testid="text-tips">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
                  <div className="space-y-1">
                    <p><strong className="text-origen-bosque">Para que invite a hacer clic:</strong> un titular corto y concreto, y un solo mensaje.</p>
                    <p>Antes de pagar corregimos la ortografía (tú decides si aplicarla) y no se admiten insultos, enlaces, teléfonos, redes sociales ni afirmaciones de salud.</p>
                  </div>
                </div>
              </Card>
            </div>

            {/* Vista previa: arriba en móvil, fija a la derecha en escritorio */}
            <div className="order-first space-y-3 lg:sticky lg:top-4 lg:order-none lg:self-start">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Así se verá</h2>
                <div className="inline-flex rounded-lg border border-border-subtle bg-surface-alt p-0.5" role="group" aria-label="Dispositivo de la vista previa">
                  {(['desktop', 'mobile'] as const).map((d) => (
                    <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={cn('flex min-h-9 items-center gap-1 rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera', device === d ? 'bg-origen-bosque text-white' : 'text-text-subtle')}>
                      {d === 'desktop' ? <Monitor className="h-3.5 w-3.5" aria-hidden="true" /> : <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />}
                      {d === 'desktop' ? 'Escritorio' : 'Móvil'}
                    </button>
                  ))}
                </div>
              </div>
              {targetType === 'PRODUCER' && producer && (PRODUCER_CARD_PLACEMENTS as readonly string[]).includes(placement.key) ? (
                <SponsoredPreview kind="card" wide={placement.key === 'producers-directory-banner'} device={device} imageUrl={imageUrl} collage={showcase ? topProducts.map((p) => p.image as string) : null} headline={headline} tagline={tagline} ctaText={ctaText} producer={{ name: producer.name, logoUrl: producer.logoUrl, city: producer.city }} />
              ) : targetType === 'PRODUCER' && producer && (EDITORIAL_PLACEMENTS as readonly string[]).includes(placement.key) ? (
                <SponsoredPreview kind="editorial" device={device} imageUrl={imageUrl} collage={showcase ? topProducts.map((p) => p.image as string) : null} headline={headline} tagline={tagline} ctaText={ctaText} producer={{ name: producer.name, logoUrl: producer.logoUrl, city: producer.city }} />
              ) : (
              <AdBannerPreview format={placement.format} device={device} imageUrl={imageUrl} headline={headline} tagline={tagline} ctaText={ctaText} layout="SPLIT" collage={showcase ? topProducts.map((p) => p.image as string) : null} producer={targetType === 'PRODUCER' && producer ? { name: producer.name, logoUrl: producer.logoUrl, city: producer.city } : null} priceFrom={targetType === 'PRODUCT' && product?.price ? formatEur(Math.round(product.price * 100)) : null} />
                           )}
                           <p className="text-xs text-text-subtle">En «{placement.label}» ({SURFACE_LABELS[placement.surface].toLowerCase()}). La etiqueta «Publicidad» se muestra siempre.</p>
            </div>

            {textBlock && (
              <div className="lg:col-span-2" data-testid="text-block">
                <Alert variant="error">
                  <AlertDescription>
                    <strong>No podemos publicar estos textos.</strong> Cámbialos para continuar:
                    <ul className="mt-1 list-disc pl-5">{textBlock.map((m) => <li key={m}>{m}</li>)}</ul>
                  </AlertDescription>
                </Alert>
              </div>
            )}
            {spellFix && (
              <div className="lg:col-span-2" data-testid="spell-fix">
                <Alert variant="warning">
                  <AlertDescription>
                    <strong>Hemos encontrado erratas.</strong> ¿Usamos la versión corregida?
                    <ul className="mt-1 space-y-0.5">
                      {spellFix.changedFields.map((f) => (
                        <li key={f}><span className="line-through opacity-70">{{ headline: headline, tagline: tagline, ctaText: ctaText }[f]}</span> → <strong>{spellFix.corrected[f]}</strong></li>
                      ))}
                    </ul>
                    <span className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <Button size="sm" variant="primary" onClick={applySpellFix} data-testid="apply-spell-fix">Usar las correcciones y continuar</Button>
                      <Button size="sm" variant="outline" onClick={() => { clearReview(); setStep('pago'); }} data-testid="skip-spell-fix">Dejarlo como está</Button>
                    </span>
                  </AlertDescription>
                </Alert>
              </div>
            )}
            {bannerError && <div className="lg:col-span-2"><Alert variant="error"><AlertDescription>{bannerError}</AlertDescription></Alert></div>}
            {issues.length > 0 && (
              <ul className="space-y-1 text-xs text-text-subtle lg:col-span-2" data-testid="banner-issues">
                {issues.map((i) => (
                  <li key={i} className="flex items-start gap-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-feedback-warning-text" aria-hidden="true" />{i}</li>
                ))}
              </ul>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between lg:col-span-2">
              <Button variant="ghost" className="w-full sm:w-auto" onClick={() => setStep('fechas')}>Atrás</Button>
              <Button variant="primary" className="w-full sm:w-auto" disabled={issues.length > 0 || reviewing} loading={reviewing} loadingText="Revisando textos…" onClick={() => void continueToPay()}>Continuar al pago</Button>
            </div>
          </section>
        )}

        {/* 5 · Pago */}
        {step === 'pago' && placement && reservationInput && quote && (
          <section className="mx-auto max-w-xl space-y-4" aria-label="Pago">
            <Card padding="md" className="space-y-3" data-testid="payment-summary">
              <h2 className="text-sm font-semibold text-origen-bosque">Resumen de tu reserva</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-text-subtle">Punto</dt><dd className="text-right text-origen-oscuro">{placement.label}</dd>
                <dt className="text-text-subtle">Dónde se verá</dt><dd className="text-right text-origen-oscuro">{SURFACE_LABELS[placement.surface]}</dd>
                <dt className="text-text-subtle">Promocionas</dt><dd className="text-right text-origen-oscuro">{subject}</dd>
                <dt className="text-text-subtle">Días</dt><dd className="text-right text-origen-oscuro">{formatDay(start)} – {formatDay(end)} ({quote.days})</dd>
                <dt className="text-text-subtle">Precio</dt><dd className="text-right text-origen-oscuro">{quote.days} × {quote.payWithCredits ? formatCredits(quote.dailyPriceCredits ?? 0) : formatEur(Math.round(quote.dailyRate * 100))}{!quote.payWithCredits && quote.discountPercent > 0 ? ` · -${quote.discountPercent} % pack` : ''}</dd>
                <dt className="border-t border-border-subtle pt-2 font-semibold text-origen-bosque">{quote.payWithCredits ? 'Total' : 'Total a pagar'}</dt>
                <dd className="border-t border-border-subtle pt-2 text-right text-lg font-bold text-origen-bosque">{quote.payWithCredits ? formatCredits(quote.totalCredits ?? 0) : <>{formatEur(quote.totalCents)} <span className="text-xs font-normal text-text-subtle">IVA incl.</span></>}</dd>
              </dl>
            </Card>
            <ol className="space-y-2 rounded-2xl bg-origen-pastel/40 p-4 text-sm text-origen-oscuro" data-testid="after-payment">
              <li className="font-semibold text-origen-bosque">{quote.payWithCredits ? 'Qué pasa después de reservar' : 'Qué pasa después de pagar'}</li>
              {[
                'Revisamos tu banner (textos y foto) antes de publicarlo.',
                `Si lo aprobamos, se publica el ${formatDay(start)} y se ve hasta el ${formatDay(end)}.`,
                'Sigues las visitas y los clics en Campañas y rendimiento.',
                quote.payWithCredits ? 'Los créditos se descuentan al reservar. Si no se aprueba o la cancelas antes, te los devolvemos todos.' : 'Tu factura estará en Finanzas → Facturación → Comisiones y servicios. Si no se aprueba, devolvemos todo el importe.',
              ].map((t, i) => (
                <li key={t} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-alt text-[11px] font-bold text-hoja-tinta">{i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
            {quote.payWithCredits ? (
              <CreditsReservationPayment input={reservationInput} totalCredits={quote.totalCredits ?? 0} onPaid={setPaid} onBack={() => setStep('banner')} />
            ) : (
              <ReservationPayment input={reservationInput} totalCents={quote.totalCents} onPaid={setPaid} onBack={() => setStep('banner')} />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
