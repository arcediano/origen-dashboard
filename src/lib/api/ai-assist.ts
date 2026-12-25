/**
 * Cliente del asistente de IA "Origen Assist" (formulario guiado de creación
 * de producto) + créditos.
 * Rutas: GET /ai-assist/quota · POST /ai-assist/assisted-product (gateway →
 * products-service). La API key de Anthropic vive solo en el backend.
 */

import { gatewayClient, GatewayError } from './client';
import { notifyAiCreditsChanged } from '@/lib/ai-assist/credits-events';
import type { AiAssistQuota } from '@/lib/ai-assist/label-proposal';
import type { CreditEntry, RewardsProgress } from '@/lib/ai-assist/ai-credits';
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
  ProfileDraftAnswers,
  RefineInstruction,
  ProfileReviewFieldKey,
  ProfileReviewFields,
  ProfileReviewSuggestion,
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

/** «Mejorar con IA» en una ficha ya creada: cada llamada devuelve una PROPUESTA (no guarda nada). 1 crédito si se entrega. */
export interface ImproveCopyProposal {
  fullDescription: string;
  categoryId: string;
  categoryName: string;
  subcategoryId: string | null;
  subcategoryName: string | null;
}

export interface ImproveLabelProposal {
  /** Datos leídos de la etiqueta con la forma de la ficha (alérgenos, ingredientes, valores nutricionales, conservación). */
  nutritionalInfo: Record<string, unknown>;
}

export interface ImproveLabelImages {
  nutrition?: { mediaType: 'image/jpeg'; data: string };
  ingredients?: { mediaType: 'image/jpeg'; data: string };
  conservation?: { mediaType: 'image/jpeg'; data: string };
}

/** Foto principal con fondo blanco y cuadrada a partir de la actual, ya subida (1 crédito si se entrega). */
export async function improveProductPhoto(productId: string): Promise<RegeneratedProductPhoto> {
  try {
    const result = await gatewayClient.post<RegeneratedProductPhoto>(
      `/ai-assist/products/${encodeURIComponent(productId)}/improve/photo`,
      {},
      { timeoutMs: ASSISTED_PRODUCT_TIMEOUT_MS },
    );
    notifyAiCreditsChanged();
    return result;
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Descripción y categoría propuestas desde lo que ya tiene la ficha (1 crédito si se entrega). */
export async function improveProductCopy(productId: string): Promise<ImproveCopyProposal> {
  try {
    const result = await gatewayClient.post<ImproveCopyProposal>(
      `/ai-assist/products/${encodeURIComponent(productId)}/improve/copy`,
      {},
      { timeoutMs: PROFILE_REVIEW_TIMEOUT_MS },
    );
    notifyAiCreditsChanged();
    return result;
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Alérgenos, ingredientes y valores leídos de las fotos de la etiqueta (1 crédito si se lee algo). */
export async function improveProductLabel(productId: string, images: ImproveLabelImages): Promise<ImproveLabelProposal> {
  try {
    const result = await gatewayClient.post<ImproveLabelProposal>(
      `/ai-assist/products/${encodeURIComponent(productId)}/improve/label`,
      { images },
      { timeoutMs: ASSISTED_PRODUCT_TIMEOUT_MS },
    );
    notifyAiCreditsChanged();
    return result;
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Propuesta de «cambio rápido» de un texto de la ficha señalado por la IA. */
export interface ProductFixSuggestion {
  field: string;
  corrected: string;
  /** El texto actual ya no tiene el problema: basta con volver a enviar el producto. */
  alreadyFixed: boolean;
}

/**
 * Pide la propuesta de cambio de un campo de texto (origen, método de producción, finca) que el aviso de la IA señaló
 * sin traer el texto corregido (avisos anteriores a esta función). No gasta créditos y no modifica nada: el productor
 * decide si la aplica.
 */
export async function suggestProductFix(productId: string, field: string): Promise<ProductFixSuggestion> {
  try {
    return await gatewayClient.post<ProductFixSuggestion>(
      `/ai-assist/products/${encodeURIComponent(productId)}/suggest-fix`,
      { field },
      { timeoutMs: PROFILE_REVIEW_TIMEOUT_MS },
    );
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Lado mayor máximo al enviar la foto a adaptar (el servidor la reescala a 2000 px cuadrados). */
const ADAPT_PHOTO_MAX_SIDE_PX = 1600;
const ADAPT_BANNER_MAX_SIDE_PX = 2400;

/** Reduce la foto a ≤1600 px y la codifica en JPEG base64 (sin prefijo data:). */
export async function fileToDownscaledJpegBase64(file: File, maxSide: number = ADAPT_PHOTO_MAX_SIDE_PX): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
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
 * `mode: 'edit'` (producto ya creado): solo luz y formato, sin cambiar el fondo; también cuesta 1 crédito.
 * `mode: 'banner'` (cabecera del perfil comercial): la deja panorámica 3:1 sin deformarla; 1 crédito.
 */
export async function adaptPhotoWithAi(file: File, mode: 'create' | 'edit' | 'banner' = 'create'): Promise<File> {
  try {
    // La cabecera es panorámica de 2400 px de ancho: se envía con más resolución para no perder nitidez.
    const imageBase64 = await fileToDownscaledJpegBase64(file, mode === 'banner' ? ADAPT_BANNER_MAX_SIDE_PX : ADAPT_PHOTO_MAX_SIDE_PX);
    const res = await gatewayClient.post<{ imageBase64: string; mediaType: 'image/jpeg' }>(
      '/ai-assist/photo/adapt',
      { imageBase64, mediaType: 'image/jpeg', mode },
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

/** Resultado de generar la cabecera con IA: o una pregunta para completar la descripción, o la imagen lista. */
export type ProfileBannerGenerated =
  | { status: 'NEEDS_INFO'; question: string }
  | {
      status: 'OK';
      imageBase64: string;
      mediaType: 'image/jpeg';
      width: number;
      height: number;
      aiGenerated: true;
      charged: boolean;
      attemptsLeft: number;
      attemptToken: string;
    };

/**
 * Cabecera del perfil con IA desde cero, a partir de la descripción del negocio. El servidor valida el texto (sin
 * coste si lo rechaza), construye el prompt, genera y deja la imagen en 2400×800. 1 crédito con 2 intentos: el segundo,
 * con el `attemptToken` del primero, no se cobra.
 */
export async function generateProfileBanner(description: string, attemptToken?: string): Promise<ProfileBannerGenerated> {
  try {
    const result = await gatewayClient.post<ProfileBannerGenerated>(
      '/ai-assist/profile-banner',
      { description: description.trim(), ...(attemptToken ? { attemptToken } : {}) },
      { timeoutMs: PROFILE_REVIEW_TIMEOUT_MS },
    );
    if (result.status === 'OK') notifyAiCreditsChanged();
    return result;
  } catch (error) {
    throw toAiAssistError(error);
  }
}

/** Entrada del paquete «Crear mi perfil con IA»: lo que cuenta el productor y la foto de cabecera (obligatoria). */
export interface ProfilePackageInput {
  answers?: ProfileDraftAnswers;
  notes?: string;
  banner: File;
}

export interface ProfilePackageResult {
  suggestions: ProfileReviewSuggestion[];
  /** Foto de cabecera lista (2400×800 si hubo que ajustarla); `null` si no se ha entregado nada. */
  banner: { imageBase64: string; mediaType: 'image/jpeg'; adjusted: boolean } | null;
}

/**
 * «Crear mi perfil con IA» como un solo paquete: foto de cabecera + eslogan, historia, filosofía y bienestar animal por
 * 2 créditos, descontados una sola vez y solo si se entrega todo. La foto es obligatoria y debe ser horizontal: si no
 * lo es, el servidor la ajusta (sin deformarla) como parte del paquete.
 */
export async function draftProfilePackage(input: ProfilePackageInput): Promise<ProfilePackageResult> {
  try {
    const bannerImageBase64 = await fileToDownscaledJpegBase64(input.banner, ADAPT_BANNER_MAX_SIDE_PX);
    const result = await gatewayClient.post<ProfilePackageResult>(
      '/ai-assist/profile-package',
      {
        ...(input.answers && Object.keys(input.answers).length > 0 ? { answers: input.answers } : {}),
        ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
        bannerMediaType: 'image/jpeg',
        bannerImageBase64,
      },
      { timeoutMs: PROFILE_REVIEW_TIMEOUT_MS },
    );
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
/** Progreso de Premios Origen (ventas netas, hitos concedidos y próximo hito). `null` si no se puede cargar. */
export async function getRewardsProgress(): Promise<RewardsProgress | null> {
  try {
    return await gatewayClient.get<RewardsProgress>('/ai-assist/credits/rewards');
  } catch {
    return null;
  }
}

/** Saldo del productor y últimos movimientos (ledger; antes de abrirse el wallet, el cálculo anterior). */
export async function getCreditsWallet(): Promise<{ balance: number; source: 'ledger' | 'legacy'; entries?: CreditEntry[] } | null> {
  try {
    return await gatewayClient.get<{ balance: number; source: 'ledger' | 'legacy'; entries?: CreditEntry[] }>('/ai-assist/credits/wallet');
  } catch {
    return null;
  }
}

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

/** Una compra confirmada de créditos (sección Facturación). */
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
