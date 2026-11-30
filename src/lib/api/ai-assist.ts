/**
 * Cliente del asistente de IA "Origen Assist" (formulario guiado de creación
 * de producto) + créditos de IA.
 * Rutas: GET /ai-assist/quota · POST /ai-assist/assisted-product (gateway →
 * products-service). La API key de Anthropic vive solo en el backend.
 */

import { gatewayClient, GatewayError } from './client';
import { notifyAiCreditsChanged } from '@/lib/ai-assist/credits-events';
import type { AiAssistQuota } from '@/lib/ai-assist/label-proposal';
import type {
  AiCreditPurchaseStatusResult,
  AiCreditsCheckoutResult,
  AiCreditsSavedCheckoutResult,
  AiSavedCardsInfo,
  AiCreditsPricingInfo,
} from '@/lib/ai-assist/ai-credits';
import type {
  AssistedProductResponse,
  AssistedProductStatus,
  CreateAssistedProductInput,
} from '@/lib/ai-assist/assisted-product';
import type {
  ProfileDraftInput,
  RefineInstruction,
  ProfilePhotoCollection,
  ProfileReviewFieldKey,
  ProfileReviewFields,
  ProfileReviewResult,
} from '@/lib/ai-assist/profile-review';

/** Formulario guiado "Origen Assist": lectura de hasta 3 etiquetas + redacción + FLUX opcional; el proxy de Next corta a los 130 s. */
const ASSISTED_PRODUCT_TIMEOUT_MS = 125_000;
/** La revisión de perfil puede incluir hasta 3 fotos procesadas con FLUX -- mismo presupuesto que el formulario guiado. */
const PROFILE_REVIEW_TIMEOUT_MS = 125_000;

export type AiAssistErrorCode =
  | 'AI_DISABLED'
  | 'AI_NOT_CONFIGURED'
  | 'AI_MONTHLY_CAP_REACHED'
  | 'AI_MODEL_NOT_PRICED'
  | 'AI_PRODUCER_QUOTA_EXCEEDED'
  | 'AI_PRODUCER_BUDGET_REACHED'
  | 'AI_CALL_FAILED'
  | 'AI_LABEL_UNREADABLE'
  | 'AI_TEXT_UNUSABLE'
  | 'AI_DRAFT_UNUSABLE'
  | 'AI_DRAFT_NO_CATEGORIES'
  | 'AI_REQUEST_IN_PROGRESS';

/** Error de la API con el código estable del backend (mensaje ya en español). */
export class AiAssistError extends Error {
  constructor(
    message: string,
    public readonly code: AiAssistErrorCode | null,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'AiAssistError';
  }
}

/** El gateway responde `{ statusCode, message, code? }`; `code` es el código estable del backend. */
function toAiAssistError(error: unknown): AiAssistError {
  if (error instanceof GatewayError) {
    const data = error.data as { code?: AiAssistErrorCode } | undefined;
    return new AiAssistError(error.message, data?.code ?? null, error.status);
  }
  return new AiAssistError(
    error instanceof Error ? error.message : 'No se ha podido usar el asistente de IA.',
    null,
    0,
  );
}

export async function getAiAssistQuota(): Promise<AiAssistQuota> {
  try {
    return await gatewayClient.get<AiAssistQuota>('/ai-assist/quota');
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/**
 * Formulario guiado "Origen Assist" (2026-11-05): un único envío con todas
 * las respuestas y fotos; el backend lee las etiquetas, redacta los textos y
 * crea el producto en borrador.
 */
export async function createAssistedProduct(
  input: CreateAssistedProductInput,
): Promise<AssistedProductResponse> {
  try {
    const result = await gatewayClient.post<AssistedProductResponse>(
      '/ai-assist/assisted-product',
      input,
      { timeoutMs: ASSISTED_PRODUCT_TIMEOUT_MS },
    );
    notifyAiCreditsChanged();
    return result;
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Estado de un intento de creación por su identificador (el producto puede existir aunque la respuesta se perdiera). */
export async function getAssistedProductStatus(clientRequestId: string): Promise<AssistedProductStatus> {
  try {
    return await gatewayClient.get<AssistedProductStatus>('/ai-assist/assisted-product/status', {
      params: { clientRequestId },
      fetchOptions: { cache: 'no-store' },
    });
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Foto principal generada por la IA a partir de la rechazada (ya subida a S3). */
export interface RegeneratedProductPhoto {
  key: string;
  url: string;
}

/**
 * Genera con la IA una foto principal válida (fondo blanco, cuadrada) a partir de la
 * que la validación rechazó. Gasta 1 crédito solo si se entrega. No modifica el
 * producto: el productor la coloca en su ficha y vuelve a publicar.
 */
export async function regenerateProductPhoto(
  productId: string,
): Promise<RegeneratedProductPhoto> {
  try {
    const result = await gatewayClient.post<RegeneratedProductPhoto>(
      `/ai-assist/products/${encodeURIComponent(productId)}/regenerate-photo`,
      {},
      { timeoutMs: ASSISTED_PRODUCT_TIMEOUT_MS },
    );
    notifyAiCreditsChanged();
    return result;
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Una foto a revisar: la URL ya resuelta (CDN) de la primera foto activa de una galería. */
export interface ProfileReviewPhotoInput {
  collection: ProfilePhotoCollection;
  key: string;
  url: string;
}

/**
 * "Mejorar con IA" del perfil comercial ("Mi negocio", petición del humano,
 * 2026-11-08, ampliado a fotos 2026-11-09): revisa los textos actuales campo
 * a campo y, si se envían, hasta 3 fotos (una por galería) -- nunca
 * sobrescribe/sube nada, el productor acepta o descarta cada sugerencia.
 * Cobra 1 crédito en total de la misma bolsa que la creación de producto
 * asistida, cubra texto, fotos o ambos.
 */
export async function reviewProfile(
  fields: ProfileReviewFields,
  photos?: ProfileReviewPhotoInput[],
): Promise<ProfileReviewResult> {
  try {
    const result = await gatewayClient.post<ProfileReviewResult>(
      '/ai-assist/profile-review',
      { ...fields, ...(photos && photos.length > 0 ? { photos } : {}) },
      { timeoutMs: PROFILE_REVIEW_TIMEOUT_MS },
    );
    notifyAiCreditsChanged();
    return result;
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Lado mayor máximo al enviar la foto a adaptar (el servidor la reescala a 2000 px cuadrados). */
const ADAPT_PHOTO_MAX_SIDE_PX = 1600;

/** Reduce la foto a ≤1600 px y la codifica en JPEG base64 (sin prefijo data:). */
async function fileToDownscaledJpegBase64(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, ADAPT_PHOTO_MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se ha podido preparar la imagen.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

/**
 * "Adaptar con IA" una foto que no cumple el formato al subirla (ratio o
 * resolución): el servidor la deja cuadrada, a 2000 px y con fondo blanco, y
 * solo cobra 1 crédito si el resultado es válido y es el mismo producto.
 * Devuelve la foto nueva lista para entrar por el flujo normal de subida.
 */
export async function adaptPhotoWithAi(file: File): Promise<File> {
  try {
    const imageBase64 = await fileToDownscaledJpegBase64(file);
    const res = await gatewayClient.post<{ imageBase64: string; mediaType: 'image/jpeg' }>(
      '/ai-assist/photo/adapt',
      { imageBase64, mediaType: 'image/jpeg' },
      { timeoutMs: ASSISTED_PRODUCT_TIMEOUT_MS },
    );
    notifyAiCreditsChanged();
    const bytes = Uint8Array.from(atob(res.imageBase64), (c) => c.charCodeAt(0));
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'foto';
    return new File([bytes], `${baseName}-ia.jpg`, { type: 'image/jpeg' });
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Formato del punto de publicidad: determina la proporción del banner que prepara la IA. */
export type AdBannerFormat = 'WIDE' | 'SLIM' | 'CARD';

export interface AdBannerCopyProposal {
  headline: string;
  tagline: string;
  ctaText: string;
}

export interface AdBannerGenerateInput {
  /** Imagen de partida (solo con el layout FULL, que genera imagen con FLUX). */
  source?: { url: string } | { file: File };
  /** SPLIT: foto entera + fondo temático; solo se proponen textos. */
  layout?: 'FULL' | 'SPLIT';
  format: AdBannerFormat;
  targetType: 'PRODUCT' | 'PRODUCER';
  name: string;
  description?: string;
  placementLabel?: string;
  brief?: string;
  mood?: string;
  /** Token del intento anterior: el segundo intento con el mismo crédito no se cobra. */
  attemptToken?: string;
}

export interface AdBannerGenerated {
  /** Banner del formato del punto (solo con FULL; con SPLIT es null). */
  image: File | null;
  proposals: AdBannerCopyProposal[];
  /** true si este intento ha descontado el crédito. */
  charged: boolean;
  /** Intentos que quedan gratis con este crédito. */
  attemptsLeft: number;
  attemptToken: string;
}

/**
 * «Proponer textos con IA»: 1 crédito = 2 intentos (el segundo no se cobra). Con SPLIT solo se redactan los textos; con FULL, FLUX además
 * adapta la foto. Solo se cobra si se entrega todo.
 */
export async function generateAdBanner(input: AdBannerGenerateInput): Promise<AdBannerGenerated> {
  try {
    const sourcePart = !input.source
      ? {}
      : 'url' in input.source
        ? { sourceImageUrl: input.source.url }
        : { imageBase64: await fileToDownscaledJpegBase64(input.source.file), mediaType: 'image/jpeg' as const };
    const res = await gatewayClient.post<{
      imageBase64: string | null;
      mediaType: 'image/jpeg';
      proposals: AdBannerCopyProposal[];
      charged: boolean;
      attemptsLeft: number;
      attemptToken: string;
    }>(
      '/ai-assist/ad-banner/generate',
      {
        ...sourcePart,
        layout: input.layout ?? 'FULL',
        format: input.format,
        targetType: input.targetType,
        name: input.name,
        ...(input.description ? { description: input.description } : {}),
        ...(input.placementLabel ? { placementLabel: input.placementLabel } : {}),
        ...(input.brief ? { brief: input.brief } : {}),
        ...(input.mood ? { mood: input.mood } : {}),
        ...(input.attemptToken ? { attemptToken: input.attemptToken } : {}),
      },
      { timeoutMs: ASSISTED_PRODUCT_TIMEOUT_MS },
    );
    notifyAiCreditsChanged();
    let image: File | null = null;
    if (res.imageBase64) {
      const bytes = Uint8Array.from(atob(res.imageBase64), (c) => c.charCodeAt(0));
      image = new File([bytes], `banner-${input.format.toLowerCase()}-ia.jpg`, { type: 'image/jpeg' });
    }
    return { image, proposals: res.proposals ?? [], charged: res.charged, attemptsLeft: res.attemptsLeft ?? 0, attemptToken: res.attemptToken };
  } catch (error) {
    throw toAiAssistError(error);
  }
}

export type AdTextField = 'headline' | 'tagline' | 'ctaText';

export interface AdTextReview {
  /** Textos corregidos (iguales a los enviados si no había nada que corregir). */
  corrected: Record<AdTextField, string>;
  changedFields: AdTextField[];
  /** true si no se puede publicar: hay que cambiar el texto. */
  blocked: boolean;
  issues: Array<{ field: AdTextField | null; type: 'spelling' | 'inappropriate' | 'contact' | 'health'; message: string }>;
  /** false si no se pudo consultar la IA (solo se aplicaron las reglas fijas). */
  aiChecked: boolean;
}

/** Revisa los textos del banner: corrige la ortografía y bloquea lo no permitido. No gasta créditos. */
export async function reviewAdBannerText(texts: { headline: string; tagline?: string; ctaText?: string }): Promise<AdTextReview> {
  try {
    return await gatewayClient.post<AdTextReview>('/ai-assist/ad-banner/review-text', texts, { timeoutMs: PROFILE_REVIEW_TIMEOUT_MS });
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/**
 * "Redactar mi perfil con IA" desde cero: a partir de respuestas, texto pegado y fotos de contexto, el asistente propone eslogan, historia, filosofía y bienestar animal. Mismo formato que la revisión
 * (se revisa y acepta campo a campo) y mismo coste; solo se cobra si se entrega algún texto.
 */
export async function draftProfile(input: ProfileDraftInput): Promise<ProfileReviewResult> {
  try {
    const result = await gatewayClient.post<ProfileReviewResult>('/ai-assist/profile-draft', input, {
      timeoutMs: PROFILE_REVIEW_TIMEOUT_MS,
    });
    notifyAiCreditsChanged();
    return result;
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/**
 * Ajusta un texto del perfil que el asistente ya propuso ("más corto", "más cercano"…). No consume créditos: es un
 * retoque de algo ya entregado, para que ninguna propuesta que no convence se sienta como créditos perdidos.
 */
export async function refineProfileText(
  field: ProfileReviewFieldKey,
  text: string,
  instruction: RefineInstruction,
): Promise<string> {
  try {
    const res = await gatewayClient.post<{ text: string }>(
      '/ai-assist/refine-text',
      { field, text, instruction },
      { timeoutMs: 60_000 },
    );
    return res.text;
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Precios de los paquetes de créditos y cuántos tiene ya comprados el productor. */
export async function getAiCreditsPricing(): Promise<AiCreditsPricingInfo> {
  try {
    return await gatewayClient.get<AiCreditsPricingInfo>('/ai-assist/credits');
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Crea el PaymentIntent de la compra; el frontend confirma el pago con Stripe.js (`clientSecret`). */
export async function checkoutAiCredits(credits: number): Promise<AiCreditsCheckoutResult> {
  try {
    return await gatewayClient.post<AiCreditsCheckoutResult>('/ai-assist/credits/checkout', {
      credits,
    });
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Tarjetas guardadas del productor y cuál es la predeterminada (para el pago de un clic). */
export async function getAiCreditCards(): Promise<AiSavedCardsInfo> {
  try {
    return await gatewayClient.get<AiSavedCardsInfo>('/ai-assist/credits/payment-methods');
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** «Cambiar tarjeta»: fija la tarjeta predeterminada para los próximos pagos. */
export async function setAiCreditDefaultCard(paymentMethodId: string): Promise<void> {
  try {
    await gatewayClient.put('/ai-assist/credits/payment-methods/default', { paymentMethodId });
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Elimina una tarjeta guardada (se desvincula en Stripe). */
export async function deleteAiCreditCard(paymentMethodId: string): Promise<void> {
  try {
    await gatewayClient.delete(`/ai-assist/credits/payment-methods/${encodeURIComponent(paymentMethodId)}`);
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Compra de créditos con una tarjeta ya guardada: sin Payment Element ni volver a escribir nada. */
export async function checkoutAiCreditsWithSavedCard(
  credits: number,
  paymentMethodId?: string,
): Promise<AiCreditsSavedCheckoutResult> {
  try {
    return await gatewayClient.post<AiCreditsSavedCheckoutResult>(
      '/ai-assist/credits/checkout/saved',
      { credits, ...(paymentMethodId ? { paymentMethodId } : {}) },
    );
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Para comprobar si el webhook ya confirmó la compra tras `stripe.confirmPayment`. */
export async function getAiCreditPurchaseStatus(
  purchaseId: string,
): Promise<AiCreditPurchaseStatusResult> {
  try {
    return await gatewayClient.get<AiCreditPurchaseStatusResult>(
      `/ai-assist/credits/purchases/${purchaseId}`,
    );
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Una compra confirmada de créditos del asistente de IA (sección Facturación). */
export interface AiCreditPurchaseItem {
  id: string;
  credits: number;
  amountCents: number;
  currency: string;
  createdAt: string;
}

/** Historial de compras de créditos confirmadas del productor, más recientes primero. */
export async function listAiCreditPurchases(): Promise<AiCreditPurchaseItem[]> {
  try {
    return await gatewayClient.get<AiCreditPurchaseItem[]>('/ai-assist/credits/purchases');
  } catch (error) {
    throw toAiAssistError(error);
  }
}
