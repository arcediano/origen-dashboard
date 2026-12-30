/**
 * @file products.ts
 * @description Capa de acceso a datos de productos para el dashboard.
 *              Conecta con el API Gateway (products-service) a través de `gatewayClient`.
 *
 * Todas las funciones devuelven `ApiResponse<T>` para mantener compatibilidad
 * con los consumidores existentes (pages, hooks, dialogs) que comprueban
 * `response.error` antes de usar `response.data`.
 *
 * La transformación entre el formato del backend (UPPER_CASE, imágenes { key, url })
 * y el tipo `Product` del frontend se delega completamente a `products-mapper.ts`.
 */

import { gatewayClient, GatewayError } from './client';
import {
  type Product,
  type ProductFormData,
  type FlashDeal,
  type FlashDealWithProduct,
  type QuantityOffer,
  type QuantityOfferWithProduct,
  type ProductOption,
  type ProductVariant,
} from '@/types/product';

export type { FlashDealWithProduct, QuantityOffer, QuantityOfferWithProduct };
import { uploadFile } from './media';
import {
  type ApiProduct,
  type ApiProductsListResponse,
  mapApiProductToProduct,
  mapApiProducts,
  mapStatusToApi,
  type ProductStats,
} from './products-mapper';

// ─── TIPOS DE RESPUESTA ───────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
  status: number;
  /** Código de error estructurado del backend (ej. 'EXCLUSIVE_OFFER_CONFLICT'), si aplica */
  errorCode?: string;
  /** Presente cuando errorCode === 'EXCLUSIVE_OFFER_CONFLICT' — qué tipo de oferta ya activa provoca el conflicto */
  conflictingOfferType?: 'FLASH' | 'VOLUME';
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResponse {
  valid: boolean;
  errors: ValidationError[];
}

export interface CreateProductResponse {
  product: Product;
  redirectUrl: string;
}

export interface ProductFacetCategory {
  id: string;
  name: string;
  slug: string;
  count: number;
}

export interface ProductFacetsResponse {
  categories: ProductFacetCategory[];
}

// ─── HELPERS INTERNOS ─────────────────────────────────────────────────────────

/**
 * Normaliza cualquier error en un `ApiResponse` estandarizado.
 * Preserva el status HTTP si el error proviene del gateway.
 */
function handleError<T>(error: unknown, context: string): ApiResponse<T> {
  console.error(`[products] Error en ${context}:`, error);
  if (error instanceof GatewayError) {
    const body = error.data as { code?: string; conflictingOfferType?: 'FLASH' | 'VOLUME' } | undefined;
    return {
      error: error.message,
      status: error.status,
      errorCode: body?.code,
      conflictingOfferType: body?.conflictingOfferType,
    };
  }
  return { error: `Error inesperado en ${context}`, status: 500 };
}

/**
 * Traduce el `sortBy` del dashboard al formato que acepta products-service.
 * Los valores no reconocidos se mapean a 'newest' como fallback seguro.
 */
function mapSortBy(sortBy?: string): string | undefined {
  if (!sortBy) return undefined;
  const map: Record<string, string> = {
    newest:       'newest',
    oldest:       'oldest',
    'name-asc':   'name_asc',
    'name-desc':  'name_desc',
    'price-asc':  'price_asc',
    'price-desc': 'price_desc',
    'stock-asc':  'stock_asc',
    'stock-desc': 'stock_desc',
    'sales-desc': 'sales',
  };
  return map[sortBy] ?? 'newest';
}

function mapCertificationStatus(status: string): string {
  const map: Record<string, string> = {
    active: 'ACTIVE',
    expired: 'EXPIRED',
    pending: 'PENDING',
  };
  return map[status] ?? 'PENDING';
}

function mapCertificationCategory(category?: string): string | undefined {
  if (!category) return undefined;
  return category.toUpperCase();
}

function isHttpUrl(url?: string): boolean {
  return Boolean(url && /^https?:\/\//i.test(url));
}

async function normalizeProductImagesForApi(
  images: Product['gallery'],
  productId?: string,
): Promise<Product['gallery']> {
  const normalized = await Promise.all(images.map(async (image, index) => {
    // Imagen ya subida a S3: tiene URL HTTP y no hay archivo pendiente de subir
    if (isHttpUrl(image.url) && !image.file) {
      return image;
    }

    // Sin archivo: la imagen se perdió (p.ej. tras recargar desde localStorage)
    if (!image.file) {
      throw new Error(
        `La imagen ${index + 1} se perdió al recargar la página. Vuelve a añadirla antes de guardar.`
      );
    }

    const uploadCategory = productId
      ? `products/${productId}/images`
      : 'products/drafts/images';

    const uploaded = await uploadFile(image.file as File, uploadCategory, {
      entityType: 'products',
      entityId: productId,
    });
    if (!uploaded.url) {
      throw new Error(`No se pudo obtener la URL pública para la imagen ${index + 1}.`);
    }

    return {
      ...image,
      id: uploaded.key,
      url: uploaded.url,
      file: null,
      uploading: false,
      progress: 100,
    };
  }));

  return normalized;
}

async function normalizeFormDataBeforeSubmit(formData: ProductFormData): Promise<ProductFormData> {
  if (!formData.gallery?.length) {
    return formData;
  }

  const normalizedGallery = await normalizeProductImagesForApi(formData.gallery);
  const normalizedMain = normalizedGallery.find((img) => img.isMain) ?? normalizedGallery[0];

  return {
    ...formData,
    gallery: normalizedGallery,
    mainImage: normalizedMain,
  };
}

async function normalizePartialProductBeforeSubmit(productData: Partial<Product>): Promise<Partial<Product>> {
  if (!productData.gallery) {
    return productData;
  }

  const normalizedGallery = await normalizeProductImagesForApi(productData.gallery, productData.id);
  const normalizedMain = productData.mainImage
    ? normalizedGallery.find((image) => image.id === productData.mainImage?.id)
    : normalizedGallery.find((image) => image.isMain);

  return {
    ...productData,
    gallery: normalizedGallery,
    mainImage: normalizedMain ?? productData.mainImage,
  };
}

function mapAttributeType(type: string): string {
  const map: Record<string, string> = {
    text: 'TEXT',
    number: 'NUMBER',
    boolean: 'BOOLEAN',
    date: 'DATE',
  };
  return map[type] ?? 'TEXT';
}

/**
 * Convierte un `ProductFormData` del frontend al cuerpo JSON que espera
 * el endpoint POST /products del products-service.
 *
 * - Imágenes: `ProductImage { id (=S3 key), url }` → `mainImageUrl/Key` + `galleryImageUrls/Keys[]`
 * - Estado:   `'active'` → `'ACTIVE'` (Prisma enum)
 * - SKU vacío: omitido para que el backend lo genere automáticamente
 */
function formDataToApiBody(formData: ProductFormData): Record<string, unknown> {
  return {
    name:              formData.name,
    fullDescription:   formData.fullDescription || undefined,
    originRegion:      formData.originRegion || undefined,
    originLocality:    formData.originLocality || undefined,
    isSeasonal:        formData.isSeasonal ?? undefined,
    seasonMonths:      formData.seasonMonths ?? undefined,
    categoryId:        formData.categoryId,
    subcategoryId:     formData.subcategoryId || undefined,

    // Imágenes S3 — el frontend almacena la key en ProductImage.id
    mainImageUrl:      formData.mainImage?.url,
    mainImageKey:      formData.mainImage?.id,
    mainImageFocusX:   formData.mainImage?.focusX,
    mainImageFocusY:   formData.mainImage?.focusY,
    galleryImageUrls:  formData.gallery.map(img => img.url),
    galleryImageKeys:  formData.gallery.map(img => img.id),

    basePrice:         formData.basePrice,
    comparePrice:      formData.comparePrice || undefined,
    saleMode:          formData.saleMode,
    measureKind:       formData.saleMode === 'WEIGHT' ? formData.measureKind : undefined,
    pricePerKgCents:   formData.pricePerKgCents,
    minWeightGrams:    formData.minWeightGrams,
    weightIncrementGrams: formData.weightIncrementGrams,
    hasVariants:       formData.hasVariants,

    // El backend genera el SKU si está vacío
    sku:               formData.sku || undefined,
    barcode:           formData.barcode || undefined,

    stock:             formData.stock,
    lowStockThreshold: formData.lowStockThreshold,
    trackInventory:    formData.trackInventory,
    allowBackorders:   formData.allowBackorders,

    netContent:     formData.netContent,
    netContentUnit: formData.netContentUnit,
    // null = desmarcar la exención; sin esto el backend nunca llegaba a saber que el producto es agua.
    nutritionalExemption: formData.nutritionalExemption ?? null,
    cosmeticCpnp: formData.cosmeticCpnp?.trim() || undefined,
    cosmeticResponsible: formData.cosmeticResponsible?.trim() || undefined,
    cosmeticSafetyReportConfirmed: formData.cosmeticSafetyReportConfirmed ?? false,
    weight:     formData.weight,
    weightUnit: formData.weightUnit,
    dimensions: formData.dimensions,
    shippingClass: formData.shippingClass || undefined,

    // Solo enviar nutritionalInfo si el productor rellenó datos reales (no solo el default de porción)
    nutritionalInfo: (
      (formData.nutritionalInfo?.servingSizeValue ?? 0) > 0 &&
      (
        formData.nutritionalInfo?.calories != null ||
        formData.nutritionalInfo?.protein != null ||
        formData.nutritionalInfo?.totalFat != null ||
        (formData.nutritionalInfo?.ingredients?.length ?? 0) > 0 ||
        (formData.nutritionalInfo?.allergens?.length ?? 0) > 0
      )
    )
      ? {
          servingSize: formData.nutritionalInfo.servingSize,
          servingSizeValue: formData.nutritionalInfo.servingSizeValue,
          servingSizeUnit: formData.nutritionalInfo.servingSizeUnit,
          calories: formData.nutritionalInfo.calories,
          protein: formData.nutritionalInfo.protein,
          totalFat: formData.nutritionalInfo.totalFat,
          saturatedFat: formData.nutritionalInfo.saturatedFat,
          transFat: formData.nutritionalInfo.transFat,
          cholesterol: formData.nutritionalInfo.cholesterol,
          sodium: formData.nutritionalInfo.sodium,
          carbohydrates: formData.nutritionalInfo.carbohydrates,
          dietaryFiber: formData.nutritionalInfo.dietaryFiber,
          sugars: formData.nutritionalInfo.sugars,
          addedSugars: formData.nutritionalInfo.addedSugars,
          allergens: formData.nutritionalInfo.allergens,
          mayContain: formData.nutritionalInfo.mayContain,
          ingredients: formData.nutritionalInfo.ingredients,
          preparationInstructions: formData.nutritionalInfo.preparationInstructions,
          storageInstructions: formData.nutritionalInfo.storageInstructions,
          isGlutenFree: formData.nutritionalInfo.isGlutenFree,
          isLactoseFree: formData.nutritionalInfo.isLactoseFree,
          isVegan: formData.nutritionalInfo.isVegan,
          isVegetarian: formData.nutritionalInfo.isVegetarian,
          isNutFree: formData.nutritionalInfo.isNutFree,
          isEggFree: formData.nutritionalInfo.isEggFree,
          isSoyFree: formData.nutritionalInfo.isSoyFree,
          vitamins: formData.nutritionalInfo.vitamins,
        }
      : undefined,
    certifications: formData.certifications.map((certification) => ({
      // Para certs manuales (source === 'manual') no se envía certificationId;
      // el backend las identifica por name + issuingBody y crea el registro maestro.
      certificationId: certification.source === 'catalog' ? (certification.id || undefined) : undefined,
      name: certification.name || undefined,
      issuingBody: certification.issuingBody || undefined,
      certificateNumber: certification.certificateNumber || undefined,
      issueDate: certification.issueDate?.toISOString(),
      expiryDate: certification.expiryDate?.toISOString(),
      status: mapCertificationStatus(certification.status),
      verified: false, // Productores no pueden auto-verificar
      verificationUrl: certification.verificationUrl || undefined,
      category: mapCertificationCategory(certification.category),
      // documentIds contiene S3 keys reales (tras subida en DocumentUploader)
      documentIds: certification.documents?.map((document) => document.id) ?? [],
    })),
    // Solo enviar productionInfo si el productor rellenó al menos un campo significativo
    productionInfo: (
      formData.productionInfo?.story ||
      formData.productionInfo?.farmName ||
      formData.productionInfo?.origin ||
      formData.productionInfo?.productionMethod ||
      formData.productionInfo?.batchNumber
    )
      ? {
          story: formData.productionInfo.story,
          farmName: formData.productionInfo.farmName,
          origin: formData.productionInfo.origin,
          producerName: formData.productionInfo.producerName,
          productionMethod: formData.productionInfo.productionMethod,
          sustainabilityInfo: formData.productionInfo.sustainabilityInfo,
          artisanProcess: formData.productionInfo.artisanProcess,
          practices: formData.productionInfo.practices,
          harvestDate: formData.productionInfo.harvestDate?.toISOString(),
          productionDate: formData.productionInfo.productionDate?.toISOString(),
          expiryDate: formData.productionInfo.expiryDate?.toISOString(),
          batchNumber: formData.productionInfo.batchNumber,
          media: formData.productionInfo.media.map((media) => ({ id: media.id, url: media.url })),
        }
      : undefined,
    attributes: formData.attributes.map((attribute) => ({
      name: attribute.name,
      type: mapAttributeType(attribute.type),
      value: attribute.value,
      unit: attribute.unit,
      visible: attribute.visible,
      description: attribute.description,
    })),

    status: mapStatusToApi(formData.status),
  };
}

/**
 * Convierte un `Partial<Product>` al cuerpo JSON del endpoint PUT /products/:id.
 * Solo incluye los campos que están presentes (no undefined) para evitar
 * sobreescribir campos no modificados con valores null.
 */
function partialProductToApiBody(product: Partial<Product>): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  const scalar: Array<keyof Product> = [
    'name', 'fullDescription', 'originRegion', 'originLocality', 'isSeasonal', 'seasonMonths', 'categoryId', 'subcategoryId',
    'basePrice', 'comparePrice', 'saleMode', 'measureKind', 'pricePerKgCents', 'minWeightGrams', 'weightIncrementGrams', 'hasVariants', 'sku', 'barcode', 'stock',
    'lowStockThreshold', 'trackInventory', 'allowBackorders',
    'netContent', 'netContentUnit', 'nutritionalExemption', 'cosmeticCpnp', 'cosmeticResponsible', 'cosmeticSafetyReportConfirmed', 'weight', 'weightUnit', 'dimensions', 'shippingClass',
  ];

  for (const key of scalar) {
    if (product[key] !== undefined) body[key] = product[key];
  }

  // Transiciones que un productor puede iniciar por PUT: DRAFT, PENDING_APPROVAL,
  // INACTIVE, y ACTIVE (reactivación directa de un producto pausado -- botón
  // "Volver a activar" de StatusCard, product/[id]/page.tsx, siempre permitida
  // desde INACTIVE). El backend es quien valida la transición real
  // (ProductsService.update(), allowedFrom): esta lista solo evita enviar
  // basura obvia, no sustituye esa validación. OUT_OF_STOCK lo gestiona el
  // backend automáticamente (por stock), nunca lo envía el frontend.
  const PRODUCER_PUT_ALLOWED_STATUSES = ['draft', 'pending_approval', 'inactive', 'active'];
  if (product.status !== undefined && PRODUCER_PUT_ALLOWED_STATUSES.includes(product.status)) {
    body.status = mapStatusToApi(product.status);
  }
  // El productor ya no controla `visibility` directamente (se retiró el toggle
  // manual del detalle de producto, redundante con status -- decisión del
  // humano, 2026-09-03: activar/pausar ya determina si el producto es visible
  // en el marketplace). El backend sigue gestionando el campo por su cuenta
  // (aprobar/rechazar/suspender un producto, y la reactivación directa
  // INACTIVE->ACTIVE, que ahora restaura visibility a PUBLIC igual que
  // approveProduct()).

  // Imágenes S3
  if (product.mainImage !== undefined) {
    body.mainImageUrl = product.mainImage?.url ?? null;
    body.mainImageKey = product.mainImage?.id  ?? null;
    if (product.mainImage) {
      body.mainImageFocusX = product.mainImage.focusX ?? 50;
      body.mainImageFocusY = product.mainImage.focusY ?? 50;
    }
  }
  if (product.gallery !== undefined) {
    body.galleryImageUrls = product.gallery.map(img => img.url);
    body.galleryImageKeys = product.gallery.map(img => img.id);
  }

  if (product.nutritionalInfo !== undefined) {
    body.nutritionalInfo = product.nutritionalInfo
      ? {
          ...product.nutritionalInfo,
          vitamins: product.nutritionalInfo.vitamins,
        }
      : null;
  }

  if (product.certifications !== undefined) {
    body.certifications = product.certifications.map((certification) => ({
      // Para certs manuales no se envía certificationId (temp ID o sin registro en DB);
      // el backend las identifica por name + issuingBody y crea/reutiliza el registro maestro.
      certificationId: certification.source === 'catalog' ? certification.id : undefined,
      name: certification.name,
      issuingBody: certification.issuingBody,
      certificateNumber: certification.certificateNumber,
      issueDate: certification.issueDate?.toISOString(),
      expiryDate: certification.expiryDate?.toISOString(),
      status: mapCertificationStatus(certification.status),
      verified: certification.verified,
      verificationUrl: certification.verificationUrl,
      category: mapCertificationCategory(certification.category),
      documentIds: certification.documents?.map((document) => document.id) ?? [],
    }));
  }

  if (product.productionInfo !== undefined) {
    body.productionInfo = product.productionInfo
      ? {
          story: product.productionInfo.story,
          farmName: product.productionInfo.farmName,
          origin: product.productionInfo.origin,
          producerName: product.productionInfo.producerName,
          productionMethod: product.productionInfo.productionMethod,
          sustainabilityInfo: product.productionInfo.sustainabilityInfo,
          artisanProcess: product.productionInfo.artisanProcess,
          practices: product.productionInfo.practices,
          harvestDate: product.productionInfo.harvestDate?.toISOString(),
          productionDate: product.productionInfo.productionDate?.toISOString(),
          expiryDate: product.productionInfo.expiryDate?.toISOString(),
          batchNumber: product.productionInfo.batchNumber,
          media: product.productionInfo.media.map((media) => ({ id: media.id, url: media.url })),
        }
      : null;
  }

  if (product.attributes !== undefined) {
    body.attributes = product.attributes.map((attribute) => ({
      name: attribute.name,
      type: mapAttributeType(attribute.type),
      value: attribute.value,
      unit: attribute.unit,
      visible: attribute.visible,
      description: attribute.description,
    }));
  }

  return body;
}

// ─── VALIDACIONES (cliente) ───────────────────────────────────────────────────

/**
 * Valida los datos del formulario en el cliente antes de enviarlos.
 * Devuelve la lista de errores por campo para mostrar inline en el formulario.
 */
export const validateProductForm = (formData: ProductFormData): ValidationResponse => {
  const errors: ValidationError[] = [];

  if (!formData.name || formData.name.trim().length < 5) {
    errors.push({ field: 'name', message: 'El nombre debe tener al menos 5 caracteres' });
  } else if (formData.name.length > 100) {
    errors.push({ field: 'name', message: 'El nombre no puede tener más de 100 caracteres' });
  }

  if (!formData.fullDescription || formData.fullDescription.trim().length < 100) {
    errors.push({ field: 'fullDescription', message: 'La descripción debe tener al menos 100 caracteres' });
  } else if (formData.fullDescription.length > 3000) {
    errors.push({ field: 'fullDescription', message: 'La descripción no puede tener más de 3000 caracteres' });
  }

  if (!formData.categoryId) {
    errors.push({ field: 'categoryId', message: 'Debes seleccionar una categoría' });
  }

  if (!formData.gallery || formData.gallery.length === 0) {
    errors.push({ field: 'gallery', message: 'Debes subir al menos una imagen' });
  }

  if (formData.basePrice !== undefined && formData.basePrice <= 0) {
    errors.push({ field: 'basePrice', message: 'El precio base debe ser mayor que 0' });
  }

  if (formData.stock < 0) {
    errors.push({ field: 'stock', message: 'El stock no puede ser negativo' });
  }

  if (formData.lowStockThreshold < 0) {
    errors.push({ field: 'lowStockThreshold', message: 'El umbral de stock bajo no puede ser negativo' });
  }

  return { valid: errors.length === 0, errors };
};

// ─── LISTADO Y CONSULTA ───────────────────────────────────────────────────────

/**
 * Obtiene los productos del productor autenticado con paginación y filtros.
 * Ruta backend: GET /products/producer/my-products
 *
 * El filtro `stock` se aplica localmente sobre la página recibida
 * porque el backend no expone un filtro de nivel de stock en este endpoint.
 * Para mayor precisión en paginación con filtro de stock, se puede
 * aumentar el límite o añadir el filtro al backend en el futuro.
 */
export async function fetchProducts(params?: {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  status?: string;
  stockState?: string;
  sortBy?: string;
}): Promise<ApiResponse<PaginatedResponse<Product>>> {
  try {
    // Construir query params para el backend
    const query: Record<string, string | number | undefined> = {
      page:   params?.page  ?? 1,
      limit:  params?.limit ?? 10,
      sortBy: mapSortBy(params?.sortBy),
    };

    if (params?.search)                                query.search    = params.search;
    if (params?.status && params.status !== 'todos')   query.status    = mapStatusToApi(params.status);
    if (params?.categoryId)                             query.categoryId = params.categoryId;
    if (params?.stockState)                            query.stockState = params.stockState;

    const raw = await gatewayClient.get<ApiProductsListResponse>(
      '/products/producer/my-products',
      { params: query as Record<string, string | number | boolean | undefined | null> },
    );

    const items = mapApiProducts(raw.data);

    return {
      data: {
        items,
        total: raw.total,
        page:       raw.page,
        limit:      raw.limit,
        totalPages: Math.ceil(raw.total / raw.limit),
      },
      status: 200,
    };
  } catch (error) {
    return handleError(error, 'fetchProducts');
  }
}

/**
 * Obtiene un producto por su ID.
 * Ruta backend: GET /products/producer/my-products/:id
 */
export async function fetchProductById(id: string): Promise<ApiResponse<Product>> {
  try {
    const raw = await gatewayClient.get<ApiProduct>(`/products/producer/my-products/${id}`);
    return { data: mapApiProductToProduct(raw), status: 200 };
  } catch (error) {
    return handleError(error, 'fetchProductById');
  }
}

/**
 * Obtiene las estadísticas agregadas del productor desde el backend.
 */
export async function fetchProductStats(): Promise<ApiResponse<ProductStats>> {
  try {
    const raw = await gatewayClient.get<ProductStats>('/products/producer/my-products/stats');
    return { data: raw, status: 200 };
  } catch (error) {
    return handleError(error, 'fetchProductStats');
  }
}

export async function fetchProductFacets(): Promise<ApiResponse<ProductFacetsResponse>> {
  try {
    const raw = await gatewayClient.get<ProductFacetsResponse>('/products/producer/my-products/facets');
    return { data: raw, status: 200 };
  } catch (error) {
    return handleError(error, 'fetchProductFacets');
  }
}

export interface ProductViewChartPoint {
  label: string;
  currentPeriod: number;
  previousPeriod: number;
}

/**
 * Serie temporal de visitas a los productos del productor autenticado.
 * Ruta backend: GET /products/producer/my-products/views/chart?period=7d|6m|1y
 * @deprecated Sin uso activo - ningún componente del dashboard importa esta función.
 * Reservada para futura gráfica global de visitas. Verificar imports antes de eliminar.
 */
export async function fetchProductViewChart(
  period: '7d' | '6m' | '1y',
): Promise<ApiResponse<ProductViewChartPoint[]>> {
  try {
    const data = await gatewayClient.get<ProductViewChartPoint[]>(
      `/products/producer/my-products/views/chart?period=${period}`,
    );
    return { data, status: 200 };
  } catch (error) {
    return handleError(error, 'fetchProductViewChart');
  }
}

/**
 * Serie temporal de visitas a un producto concreto del productor autenticado.
 * Ruta backend: GET /products/producer/my-products/:id/views/chart?period=7d|6m|1y
 */
export async function fetchProductViewChartById(
  productId: string,
  period: '7d' | '6m' | '1y',
): Promise<ApiResponse<ProductViewChartPoint[]>> {
  try {
    const data = await gatewayClient.get<ProductViewChartPoint[]>(
      `/products/producer/my-products/${productId}/views/chart?period=${period}`,
    );
    return { data, status: 200 };
  } catch (error) {
    return handleError(error, 'fetchProductViewChartById');
  }
}

/**
 * Visitas únicas a un producto en un período dado (7d | 30d | 1y).
 * Ruta backend: GET /products/:id/views/count?period=7d|30d|1y
 * Usado para la KPI card de vistas en el expandable de la tabla de productos.
 */
export async function fetchProductViewCount(
  productId: string,
  period: '7d' | '30d' | '1y' = '7d',
): Promise<ApiResponse<{ count: number }>> {
  try {
    const data = await gatewayClient.get<{ count: number }>(
      `/products/${productId}/views/count?period=${period}`,
    );
    return { data, status: 200 };
  } catch (error) {
    return handleError(error, 'fetchProductViewCount');
  }
}

// ─── CREACIÓN Y EDICIÓN ───────────────────────────────────────────────────────

/**
 * Crea un nuevo producto.
 * El SKU lo genera el backend si el campo llega vacío.
 * Ruta backend: POST /products
 */
export async function createProduct(
  formData: ProductFormData,
): Promise<ApiResponse<CreateProductResponse>> {
  try {
    const normalizedFormData = await normalizeFormDataBeforeSubmit(formData);
    const validation = validateProductForm(normalizedFormData);
    if (!validation.valid) {
      return {
        error:   'Error de validación',
        message: validation.errors.map(e => e.message).join(', '),
        status:  400,
      };
    }

    const body = formDataToApiBody(normalizedFormData);
    const raw  = await gatewayClient.post<ApiProduct>('/products', body);
    const product = mapApiProductToProduct(raw);

    return {
      data: { product, redirectUrl: `/dashboard/products/${product.id}` },
      status: 201,
    };
  } catch (error) {
    return handleError(error, 'createProduct');
  }
}

/**
 * Guarda un borrador del producto.
 * Crea el producto con estado DRAFT en el backend.
 * Ruta backend: POST /products
 */
export async function saveProductDraft(
  formData: ProductFormData,
): Promise<ApiResponse<{ draftId: string; message: string }>> {
  try {
    const normalizedFormData = await normalizeFormDataBeforeSubmit(formData);
    const body = { ...formDataToApiBody(normalizedFormData), status: 'DRAFT' };
    const raw  = await gatewayClient.post<ApiProduct>('/products', body);
    return {
      data: { draftId: raw.id, message: 'Borrador guardado' },
      status: 200,
    };
  } catch (error) {
    return handleError(error, 'saveProductDraft');
  }
}

/**
 * Actualiza un producto existente.
 * Acepta un `Partial<Product>` del frontend y lo mapea al formato del backend.
 * Ruta backend: PUT /products/:id
 */
export async function updateProduct(
  id: string,
  productData: Partial<Product>,
): Promise<ApiResponse<Product>> {
  try {
    const normalizedProductData = await normalizePartialProductBeforeSubmit({ ...productData, id });
    const body = partialProductToApiBody(normalizedProductData);
    const raw  = await gatewayClient.put<ApiProduct>(`/products/${id}`, body);
    return { data: mapApiProductToProduct(raw), status: 200 };
  } catch (error) {
    return handleError(error, 'updateProduct');
  }
}

/**
 * Elimina un producto y todas sus imágenes S3 asociadas.
 * Ruta backend: DELETE /products/:id
 */
export async function deleteProduct(id: string): Promise<ApiResponse<null>> {
  try {
    await gatewayClient.delete(`/products/${id}`);
    return { status: 200, data: null };
  } catch (error) {
    return handleError(error, 'deleteProduct');
  }
}

/**
 * Duplica un producto: obtiene el original y crea una copia en borrador.
 * Ruta backend: GET /products/:id + POST /products
 *
 * Nota: el backend no expone un endpoint de duplicado nativo.
 * Optimización futura: añadir POST /products/:id/duplicate en products-service.
 */
export async function duplicateProduct(id: string): Promise<ApiResponse<Product>> {
  try {
    const original = await gatewayClient.get<ApiProduct>(`/products/${id}`);

    const duplicateBody = {
      name:              `${original.name} (copia)`,
      fullDescription:   original.fullDescription,
      originRegion:      original.originRegion ?? undefined,
      originLocality:    original.originLocality ?? undefined,
      isSeasonal:        original.isSeasonal ?? undefined,
      seasonMonths:      original.seasonMonths ?? undefined,
      categoryId:        original.categoryId,
      subcategoryId:     original.subcategoryId,
      basePrice:         original.basePrice,
      comparePrice:      original.comparePrice,
      saleMode:         original.saleMode,
      measureKind:      original.measureKind,
      pricePerKgCents:  original.pricePerKgCents,
      minWeightGrams:   original.minWeightGrams,
      weightIncrementGrams: original.weightIncrementGrams,
      stock:             original.stock,
      lowStockThreshold: original.lowStockThreshold,
      trackInventory:    original.trackInventory,
      allowBackorders:   original.allowBackorders,
      netContent:        original.netContent,
      netContentUnit:    original.netContentUnit,
      nutritionalExemption: original.nutritionalExemption,
      cosmeticCpnp: original.cosmeticCpnp ?? undefined,
      cosmeticResponsible: original.cosmeticResponsible ?? undefined,
      cosmeticSafetyReportConfirmed: original.cosmeticSafetyReportConfirmed,
      weight:            original.weight,
      weightUnit:        original.weightUnit,
      dimensions:        original.dimensions,
      status:            'DRAFT',
      visibility:        'PRIVATE',
    };

    const raw = await gatewayClient.post<ApiProduct>('/products', duplicateBody);
    return { data: mapApiProductToProduct(raw), status: 201 };
  } catch (error) {
    return handleError(error, 'duplicateProduct');
  }
}

// ─── STOCK ────────────────────────────────────────────────────────────────────

/**
 * Actualiza el stock de un producto con un valor absoluto.
 * El backend ajusta el estado automáticamente (OUT_OF_STOCK si stock = 0).
 * Ruta backend: PATCH /products/:id/stock
 *
 * @param id    - ID del producto
 * @param stock - Nuevo stock absoluto (no delta)
 */
export async function updateProductStock(
  id: string,
  mode: 'set' | 'increment' | 'decrement',
  value: number,
): Promise<ApiResponse<Product>> {
  try {
    const raw = await gatewayClient.patch<ApiProduct>(`/products/${id}/stock`, { mode, value });
    return { data: mapApiProductToProduct(raw), status: 200 };
  } catch (error) {
    return handleError(error, 'updateProductStock');
  }
}

// ─── SKU ──────────────────────────────────────────────────────────────────────

/**
 * Genera una sugerencia de SKU en cliente a partir del nombre del producto.
 * Lógica puramente local — no hay endpoint en el backend para esto.
 * El backend genera el SKU final si el campo llega vacío.
 */
export async function suggestSku(
  productName: string,
): Promise<ApiResponse<{ suggestedSku: string }>> {
  if (!productName || productName.trim().length < 3) {
    return { data: { suggestedSku: 'PRO-XXX-001' }, status: 200 };
  }

  const nameParts = productName
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, ' ')
    .split(' ')
    .filter(p => p.length > 0);

  let code = nameParts.length === 1
    ? nameParts[0].substring(0, 3)
    : nameParts.map(p => p[0]).join('').substring(0, 3);

  if (code.length < 2) code = (code + 'XX').substring(0, 3);

  return { data: { suggestedSku: `PRO-${code}-XXX` }, status: 200 };
}

// ─── CATÁLOGO DE CERTIFICACIONES ─────────────────────────────────────────────

export interface CatalogCertification {
  id: string;
  name: string;
  issuingBody: string;
  category: string;
  logoId?: string | null;
  description?: string | null;
}

/**
 * Obtiene el catálogo maestro de certificaciones disponibles.
 * Endpoint público (no requiere auth): GET /products/certifications/catalog
 */
export async function getCertificationsCatalog(params?: {
  search?: string;
  category?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResponse<CatalogCertification>>> {
  try {
    const qs = new URLSearchParams();
    if (params?.search)   qs.set('search', params.search);
    if (params?.category) qs.set('category', params.category);
    if (params?.page)     qs.set('page', String(params.page));
    if (params?.limit)    qs.set('limit', String(params.limit ?? 20));
    const query = qs.toString() ? `?${qs.toString()}` : '';

    const raw = await gatewayClient.get<{ items: CatalogCertification[]; total: number; page: number; limit: number }>(
      `/products/certifications/catalog${query}`,
    );

    return {
      data: {
        items:      raw.items ?? [],
        total:      raw.total ?? 0,
        page:       raw.page  ?? 1,
        limit:      raw.limit ?? 20,
        totalPages: Math.ceil((raw.total ?? 0) / (raw.limit ?? 20)),
      },
      status: 200,
    };
  } catch (error) {
    return handleError(error, 'getCertificationsCatalog');
  }
}

/**
 * Añade una certificación a un producto.
 * - Cert de catálogo: enviar certificationId
 * - Cert manual: omitir certificationId, enviar name + issuingBody
 * Ruta backend: POST /products/:id/certifications
 */
export async function addProductCertification(
  productId: string,
  data: {
    certificationId?: string;
    name?: string;
    issuingBody?: string;
    certificateNumber?: string;
    issueDate?: string;
    expiryDate?: string;
    documentIds?: string[];
    source?: 'CATALOG' | 'MANUAL';
  },
): Promise<ApiResponse<{ certificationId: string }>> {
  try {
    const raw = await gatewayClient.post<{ certificationId: string }>(
      `/products/${productId}/certifications`,
      data,
    );
    return { data: raw, status: 201 };
  } catch (error) {
    return handleError(error, 'addProductCertification');
  }
}

/**
 * Elimina una certificación de un producto.
 * Ruta backend: DELETE /products/:id/certifications/:certificationId
 */
export async function removeProductCertification(
  productId: string,
  certificationId: string,
): Promise<ApiResponse<null>> {
  try {
    await gatewayClient.delete(`/products/${productId}/certifications/${certificationId}`);
    return { status: 200, data: null };
  } catch (error) {
    return handleError(error, 'removeProductCertification');
  }
}

/**
 * Actualiza los datos específicos del producto de una certificación ya asignada.
 * (certificateNumber, issueDate, expiryDate, documentIds)
 * Ruta backend: PATCH /products/:id/certifications/:certificationId
 */
export async function updateProductCertification(
  productId: string,
  certificationId: string,
  data: {
    certificateNumber?: string;
    issueDate?: string;
    expiryDate?: string;
    documentIds?: string[];
  },
): Promise<ApiResponse<{ certificationId: string }>> {
  try {
    const raw = await gatewayClient.patch<{ certificationId: string }>(
      `/products/${productId}/certifications/${certificationId}`,
      data,
    );
    return { data: raw, status: 200 };
  } catch (error) {
    return handleError(error, 'updateProductCertification');
  }
}

// ─────────────────────────────────────────────────────────────────────────
// FLASH DEALS (Ofertas Flash)
// ─────────────────────────────────────────────────────────────────────────

/**
 * Crea una nueva oferta flash para un producto.
 * Ruta backend: POST /products/:id/flash-deal
 */
export async function createFlashDeal(
  productId: string,
  data: {
    discountType: string;
    discountValue: number;
    startsAt: string;
    endsAt: string;
    /** Confirma el reemplazo: desactiva los `priceTiers` de Volumen activos y crea esta Flash. */
    replaceActiveOffer?: boolean;
  },
): Promise<ApiResponse<FlashDeal>> {
  try {
    // El gateway reenvía el cuerpo del microservicio sin desenvolver
    // { success, data } — hay que extraer .data aquí explícitamente.
    const raw = await gatewayClient.post<{ success: boolean; data: FlashDeal }>(
      `/products/${productId}/flash-deal`,
      data,
    );
    return { data: raw.data, status: 201 };
  } catch (error) {
    return handleError(error, 'createFlashDeal');
  }
}

/**
 * Actualiza una oferta flash existente de un producto.
 * Ruta backend: PATCH /products/:id/flash-deal/:dealId
 */
export async function updateFlashDeal(
  productId: string,
  dealId: string,
  data: {
    discountType?: string;
    discountValue?: number;
    startsAt?: string;
    endsAt?: string;
  },
): Promise<ApiResponse<FlashDeal>> {
  try {
    const raw = await gatewayClient.patch<{ success: boolean; data: FlashDeal }>(
      `/products/${productId}/flash-deal/${dealId}`,
      data,
    );
    return { data: raw.data, status: 200 };
  } catch (error) {
    return handleError(error, 'updateFlashDeal');
  }
}

/**
 * Cancela una oferta flash de un producto (soft delete: isActive = false).
 * Ruta backend: DELETE /products/:id/flash-deal/:dealId
 */
export async function cancelFlashDeal(
  productId: string,
  dealId: string,
): Promise<ApiResponse<null>> {
  try {
    await gatewayClient.delete(`/products/${productId}/flash-deal/${dealId}`);
    return { status: 204, data: null };
  } catch (error) {
    return handleError(error, 'cancelFlashDeal');
  }
}


/**
 * Cambia el estado de un producto del productor autenticado.
 * Transiciones permitidas: DRAFT ↔ PENDING_APPROVAL.
 * Ruta backend: PATCH /products/:id/status
 */
export async function updateProductStatus(
  productId: string,
  status: 'DRAFT' | 'PENDING_APPROVAL',
): Promise<ApiResponse<{ id: string; status: string }>> {
  try {
    const raw = await gatewayClient.patch<{ id: string; status: string }>(
      `/products/${productId}/status`,
      { status },
    );
    return { data: raw, status: 200 };
  } catch (error) {
    return handleError(error, 'updateProductStatus');
  }
}

/**
 * Envía un producto borrador a revisión (DRAFT → PENDING_APPROVAL).
 * A diferencia de `updateProductStatus`, este endpoint dedicado valida los
 * requisitos mínimos de publicación en el servidor (fuente única de verdad,
 * petición del humano, 2026-10-26) y el gate de perfil del productor
 * (ADR-007) -- es la acción real que debe disparar el botón "Publicar" del
 * wizard, nunca `status` embebido en un guardado ordinario (`updateProduct`).
 * Ruta backend: PATCH /products/:id/submit
 */
export async function submitProductForReview(
  productId: string,
): Promise<ApiResponse<{ id: string; status: string }>> {
  try {
    const raw = await gatewayClient.patch<{ id: string; status: string }>(
      `/products/${productId}/submit`,
      {},
    );
    return { data: raw, status: 200 };
  } catch (error) {
    return handleError(error, 'submitProductForReview');
  }
}

export type PublicationRequirementStepId = 'basic' | 'images' | 'pricing' | 'nutritional';

export interface PublicationRequirement {
  id: string;
  stepId: PublicationRequirementStepId;
  message: string;
}

export interface PublicationStatus {
  canPublish: boolean;
  missing: PublicationRequirement[];
  /** Motivo por el que el servidor rechazaría el envío a revisión pese a tener todos los campos (actividad declarada, establecimiento autorizado, datos de cosmética); se corrige en Verificación. */
  restriction?: string | null;
  /** Si la lista de ingredientes es obligatoria para este producto (no en aguas ni productos de un solo ingrediente). */
  ingredientsRequired?: boolean;
  /** Si la tabla nutricional es opcional (aguas, anexo V del Reglamento 1169/2011, edulcorantes de mesa). */
  nutritionTableExempt?: boolean;
  /** Si la información alimentaria (nutricional, ingredientes, conservación) aplica: no en cosmética. */
  foodInfoApplies?: boolean;
}

/**
 * Requisitos mínimos de publicación pendientes para el producto, con el
 * paso del wizard que corrige cada uno -- fuente única de verdad consultada
 * para pintar el checklist "Requisitos para publicar" y habilitar/
 * deshabilitar el botón "Publicar" desde cualquier paso (petición del
 * humano, 2026-10-26). Ruta backend: GET /products/:id/publication-status
 */
export async function getPublicationStatus(
  productId: string,
): Promise<ApiResponse<PublicationStatus>> {
  try {
    const raw = await gatewayClient.get<PublicationStatus>(
      `/products/${productId}/publication-status`,
    );
    return { data: raw, status: 200 };
  } catch (error) {
    return handleError(error, 'getPublicationStatus');
  }
}

/**
 * Datos que la validación de IA (o un administrador al revertir) ha marcado
 * como incorrectos y el productor debe corregir antes de reenviar el producto.
 * `null` si no hay nada pendiente. Ruta backend: GET /products/:id/ai-feedback
 */
export interface AiFeedback {
  kind: 'NEEDS_CORRECTION' | 'REVERTED' | 'PARTIAL';
  /** `field: 'mainImage'` = foto principal bloqueada; `imageUrl` es la foto rechazada. */
  problems: Array<{
    field: string;
    message: string;
    imageUrl?: string;
    suggestedValues?: string[];
    unrelated?: boolean;
    /** Texto corregido que propone la IA para un campo del productor (origen, método…); se aplica con un clic. */
    suggestedFix?: { field: string; corrected: string };
  }>;
  attempt: number;
  createdAt: string;
  /** Un administrador revisó la foto rechazada y la dio por correcta: basta con volver a enviar el producto. */
  photoApproved?: boolean;
}

export async function getAiFeedback(
  productId: string,
): Promise<ApiResponse<AiFeedback | null>> {
  try {
    const raw = await gatewayClient.get<AiFeedback | null>(
      `/products/${productId}/ai-feedback`,
    );
    return { data: raw ?? null, status: 200 };
  } catch (error) {
    return handleError(error, 'getAiFeedback');
  }
}

// ─── OFERTAS FLASH AGREGADAS ──────────────────────────────────────────────────

/**
 * Obtiene todas las ofertas flash del productor autenticado con filtrado por estado.
 * Ruta backend: GET /products/producer/flash-deals
 */
export async function fetchMyFlashDeals(params?: {
  status?: 'active' | 'scheduled' | 'finished' | 'cancelled';
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ data: FlashDealWithProduct[]; total: number; page: number; limit: number }>> {
  try {
    const query: Record<string, string | number | undefined> = {
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
    };

    if (params?.status) {
      query.status = params.status;
    }

    const raw = await gatewayClient.get<{
      data: FlashDealWithProduct[];
      total: number;
      page: number;
      limit: number;
    }>('/products/producer/flash-deals', {
      params: query as Record<string, string | number | boolean | undefined | null>,
    });

    return {
      data: raw,
      status: 200,
    };
  } catch (error) {
    return handleError(error, 'fetchMyFlashDeals');
  }
}

// ─────────────────────────────────────────────────────────────────────────
// OFERTAS POR CANTIDAD (QuantityOffer / PriceTier — gestión granular)
// ─────────────────────────────────────────────────────────────────────────

/**
 * Crea un nuevo tier de precio por cantidad para un producto.
 * Ruta backend: POST /products/:id/price-tier
 */
export async function createQuantityOffer(
  productId: string,
  data: {
    minQuantity: number;
    maxQuantity?: number;
    type: 'FIXED' | 'PERCENTAGE' | 'BUNDLE';
    value?: number;
    buyQuantity?: number;
    payQuantity?: number;
    label?: string;
    /** Confirma el reemplazo: desactiva la oferta Flash activa/programada y crea este tier. */
    replaceActiveFlashDeal?: boolean;
  },
): Promise<ApiResponse<QuantityOffer>> {
  try {
    const raw = await gatewayClient.post<{ success: boolean; data: QuantityOffer }>(
      `/products/${productId}/price-tier`,
      data,
    );
    return { data: raw.data, status: 201 };
  } catch (error) {
    return handleError(error, 'createQuantityOffer');
  }
}

/**
 * Actualiza un tier de precio por cantidad existente de un producto.
 * Ruta backend: PATCH /products/:id/price-tier/:tierId
 */
export async function updateQuantityOffer(
  productId: string,
  tierId: string,
  data: {
    minQuantity?: number;
    maxQuantity?: number;
    type?: 'FIXED' | 'PERCENTAGE' | 'BUNDLE';
    value?: number;
    buyQuantity?: number;
    payQuantity?: number;
    label?: string;
  },
): Promise<ApiResponse<QuantityOffer>> {
  try {
    const raw = await gatewayClient.patch<{ success: boolean; data: QuantityOffer }>(
      `/products/${productId}/price-tier/${tierId}`,
      data,
    );
    return { data: raw.data, status: 200 };
  } catch (error) {
    return handleError(error, 'updateQuantityOffer');
  }
}

/**
 * Desactiva un tier de precio por cantidad de un producto (soft delete: isActive = false).
 * Ruta backend: DELETE /products/:id/price-tier/:tierId
 */
export async function deleteQuantityOffer(
  productId: string,
  tierId: string,
): Promise<ApiResponse<null>> {
  try {
    await gatewayClient.delete(`/products/${productId}/price-tier/${tierId}`);
    return { status: 204, data: null };
  } catch (error) {
    return handleError(error, 'deleteQuantityOffer');
  }
}

/**
 * Obtiene todos los tiers de precio por cantidad del productor autenticado.
 * Ruta backend: GET /products/producer/price-tiers
 */
export async function fetchMyQuantityOffers(params?: {
  status?: 'active' | 'inactive';
  page?: number;
  limit?: number;
}): Promise<ApiResponse<{ data: QuantityOfferWithProduct[]; total: number; page: number; limit: number }>> {
  try {
    const query: Record<string, string | number | undefined> = {
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
    };

    if (params?.status) {
      query.status = params.status;
    }

    const raw = await gatewayClient.get<{
      data: QuantityOfferWithProduct[];
      total: number;
      page: number;
      limit: number;
    }>('/products/producer/price-tiers', {
      params: query as Record<string, string | number | boolean | undefined | null>,
    });

    return {
      data: raw,
      status: 200,
    };
  } catch (error) {
    return handleError(error, 'fetchMyQuantityOffers');
  }
}

// ─────────────────────────────────────────────────────────────────────────
// VARIANTES DE PRODUCTO (estilo Shopify — solo modelo + edición en dashboard
// por ahora, sin conectar al checkout/carrito)
// ─────────────────────────────────────────────────────────────────────────

/**
 * Reemplaza el conjunto completo de opciones de variante de un producto.
 * Ruta backend: PUT /products/:id/options
 */
export async function syncProductOptions(
  productId: string,
  options: Array<{ name: string; values: string[] }>,
): Promise<ApiResponse<ProductOption[]>> {
  try {
    const raw = await gatewayClient.put<{ success: boolean; data: ProductOption[] }>(
      `/products/${productId}/options`,
      { options },
    );
    return { data: raw.data, status: 200 };
  } catch (error) {
    return handleError(error, 'syncProductOptions');
  }
}

/**
 * Sincroniza el listado completo de variantes de un producto (upsert por id
 * + borrado de las que ya no aparecen) en una sola llamada.
 * Ruta backend: PUT /products/:id/variants
 */
export async function syncProductVariants(
  productId: string,
  variants: Array<{
    id?: string;
    option1Value?: string;
    option2Value?: string;
    option3Value?: string;
    barcode?: string;
    price?: number;
    compareAtPrice?: number;
    stock?: number;
    /** Solo productos a granel: precio de la preparación por kg o litro, en céntimos. */
    pricePerKgCents?: number;
    /** Solo productos a granel: stock de la preparación en gramos o mililitros. */
    stockBaseUnits?: number;
    trackInventory?: boolean;
    /** Peso de ESTA variante con embalaje, para envío. */
    weight?: number;
    weightUnit?: 'kg' | 'g';
  }>,
): Promise<ApiResponse<ProductVariant[]>> {
  try {
    const raw = await gatewayClient.put<{ success: boolean; data: ProductVariant[] }>(
      `/products/${productId}/variants`,
      { variants },
    );
    return { data: raw.data, status: 200 };
  } catch (error) {
    return handleError(error, 'syncProductVariants');
  }
}
