/**
 * @page ProductoDetallePage
 * @description Página de detalle de producto — estilo dashboard Origen.
 */
'use client';

import { parseNetContentFix, formatNetContent } from '@/lib/net-content-fix';
import { ProductRejectionNotice } from '@/app/dashboard/products/components/ProductRejectionNotice';
import { AssistantResultCard } from '@/app/dashboard/products/components/AssistantResultCard';
import { ProductStatusBadge, isHiddenFromStore } from '@/app/dashboard/products/components/ProductStatusBadge';
import { ListingQualityCard } from '@/app/dashboard/products/components/ListingQualityCard';
import { ProductImprovementCard } from '@/app/dashboard/products/components/ProductImprovementCard';
import { getListingQuality } from '@/lib/products/listing-quality';
import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { useHideBottomTabBar } from '@/hooks/useHideBottomTabBar';

import {
  Button, Badge, StatusBadge,
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle,
  Sheet, SheetContent, SheetHeader, SheetTitle,
  ActionBar,
  toast,
  ProductImage as ProductImg,
  MobilePullRefresh,
  PageLoader,
  PageError,
  Alert,
  AlertTitle,
  AlertDescription,
  appShellPaddingClass,
  NAV_HEIGHT_MOBILE_DASHBOARD,
} from '@arcediano/ux-library';

import { PageHeader } from '../../components/PageHeader';
import { MoveToDraftConfirmDialog } from '../components/ProductDialogs/MoveToDraftConfirmDialog';

import {
  Package, Trash2, DollarSign, Tag, CheckCircle,
  AlertCircle, FileText, Award, Leaf, FlaskConical, Droplet, Milk,
  Info, AlertTriangle, Wheat, Bean, Nut, Egg, Fish,
  Shell, Sprout, Edit, ChevronDown, Thermometer, Archive,
  PauseCircle, Send,
} from 'lucide-react';

import { type Product, type NutritionalInfo, defaultNutritionalInfo } from '@/types/product';
import { fetchProductById, deleteProduct, updateProduct, getPublicationStatus, type PublicationStatus } from '@/lib/api/products';
import { AiFeedbackNotice, AiFeedbackNoticeSkeleton } from '../components/AiFeedbackNotice';
import { PublicationBlockersList } from '../components/PublicationBlockersList';
import { swapMainImage } from '@/lib/products/swap-main-image';
import { useAiFeedbackState } from '@/hooks/useAiFeedback';
import { sanitizeHtml, ensureRichTextHtml } from '@/lib/html-sanitizer';
import { formatFieldsInSentence } from '@/lib/constants/sensitiveFields';
import { AUTONOMOUS_COMMUNITY_NAMES } from '@/lib/constants/autonomous-community';
import { formatProductQuantity } from '@/lib/products/quantity-format';

// ============================================================================
// ANIMACIONES
// ============================================================================

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { type: 'spring' as const, stiffness: 300, damping: 28, delay: i * 0.07 },
  }),
};

// ============================================================================
// HELPERS
// ============================================================================

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex justify-between items-start gap-4 py-2.5 border-b border-border-subtle last:border-0">
      <span className="text-xs text-text-subtle shrink-0">{label}</span>
      <span className="text-xs font-semibold text-origen-bosque text-right">{value}</span>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold text-text-subtle uppercase tracking-wider mb-3">
      {children}
    </p>
  );
}

// Acordeón — estilo onboarding
function SectionAccordion({
  title, icon: Icon, defaultOpen = false, children, index = 0,
}: {
  title: string;
  icon: React.ElementType;
  defaultOpen?: boolean;
  children: React.ReactNode;
  index?: number;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <motion.div
      custom={index}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      className="rounded-[28px] border border-border bg-surface-alt shadow-subtle overflow-hidden"
    >
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-surface-alt/50 transition-colors"
        aria-expanded={open}
      >
        <div className="w-9 h-9 rounded-xl bg-linear-to-br from-origen-pradera/15 to-origen-hoja/15 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-hoja-tinta" />
        </div>
        <span className="flex-1 text-sm font-semibold text-origen-bosque">{title}</span>
        <ChevronDown className={cn('w-4 h-4 text-text-subtle transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div className="px-5 pb-5 pt-1 border-t border-border-subtle">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ============================================================================
// SECCIONES DE CONTENIDO
// ============================================================================

function DescripcionSection({ product }: { product: Product }) {
  return (
    <div className="space-y-3 pt-3">
      {product.fullDescription && (
        <div
          className="text-sm text-foreground leading-relaxed prose prose-sm max-w-none [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:mb-3 [&_ol]:mb-3 [&_li]:ml-4 [&_blockquote]:italic [&_blockquote]:text-text-subtle"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(ensureRichTextHtml(product.fullDescription)) }}
        />
      )}
    </div>
  );
}

function NutricionalSection({ info }: { info: NonNullable<Product['nutritionalInfo']> }) {
  const allergenIcons: Record<string, React.ElementType> = {
    Gluten: Wheat, Crustaceos: Shell, Huevos: Egg, Pescado: Fish,
    Cacahuetes: Nut, Soja: Bean, Sulfitos: Droplet, Lacteos: Milk, Sesamo: Sprout,
  };
  const dietary = [
    { key: 'isGlutenFree', label: 'Sin gluten' },
    { key: 'isLactoseFree', label: 'Sin lactosa' },
    { key: 'isVegan', label: 'Vegano' },
    { key: 'isVegetarian', label: 'Vegetariano' },
    { key: 'isNutFree', label: 'Sin frutos secos' },
  ] as const;
  const active = dietary.filter(f => info[f.key]);

  return (
    <div className="space-y-4 pt-3">
      <div>
        <SectionLabel>Por {info.servingSize}</SectionLabel>
        <div className="grid grid-cols-2 gap-x-6">
          {info.calories != null && <InfoRow label="Calorías" value={`${info.calories} kcal`} />}
          {info.protein != null && <InfoRow label="Proteínas" value={`${info.protein} g`} />}
          {info.totalFat != null && <InfoRow label="Grasas" value={`${info.totalFat} g`} />}
          {info.carbohydrates != null && <InfoRow label="Hidratos" value={`${info.carbohydrates} g`} />}
          {info.sugars != null && <InfoRow label="Azúcares" value={`${info.sugars} g`} />}
          {info.dietaryFiber != null && <InfoRow label="Fibra" value={`${info.dietaryFiber} g`} />}
          {info.sodium != null && <InfoRow label="Sodio" value={`${info.sodium} mg`} />}
        </div>
      </div>
      {active.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {active.map(f => (
            <Badge key={f.key} variant="leaf" size="sm">
              <CheckCircle className="w-3 h-3 mr-1" />{f.label}
            </Badge>
          ))}
        </div>
      )}
      {info.allergens.length > 0 && (
        <div>
          <SectionLabel>Alérgenos</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {info.allergens.map(a => {
              const Icon = allergenIcons[a] || AlertCircle;
              return (
                <span key={a} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-feedback-danger-subtle border border-feedback-danger/20 text-feedback-danger-text text-xs font-medium">
                  <Icon className="w-3 h-3" />{a}
                </span>
              );
            })}
          </div>
        </div>
      )}
      {info.storageInstructions && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-origen-pastel/40 border border-origen-pradera/15 p-3.5">
          <Thermometer className="w-4 h-4 text-origen-pino mt-0.5 shrink-0" />
          <p className="text-xs text-origen-bosque leading-relaxed">{info.storageInstructions}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Etiqueta de origen para la fila "Origen" (hallazgo del humano, 2026-11-05):
 * el párrafo libre que redacta la IA en `productionInfo.origin` es
 * demasiado largo para una fila de datos -- solo hace falta comunidad y
 * enclave/municipio, mismo criterio ya usado en origen-web
 * (`buildOriginLabel`, `product-detail-view-model.ts`): "{enclave}, {comunidad}",
 * con el enclave (texto libre del productor) capitalizado en su primera
 * letra sin tocar el resto (los nombres de comunidad ya vienen bien
 * capitalizados en `AUTONOMOUS_COMMUNITY_NAMES`).
 */
function buildOriginLabel(originRegion?: string, originLocality?: string): string | undefined {
  const region = originRegion && originRegion in AUTONOMOUS_COMMUNITY_NAMES
    ? AUTONOMOUS_COMMUNITY_NAMES[originRegion as keyof typeof AUTONOMOUS_COMMUNITY_NAMES]
    : undefined;
  const locality = originLocality?.trim()
    ? originLocality.trim().charAt(0).toUpperCase() + originLocality.trim().slice(1)
    : undefined;
  if (locality && region) return `${locality}, ${region}`;
  return locality || region;
}

function ProduccionSection({ info, originRegion, originLocality, formatDate }: {
  info: NonNullable<Product['productionInfo']>;
  originRegion?: string;
  originLocality?: string;
  formatDate: (d?: Date | string | null) => string;
}) {
  return (
    <div className="space-y-6 pt-3">
      {/* Historia del productor */}
      {info.story && (
        <div className="border-l-2 border-origen-pradera/30 pl-4">
          <h4 className="text-xs font-semibold text-text-subtle uppercase tracking-wide mb-2">Historia</h4>
          <div
            className="text-sm text-text-default leading-relaxed prose prose-sm max-w-none [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:mb-3 [&_ol]:mb-3 [&_li]:ml-4 [&_blockquote]:italic [&_blockquote]:text-text-subtle"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(ensureRichTextHtml(info.story)) }}
          />
        </div>
      )}

      {/* Proceso artesanal */}
      {info.artisanProcess && (
        <div className="border-l-2 border-origen-pradera/30 pl-4">
          <h4 className="text-xs font-semibold text-text-subtle uppercase tracking-wide mb-2">Proceso artesanal</h4>
          <div
            className="text-sm text-text-default leading-relaxed prose prose-sm max-w-none [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:mb-3 [&_ol]:mb-3 [&_li]:ml-4 [&_blockquote]:italic [&_blockquote]:text-text-subtle"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(ensureRichTextHtml(info.artisanProcess)) }}
          />
        </div>
      )}

      {/* Método de producción */}
      {info.productionMethod && (
        <div className="border-l-2 border-origen-pradera/30 pl-4">
          <h4 className="text-xs font-semibold text-text-subtle uppercase tracking-wide mb-2">Método de producción</h4>
          <div
            className="text-sm text-text-default leading-relaxed prose prose-sm max-w-none [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:mb-3 [&_ol]:mb-3 [&_li]:ml-4 [&_blockquote]:italic [&_blockquote]:text-text-subtle"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(ensureRichTextHtml(info.productionMethod)) }}
          />
        </div>
      )}

      {/* Información general */}
      <div>
        <InfoRow label="Productor" value={info.farmName} />
        <InfoRow label="Origen" value={buildOriginLabel(originRegion, originLocality) ?? info.origin} />
        <InfoRow label="Lote" value={info.batchNumber} />
        <InfoRow label="Cosecha" value={info.harvestDate ? formatDate(info.harvestDate) : undefined} />
        <InfoRow label="Caducidad" value={info.expiryDate ? formatDate(info.expiryDate) : undefined} />
      </div>

      {info.practices?.length > 0 && (
        <div>
          <SectionLabel>Prácticas sostenibles</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {info.practices.map(p => (
              <Badge key={p} variant="leaf" size="sm"><Leaf className="w-3 h-3 mr-1" />{p}</Badge>
            ))}
          </div>
        </div>
      )}
      {info.sustainabilityInfo && (
        <p className="text-xs text-text-subtle leading-relaxed pt-1">{info.sustainabilityInfo}</p>
      )}
    </div>
  );
}

function PreciosSection({ product, formatCurrency, hasDiscount, discountPct }: {
  product: Product;
  formatCurrency: (v?: number | null) => string;
  hasDiscount: boolean;
  discountPct: number;
}) {
  return (
    <div className="space-y-4 pt-3">
      <div>
        <InfoRow label="Precio de venta" value={
          <span className="text-sm font-bold text-origen-bosque">
            {formatCurrency(product.basePrice)}{product.saleMode === 'WEIGHT' ? '/kg' : ''}
          </span>
        } />
        {product.comparePrice && (
          <InfoRow
            label="Precio sin descuento"
            value={`${formatCurrency(product.comparePrice)}${product.saleMode === 'WEIGHT' ? '/kg' : ''}`}
          />
        )}
        {hasDiscount && (
          <InfoRow label="Descuento" value={
            <span className="text-origen-hoja font-semibold">−{discountPct}%</span>
          } />
        )}
      </div>
      {product.priceTiers?.length > 0 && (
        <div>
          <SectionLabel>Precios por volumen</SectionLabel>
          <div className="space-y-2">
            {product.priceTiers.map(tier => (
              <div key={tier.id} className="flex justify-between items-center py-2.5 border-b border-border-subtle last:border-0">
                <span className="text-xs text-text-subtle">
                  {tier.minQuantity}{tier.maxQuantity ? `–${tier.maxQuantity}` : '+'} uds.
                </span>
                <span className="text-xs font-semibold text-origen-bosque">
                  {tier.type === 'percentage' ? `−${tier.value}%` : formatCurrency(tier.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function InventarioSection({ product }: { product: Product }) {
  const stock = product.stock ?? 0;
  const threshold = product.lowStockThreshold ?? 5;
  const stockColor = stock === 0
    ? 'text-feedback-danger'
    : stock <= threshold ? 'text-amber-600' : 'text-origen-hoja';

  return (
    <div className="space-y-4 pt-3">
      <div>
        <InfoRow label="SKU" value={<span className="font-mono">{product.sku}</span>} />
        {product.barcode && (
          <InfoRow label="Código de barras" value={<span className="font-mono">{product.barcode}</span>} />
        )}
        <InfoRow label="Stock actual" value={
          <span className={cn('font-bold', stockColor)}>{formatProductQuantity(stock, product.saleMode)}</span>
        } />
        <InfoRow label="Alerta stock bajo" value={formatProductQuantity(threshold, product.saleMode)} />
        <InfoRow label="Control de inventario" value={product.trackInventory ? 'Activo' : 'No'} />
        <InfoRow label="Pedidos sin stock" value={product.allowBackorders ? 'Permitidos' : 'No permitidos'} />
      </div>
      {(product.weight || product.dimensions) && (
        <div className="pt-3 border-t border-border-subtle">
          <SectionLabel>Logística</SectionLabel>
          {product.weight && (
            <InfoRow label="Peso" value={`${product.weight} ${product.weightUnit || 'kg'}`} />
          )}
          {product.dimensions && (
            <InfoRow
              label="Dimensiones"
              value={`${product.dimensions.length ?? 0}×${product.dimensions.width ?? 0}×${product.dimensions.height ?? 0} cm`}
            />
          )}
          {product.shippingClass && (
            <InfoRow label="Clase de envío" value={product.shippingClass} />
          )}
        </div>
      )}
    </div>
  );
}

function AtributosSection({ product }: { product: Product }) {
  const visible = product.attributes.filter(a => a.visible);
  if (!visible.length) {
    return (
      <div className="pt-3 py-6 text-center">
        <p className="text-sm text-text-subtle">Sin atributos definidos</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2.5 pt-3">
      {visible.map(attr => (
        <div key={attr.id} className="p-3 rounded-xl bg-origen-crema/30">
          <p className="text-xs font-semibold text-text-subtle uppercase tracking-wider mb-1">{attr.name}</p>
          <p className="text-sm font-semibold text-origen-bosque truncate">
            {attr.type === 'boolean' ? (attr.value ? 'Sí' : 'No') : String(attr.value)}
            {attr.unit && attr.type !== 'boolean' ? ` ${attr.unit}` : ''}
          </p>
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// TARJETA DE ESTADO Y VISIBILIDAD
// ============================================================================

function StatusCard({
  product, onStatusChange, isUpdating, onRequestDraftConfirm,
}: {
  product: Product;
  onStatusChange: (s: Product['status']) => Promise<void>;
  isUpdating: boolean;
  /** "Mover a borrador" (ACTIVE/INACTIVE → DRAFT) es la única transición sin
   * aviso previo pese a ser la de mayor impacto: el producto desaparece de
   * la tienda y hay que volver a pasar por revisión completa para
   * publicarse de nuevo. "Retirar de revisión" también usa `to: 'draft'`
   * pero desde PENDING_APPROVAL (el producto nunca llegó a estar visible),
   * así que no necesita este aviso.
   * El diálogo de confirmación vive en el componente padre (no aquí dentro)
   * porque en la variante móvil StatusCard se renderiza dentro del Sheet
   * "Gestionar producto" -- si el diálogo también viviera ahí, cerrar el
   * sheet lo desmontaría a él también antes de que llegara a mostrarse. */
  onRequestDraftConfirm: () => void;
}) {
  const isDraft           = product.status === 'draft';
  const isActive          = product.status === 'active';
  const isInactive        = product.status === 'inactive';
  const isPendingApproval = product.status === 'pending_approval';

  // Completitud del producto (hallazgo del humano, 2026-11-06): este
  // componente comprobaba solo 4 campos propios (nombre/categoría,
  // imágenes, precio, SKU) -- "información básica completa" según este
  // chequeo no coincidía con los criterios REALES que exige el backend al
  // enviar a revisión (ProductsService.updateStatus → getModerationCriteriaErrors),
  // que además exige descripción ≥100 caracteres, stock > 0 e información
  // nutricional. El resultado: la tarjeta decía "Toda la información está
  // completa" y dejaba pulsar "Enviar a revisión" en productos que el
  // propio backend iba a rechazar con un 400. Se sustituye por
  // GET /products/:id/publication-status, la misma fuente única de verdad
  // que ya usa el wizard de creación/edición (PublicationRequirementsChecklist).
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus | null>(null);
  useEffect(() => {
    if (!isDraft) { setPublicationStatus(null); return; }
    let active = true;
    getPublicationStatus(product.id).then((res) => {
      if (active && res.data) setPublicationStatus(res.data);
    });
    return () => { active = false; };
  }, [product.id, isDraft, product.status, product.stock, product.basePrice]);

  const missingFields = publicationStatus?.missing.map((m) => m.message) ?? [];
  // Mientras no se ha confirmado el estado real con el servidor, nunca se
  // asume "completo": evita el falso positivo que motivó este cambio.
  const isComplete = publicationStatus?.canPublish === true;
  const isCheckingCompleteness = isDraft && publicationStatus === null;

  // Enviar a revisión: solo aplica a un borrador completo en su primera
  // publicación. Un producto INACTIVE ya no pasa por aquí -- reactivar
  // siempre está disponible (ver canReactivateDirectly) y cualquier cambio
  // sensible hecho mientras estaba pausado ya quedó registrado como
  // ProductPendingRevision por el propio backend al guardar, sin necesidad
  // de una acción manual de "enviar a revisión" aparte.
  const canSubmitForReview = isDraft && isComplete;

  // Reactivación directa: siempre disponible desde INACTIVE. El backend
  // conserva la última versión aprobada intacta (ver hasPendingRevision más
  // abajo) aunque haya cambios sensibles pendientes de revisar -- ya no hace
  // falta pasar por una revisión completa del producto para reactivarlo.
  const canReactivateDirectly = isInactive;

  const transitions = [
    // Volver a activar directamente (INACTIVE → ACTIVE, siempre disponible -- ver canReactivateDirectly)
    { to: 'active'           as const, label: 'Volver a activar',     icon: CheckCircle, variant: 'primary'   as const, show: canReactivateDirectly },
    // Enviar a revisión (borrador completo, primera publicación → PENDING_APPROVAL)
    { to: 'pending_approval' as const, label: 'Enviar a revisión',    icon: Send,        variant: 'primary'   as const, show: canSubmitForReview },
    // Retirar de revisión (PENDING_APPROVAL → DRAFT)
    { to: 'draft'            as const, label: 'Retirar de revisión',  icon: FileText,    variant: 'ghost'     as const, show: isPendingApproval },
    // Pausar producto activo (ACTIVE → INACTIVE)
    { to: 'inactive'         as const, label: 'Pausar producto',      icon: PauseCircle, variant: 'secondary' as const, show: isActive },
    // Mover a borrador para editar (ACTIVE o INACTIVE → DRAFT)
    { to: 'draft'            as const, label: 'Mover a borrador',     icon: FileText,    variant: 'ghost'     as const, show: isActive || isInactive },
  ].filter(t => t.show);

  return (
    <div className="rounded-[28px] border border-border bg-surface-alt shadow-subtle p-4 sm:p-5 space-y-4">
      <div>
        <SectionLabel>Estado y publicación</SectionLabel>
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-subtle">Estado actual</span>
          <ProductStatusBadge product={product} />
        </div>
      </div>

      {/* En revisión — informar al productor que no puede editar el estado */}
      {isPendingApproval && (
        (() => {
          const isFirstSubmission = !product.publishedAt;
          const fields = (product.lastReviewTriggerFields as string[]) || [];
          const camposFormateados = fields.length > 0 ? formatFieldsInSentence(fields) : null;

          if (isFirstSubmission) {
            // Caso a: Primera publicación
            return (
              <Alert variant="warning">
                <AlertTitle>Validando tu producto</AlertTitle>
                <AlertDescription>
                  Estamos revisando tu producto: suele tardar solo unos segundos. Si todo está
                  bien se publica al momento; si hay datos que corregir, te lo diremos aquí y
                  te lo notificaremos. Si no puede validarse automáticamente, lo revisará el
                  equipo de Origen.
                </AlertDescription>
              </Alert>
            );
          } else {
            // Caso b: Producto ya activo oculto por edición sensible
            return (
              <Alert variant="warning">
                <AlertTitle>Tu producto ha dejado de ser visible</AlertTitle>
                <AlertDescription>
                  Editaste {camposFormateados || 'información sensible'} y tu producto salió automáticamente del
                  catálogo público mientras el equipo de Origen revisa el cambio. El resto
                  de la información de tu producto sigue intacta; te notificaremos en
                  cuanto se apruebe.
                </AlertDescription>
              </Alert>
            );
          }
        })()
      )}

      {/* Comprobando con el servidor — nunca se asume "completo" sin confirmar */}
      {isCheckingCompleteness && (
        <div className="h-16 animate-pulse rounded-2xl bg-origen-pastel/40" aria-hidden="true" />
      )}

      {/* Borrador incompleto — explicar por qué no se puede publicar */}
      {isDraft && !isCheckingCompleteness && !isComplete && (
        <Alert variant="warning">
          <AlertTitle>No se puede enviar a revisión</AlertTitle>
          <AlertDescription className="space-y-2">
            {missingFields.length > 0 && (
              <p>
                Faltan datos obligatorios:{' '}
                <span className="font-medium">{missingFields.join(', ')}</span>.
              </p>
            )}
            {publicationStatus?.restriction && <p>{publicationStatus.restriction}</p>}
            <div className="flex flex-wrap gap-x-4">
              {missingFields.length > 0 && (
                <Link
                  href={`/dashboard/products/${product.id}/edit`}
                  className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold underline underline-offset-2"
                >
                  <Edit className="w-3 h-3" /> Completar producto
                </Link>
              )}
              {publicationStatus?.restriction && (
                <Link
                  href="/dashboard/profile/verification"
                  className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold underline underline-offset-2"
                >
                  Ir a Verificación →
                </Link>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Borrador completo — listo para enviar */}
      {isDraft && !isCheckingCompleteness && isComplete && (
        <Alert variant="success">
          <AlertTitle>Toda la información está completa</AlertTitle>
          <AlertDescription>
            Puedes enviarlo a revisión.
          </AlertDescription>
        </Alert>
      )}

      {/* Producto inactivo con una revisión sensible pendiente -- misma versión aprobada al reactivar */}
      {isInactive && product.hasPendingRevision && (
        <Alert variant="warning">
          <AlertTitle>Tienes cambios pendientes de revisión</AlertTitle>
          <AlertDescription>
            Editaste información sensible mientras el producto estaba pausado. Al reactivarlo
            se mostrará tu última versión aprobada; tus cambios recientes se aplicarán en cuanto
            el equipo de Origen los revise.
          </AlertDescription>
        </Alert>
      )}

      {/* Producto inactivo sin revisión pendiente -- reactivar directamente */}
      {isInactive && !product.hasPendingRevision && (
        <div className="rounded-2xl border border-origen-pradera/20 bg-origen-crema/40 p-3 flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-hoja-tinta shrink-0 mt-0.5" />
          <p className="text-xs text-origen-bosque leading-relaxed">
            El producto está inactivo. Puedes volver a activarlo directamente cuando quieras.
          </p>
        </div>
      )}

      {transitions.length > 0 && (
        <div className="flex flex-col gap-2">
          {transitions.map(t => {
            const isMoveToDraft = t.to === 'draft' && (isActive || isInactive);
            return (
              <Button
                key={t.to}
                variant={t.variant}
                size="sm"
                leftIcon={<t.icon className="w-4 h-4" />}
                onClick={() => (isMoveToDraft ? onRequestDraftConfirm() : onStatusChange(t.to))}
                disabled={isUpdating}
                loading={isUpdating}
                loadingText="Actualizando..."
                className={cn('justify-start', t.variant !== 'primary' && TINTED_BUTTON)}
              >
                {t.label}
              </Button>
            );
          })}
        </div>
      )}

    </div>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export default function ProductoDetallePage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const productId = params.id as string;

  // Oculta el BottomTabBar global — esta página siempre tiene ActionBar móvil
  useHideBottomTabBar();

  const [product, setProduct]           = useState<Product | null>(null);
  const [isLoading, setIsLoading]       = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [isUpdating, setIsUpdating]     = useState(false);
  const [isDeleting, setIsDeleting]     = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showStatusSheet, setShowStatusSheet]   = useState(false);
  const [confirmDraftOpen, setConfirmDraftOpen] = useState(false);
  /**
   * El asistente "Origen Assist" (formulario guiado, 2026-11-05) redirige aquí
   * con `?fromAssistant=1` al terminar. Se guarda en estado (no se lee
   * `searchParams` directamente en el JSX) para poder quitar el query param
   * al pulsar "Revisar más tarde" sin perder el resto de la página.
   */
  const [fromAssistant, setFromAssistant] = useState(false);
  // `?nutrition=`: de dónde salió la nutrición — `label` (etiqueta), `usda` (orientativa) o `none` (sin datos).
  const [nutritionSource, setNutritionSource] = useState<'label' | 'usda' | 'exempt' | 'none' | null>(null);
  // `?ai=skipped`: la IA no llegó a ejecutarse (sin créditos suficientes…), no se cobró y la ficha tiene solo los datos del productor.
  const [aiSkipped, setAiSkipped] = useState(false);

  useEffect(() => {
    if (searchParams.get('fromAssistant') === '1') setFromAssistant(true);
    if (searchParams.get('ai') === 'skipped') setAiSkipped(true);
    const source = searchParams.get('nutrition');
    if (source === 'label' || source === 'usda' || source === 'exempt' || source === 'none') setNutritionSource(source);
  }, [searchParams]);

  const dismissAssistantBanner = useCallback(() => {
    setFromAssistant(false);
    setNutritionSource(null);
    setAiSkipped(false);
    router.replace(`/dashboard/products/${productId}`);
  }, [router, productId]);

  const isFirstLoad = useRef(true);

  const loadProduct = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchProductById(productId);
      if (res.error) setError(res.error);
      else if (res.data) setProduct(res.data);
      else setError('Producto no encontrado');
    } catch {
      setError('Error al cargar el producto');
    } finally {
      setIsLoading(false);
      isFirstLoad.current = false;
    }
  }, [productId]);

  useEffect(() => { if (productId) loadProduct(); }, [productId, loadProduct]);

  // Validación de IA: problemas que el productor debe corregir (o reversión de un admin).
  const { feedback: aiFeedback, loading: aiFeedbackLoading } = useAiFeedbackState(
    productId,
    !!product && product.status !== 'pending_approval',
    product?.status,
  );

  // Requisitos de publicación pendientes del borrador (stock, precio, descripción…): se muestran
  // agrupados arriba, con la acción para arreglar cada uno a la vista.
  const [pageBlockers, setPageBlockers] = useState<PublicationStatus | null>(null);
  const draftStatus = product?.status;
  const draftStock = product?.stock;
  const draftPrice = product?.basePrice;
  useEffect(() => {
    if (draftStatus !== 'draft') { setPageBlockers(null); return; }
    let active = true;
    getPublicationStatus(productId).then((res) => {
      if (active && res.data) setPageBlockers(res.data);
    });
    return () => { active = false; };
  }, [productId, draftStatus, draftStock, draftPrice]);
  const pendingBlockers = pageBlockers?.missing ?? [];

  // Tras enviar a revisión la IA decide en segundos: un único refresco silencioso (sin
  // spinner ni polling) para reflejar el resultado (publicado o con problemas nuevos).
  const reviewing = product?.status === 'pending_approval';
  useEffect(() => {
    if (!reviewing) return;
    const timer = setTimeout(async () => {
      const res = await fetchProductById(productId);
      if (res.data) setProduct(res.data);
    }, 10_000);
    return () => clearTimeout(timer);
  }, [reviewing, productId]);

  /**
   * Tras aplicar el cambio propuesto por la IA, si era lo único que había que corregir y el borrador ya cumple lo
   * demás, se vuelve a enviar a revisión sin pedir otro clic (petición del humano, 2026-12-27). Con más de un aviso
   * se deja al productor, que aún tiene cosas pendientes.
   */
  const resubmitIfLastFix = async () => {
    if (product?.status !== 'draft' || aiFeedback?.problems.length !== 1 || pendingBlockers.length > 0) return;
    await handleStatusChange('pending_approval');
  };

  const handleStatusChange = async (newStatus: Product['status']) => {
    if (!product) return;
    setIsUpdating(true);
    try {
      const res = await updateProduct(product.id, { status: newStatus });
      if (res.error) toast({ title: 'Error', description: res.error, variant: 'error' });
      else if (res.data) {
        setProduct(res.data);
        const statusMessages: Partial<Record<Product['status'], string>> = {
          pending_approval: 'Enviado a revisión. Te notificaremos cuando sea aprobado.',
          inactive:         'Producto pausado y ocultado del marketplace.',
          draft:            'Movido a borrador. Puedes seguir editándolo.',
          active:           'Producto publicado.',
        };
        toast({ title: 'Estado actualizado', description: statusMessages[newStatus] ?? 'Estado actualizado.' });
      }
    } catch {
      toast({ title: 'Error', description: 'No se pudo actualizar.', variant: 'error' });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!product) return;
    setIsDeleting(true);
    try {
      const res = await deleteProduct(product.id);
      if (res.error) toast({ title: 'Error al eliminar', description: res.error, variant: 'error' });
      else {
        toast({ title: 'Producto eliminado', description: `"${product.name}" eliminado.` });
        router.push('/dashboard/products');
      }
    } catch {
      toast({ title: 'Error', description: 'No se pudo eliminar.', variant: 'error' });
    } finally {
      setIsDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  const formatDate = (date?: Date | string | null) => {
    if (!date) return 'No disponible';
    try {
      return new Date(date).toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return 'Fecha inválida';
    }
  };

  const formatCurrency = (value?: number | null) =>
    value == null ? '—' : `${value.toFixed(2).replace('.', ',')} €`;

  // ── Guards ──────────────────────────────────────────────────────────────────

  if (isFirstLoad.current && isLoading) return <PageLoader message="Cargando producto..." className="animate-fade-in" />;
  if (error || !product) return (
    <PageError title="Error al cargar" message={error || 'Producto no encontrado'} onRetry={loadProduct} />
  );

  // ── Datos derivados ─────────────────────────────────────────────────────────

  const hasDiscount = !!(product.comparePrice && product.basePrice && product.comparePrice > product.basePrice);
  const discountPct = hasDiscount
    ? Math.round(((product.comparePrice! - product.basePrice) / product.comparePrice!) * 100)
    : 0;
  const stock     = product.stock ?? 0;
  const threshold = product.lowStockThreshold ?? 5;
  const stockColor =
    stock === 0 ? 'text-feedback-danger' :
    stock <= threshold ? 'text-amber-600' : 'text-origen-hoja';

  const mainImage = product.mainImage ?? product.gallery?.[0];

  const sections = [
    {
      id: 'descripcion', label: 'Descripción', icon: FileText, show: true, defaultOpen: true,
      content: <DescripcionSection product={product} />,
    },
    {
      id: 'precios', label: 'Precios', icon: DollarSign, show: true,
      content: <PreciosSection product={product} formatCurrency={formatCurrency} hasDiscount={hasDiscount} discountPct={discountPct} />,
    },
    {
      id: 'inventario', label: 'Inventario', icon: Archive, show: true,
      content: <InventarioSection product={product} />,
    },
    {
      id: 'nutricional', label: 'Info nutricional', icon: FlaskConical, show: !!product.nutritionalInfo,
      content: product.nutritionalInfo ? <NutricionalSection info={product.nutritionalInfo} /> : null,
    },
    {
      id: 'produccion', label: 'Producción', icon: Leaf, show: !!product.productionInfo,
      content: product.productionInfo ? (
        <ProduccionSection
          info={product.productionInfo}
          originRegion={product.originRegion}
          originLocality={product.originLocality}
          formatDate={formatDate}
        />
      ) : null,
    },
    {
      id: 'atributos', label: 'Atributos', icon: Tag, show: product.attributes.length > 0,
      content: <AtributosSection product={product} />,
    },
  ].filter(s => s.show);

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <>
    <MobilePullRefresh onRefresh={loadProduct}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.3 } }}>

        {/* CABECERA */}
        <PageHeader
          title={product.name}
          description={`${product.categoryName || product.categoryId} · ${product.sku || 'Sin SKU'}`}
          badgeIcon={Package}
          badgeText={
            isHiddenFromStore(product)       ? 'Activo · oculto' :
            product.status === 'active'      ? 'Activo'    :
            product.status === 'inactive'    ? 'Inactivo'  :
            product.status === 'out_of_stock'? 'Sin stock' :
            product.status === 'pending_approval' ? 'Validando' : 'Borrador'
          }
          tooltip="Detalle del producto"
          tooltipDetailed="Consulta y gestiona toda la información de este producto: precio, stock, imágenes, certificaciones y estado de publicación."
          showBackButton
          onBack={() => router.back()}
          actions={
            <div className="hidden lg:flex items-center gap-2">
              <Link href={`/dashboard/products/${product.id}/edit`}>
                <Button variant="secondary" size="sm" leftIcon={<Edit className="w-4 h-4" />}>
                  Editar
                </Button>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<Trash2 className="w-4 h-4 text-feedback-danger" />}
                onClick={() => setShowDeleteDialog(true)}
                disabled={isDeleting}
                className="text-feedback-danger hover:bg-feedback-danger-subtle"
              >
                Eliminar
              </Button>
            </div>
          }
        />

        <div className={`container mx-auto px-4 sm:px-6 lg:px-8 pt-4 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 64)} lg:pb-10`}>
          <div>

            {/* ── Banner borrador — visible hasta que el producto esté activo ──
                Cuando viene de "Origen Assist" (?fromAssistant=1) se muestra
                el texto y los 2 botones del spec en vez del mensaje genérico
                de edición manual. Usa el componente Alert del design system
                (sección 8.4 de la guía de diseño) en vez de un div a mano:
                su layout `flex-col sm:flex-row` + `trailing` es el que ya
                apila icono+texto sobre las acciones en móvil (patrón
                existente en products/create/page.tsx) -- el div anterior no
                apilaba y dejaba texto y botones apretados en 2 columnas en
                pantallas estrechas (hallazgo del humano, 2026-11-05). */}
            {!aiFeedback && aiFeedbackLoading && product.aiCorrectionPending && <AiFeedbackNoticeSkeleton />}
            {aiFeedback && (
              <AiFeedbackNotice
                feedback={aiFeedback}
                productId={product.id}
                onPhotoRegenerated={async (photo) => {
                  // Guarda la foto generada como principal: aquí no hay formulario que la retenga.
                  const res = await updateProduct(product.id, swapMainImage(product, photo));
                  if (res.error) throw new Error(res.error);
                  if (res.data) setProduct(res.data);
                }}
                // Solo un borrador se reenvía a revisión; en un producto publicado el cambio entra solo.
                onUploadPhoto={async (file, url) => {
                  // La imagen se sube al guardar (updateProduct la sube y devuelve la URL definitiva).
                  const { gallery } = swapMainImage(product, { key: `temp-${Date.now()}`, url, file });
                  const res = await updateProduct(product.id, { gallery });
                  if (res.error) throw new Error(res.error);
                  if (res.data) setProduct(res.data);
                }}
                onResubmit={product.status === 'draft' ? () => handleStatusChange('pending_approval') : undefined}
                // Aplicar con un clic lo que propone la IA (siempre decide el productor): se guarda en la ficha.
                currentAllergens={product.nutritionalInfo?.allergens ?? []}
                onApplyAllergens={async (values) => {
                  const res = await updateProduct(product.id, {
                    nutritionalInfo: {
                      ...(product.nutritionalInfo as NonNullable<typeof product.nutritionalInfo>),
                      allergens: [...new Set([...(product.nutritionalInfo?.allergens ?? []), ...values])],
                    },
                  });
                  if (res.error) throw new Error(res.error);
                  if (res.data) setProduct(res.data);
                }}
                currentTextValues={{
                  'productionInfo.origin': product.productionInfo?.origin ?? '',
                  'productionInfo.productionMethod': product.productionInfo?.productionMethod ?? '',
                  netContent: formatNetContent(product.netContent, product.netContentUnit),
                }}
                onApplyTextFix={async (field, corrected) => {
                  if (field === 'netContent') {
                    const parsed = parseNetContentFix(corrected);
                    if (!parsed) throw new Error('Formato no válido');
                    const res = await updateProduct(product.id, parsed);
                    if (res.error) throw new Error(res.error);
                    if (res.data) setProduct(res.data);
                    await resubmitIfLastFix();
                    return;
                  }
                  const key = field.replace('productionInfo.', '');
                  const res = await updateProduct(product.id, {
                    productionInfo: {
                      ...(product.productionInfo as NonNullable<typeof product.productionInfo>),
                      [key]: corrected,
                    },
                  });
                  if (res.error) throw new Error(res.error);
                  if (res.data) setProduct(res.data);
                  await resubmitIfLastFix();
                }}
                blockers={pendingBlockers}
                hasVariants={product.hasVariants}
                onProductUpdated={(updated) => updated && setProduct(updated)}
              />
            )}

            {/* Sin aviso de la IA: solo lo que falta para enviar a revisión, junto y con la acción a mano. */}
            {product.status === 'draft' && !aiFeedback && pendingBlockers.length > 0 && (
              <Alert variant="warning" className="mb-4" data-testid="publication-blockers-card">
                <AlertTitle>
                  {pendingBlockers.length === 1
                    ? 'Falta 1 cosa para enviarlo a revisión'
                    : `Faltan ${pendingBlockers.length} cosas para enviarlo a revisión`}
                </AlertTitle>
                <AlertDescription>
                  <p className="mb-3">Corrígelas aquí mismo o entra al paso indicado.</p>
                  <PublicationBlockersList
                    product={{ id: product.id, hasVariants: product.hasVariants, nutritionalInfo: product.nutritionalInfo ?? undefined }}
                    missing={pendingBlockers}
                    onProductUpdated={(updated) => updated && setProduct(updated)}
                  />
                </AlertDescription>
              </Alert>
            )}

            {product.status !== 'pending_approval' && (
              <ProductRejectionNotice reason={product.rejectionReason} rejectedAt={product.rejectedAt} className="mb-4" />
            )}

            {product.status === 'draft' && fromAssistant && aiSkipped && (
              <Alert variant="warning" className="mb-4" data-testid="assistant-skipped-notice">
                <AlertTitle>La IA no se ha podido aplicar</AlertTitle>
                <AlertDescription>
                  Hemos creado la ficha solo con lo que nos has contado: no se ha leído la etiqueta, ni redactado el texto,
                  ni mejorado la foto, y no se han cobrado créditos. Completa los datos a mano, o recarga créditos y vuelve a
                  intentarlo con otro producto.
                </AlertDescription>
              </Alert>
            )}

            {product.status === 'draft' && fromAssistant && (
              <AssistantResultCard
                product={product}
                nutrition={nutritionSource}
                onLater={dismissAssistantBanner}
                className="mb-4"
              />
            )}

            {product.status === 'draft' && !fromAssistant && !aiFeedback && pendingBlockers.length === 0 && (
              <Alert
                variant="warning"
                className="mb-4"
                trailing={
                  <Link href={`/dashboard/products/${product.id}/edit`}>
                    <Button variant="outline" size="sm" leftIcon={<Edit className="w-3.5 h-3.5" />}
                      className="text-xs whitespace-nowrap">
                      Completar
                    </Button>
                  </Link>
                }
              >
                <AlertTitle>Este producto es un borrador</AlertTitle>
                <AlertDescription>
                  No es visible en el marketplace. Completa toda la información en el formulario de edición antes de publicarlo.
                </AlertDescription>
              </Alert>
            )}

            {!(product.status === 'draft' && fromAssistant) && (
              <ProductImprovementCard
                product={product}
                className="mb-4"
                onApplyPhoto={async (photo) => {
                  const res = await updateProduct(product.id, swapMainImage(product, photo));
                  if (res.error) throw new Error(res.error);
                  if (res.data) setProduct(res.data);
                }}
                onApplyCopy={async (proposal) => {
                  const res = await updateProduct(product.id, {
                    fullDescription: proposal.fullDescription,
                    categoryId: proposal.categoryId,
                    subcategoryId: proposal.subcategoryId ?? undefined,
                  });
                  if (res.error) throw new Error(res.error);
                  if (res.data) setProduct(res.data);
                }}
                onApplyLabel={async (proposal) => {
                  const res = await updateProduct(product.id, {
                    nutritionalInfo: {
                      ...(product.nutritionalInfo ?? defaultNutritionalInfo),
                      ...(proposal.nutritionalInfo as Partial<NutritionalInfo>),
                    },
                  });
                  if (res.error) throw new Error(res.error);
                  if (res.data) setProduct(res.data);
                }}
              />
            )}

            {!(product.status === 'draft' && fromAssistant) && (
            <ListingQualityCard
              quality={getListingQuality(product)}
              editHref={`/dashboard/products/${product.id}/edit`}
              className="mb-4"
            />
            )}

            <div className="flex flex-col lg:grid lg:grid-cols-12 lg:gap-6">

              {/* ══ COLUMNA IZQUIERDA ══════════════════════════════════════════ */}
              <div className="lg:col-span-5 flex flex-col gap-4 mb-4 lg:mb-0">

                {/* ── Tarjeta del producto (hero) — estilo onboarding ── */}
                <motion.div custom={0} variants={cardVariants} initial="hidden" animate="visible">
                  <div className="rounded-[28px] border border-origen-pradera/25 bg-linear-to-br from-origen-crema via-surface-alt to-surface p-4 sm:p-5 shadow-sm">

                    {/* Imagen + nombre + KPIs */}
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-24 h-24 rounded-2xl overflow-hidden bg-origen-crema/80 flex items-center justify-center shrink-0 border border-border-subtle">
                        {mainImage
                          ? <ProductImg src={mainImage.url} alt={mainImage.alt || product.name} className="w-full h-full object-cover" />
                          : <Package className="w-9 h-9 text-origen-pradera/40" />}
                      </div>
                      <div className="flex-1 min-w-0 pt-0.5">
                        {/* Badge encima, separado del nombre */}
                        <div className="mb-1.5">
                          <ProductStatusBadge product={product} />
                        </div>
                        {/* Nombre truncado — máx 2 líneas, nunca rompe la imagen */}
                        <h2 className="text-sm font-bold text-origen-bosque leading-snug line-clamp-2 break-words mb-1">
                          {product.name}
                        </h2>
                        <p className="text-xs text-text-subtle mb-3 truncate">
                          {product.categoryName || product.categoryId}
                        </p>
                        {/* Precio + Stock — únicos KPIs relevantes */}
                        <div className="flex items-center flex-wrap gap-x-3 gap-y-1.5">
                          <div className="shrink-0">
                            <p className="text-xs font-semibold text-text-subtle uppercase tracking-wider leading-none mb-1">
                              Precio
                            </p>
                            <p className="text-sm font-bold text-origen-bosque tabular-nums">
                              {formatCurrency(product.basePrice)}{product.saleMode === 'WEIGHT' ? '/kg' : ''}
                            </p>
                          </div>
                          <div className="w-px h-7 bg-border-subtle shrink-0" />
                          <div className="shrink-0">
                            <p className="text-xs font-semibold text-text-subtle uppercase tracking-wider leading-none mb-1">
                              Stock
                            </p>
                            <p className={cn('text-sm font-bold tabular-nums', stockColor)}>
                              {formatProductQuantity(stock, product.saleMode)}
                            </p>
                          </div>
                          {hasDiscount && (
                            <div className="bg-origen-pastel/30 border border-origen-pradera/20 rounded-xl px-2 py-0.5 shrink-0">
                              <p className="text-xs font-bold text-origen-hoja">−{discountPct}%</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>

                {/* ── Galería adicional ── */}
                {product.gallery?.length > 1 && (
                  <motion.div custom={1} variants={cardVariants} initial="hidden" animate="visible">
                    <div className="rounded-[28px] border border-border bg-surface-alt shadow-subtle p-4">
                      <SectionLabel>Galería</SectionLabel>
                      <div className="grid grid-cols-4 gap-2">
                        {product.gallery.slice(1, 5).map((img, idx) => (
                          <div key={img.id} className="aspect-square rounded-xl overflow-hidden bg-origen-crema/50 border border-border-subtle">
                            <ProductImg src={img.url} alt={img.alt || `Imagen ${idx + 2}`} className="w-full h-full object-cover" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── Estado y publicación (desktop) ── */}
                <motion.div custom={2} variants={cardVariants} initial="hidden" animate="visible" className="hidden lg:block">
                  <StatusCard
                    product={product}
                    onStatusChange={handleStatusChange}
                    isUpdating={isUpdating}
                    onRequestDraftConfirm={() => setConfirmDraftOpen(true)}
                  />
                </motion.div>

                {/* ── Certificaciones ── */}
                {product.certifications?.length > 0 && (
                  <motion.div custom={3} variants={cardVariants} initial="hidden" animate="visible">
                    <div className="rounded-[28px] border border-border bg-surface-alt shadow-subtle p-4 sm:p-5">
                      <SectionLabel>Certificaciones</SectionLabel>
                      <div className="divide-y divide-border-subtle">
                        {product.certifications.map(cert => (
                          <div key={cert.id} className="flex items-center gap-3 py-3">
                            <div className={cn(
                              'w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
                              cert.verified
                                ? 'bg-origen-pastel/50 border border-origen-pradera/15'
                                : 'bg-origen-pastel/50 border border-origen-pradera/15'
                            )}>
                              {cert.verified
                                ? <CheckCircle className="w-4 h-4 text-origen-hoja" />
                                : <Award className="w-4 h-4 text-hoja-tinta" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-origen-bosque truncate">{cert.name}</p>
                              {cert.issuingBody && (
                                <p className="text-xs text-text-subtle truncate">{cert.issuingBody}</p>
                              )}
                            </div>
                            {cert.expiryDate && (
                              <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                                {new Date(cert.expiryDate).toLocaleDateString('es-ES', { month: 'short', year: '2-digit' })}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* ══ COLUMNA DERECHA (secciones acordeón) ════════════════════════ */}
              <div className="lg:col-span-7 flex flex-col gap-3">
                {sections.map((s, i) => (
                  <SectionAccordion
                    key={s.id}
                    title={s.label}
                    icon={s.icon}
                    defaultOpen={s.defaultOpen ?? false}
                    index={i + 4}
                  >
                    {s.content}
                  </SectionAccordion>
                ))}
              </div>

            </div>
          </div>
        </div>

        {/* ── BOTTOM SHEET ESTADO (móvil) ── */}
        <Sheet open={showStatusSheet} onOpenChange={setShowStatusSheet}>
          <SheetContent side="bottom" className="rounded-t-[28px] px-5 pb-8">
            <SheetHeader className="mb-5">
              <SheetTitle className="text-left text-origen-bosque">Gestionar producto</SheetTitle>
            </SheetHeader>
            <StatusCard
              product={product}
              onStatusChange={async s => { await handleStatusChange(s); setShowStatusSheet(false); }}
              isUpdating={isUpdating}
              onRequestDraftConfirm={() => { setShowStatusSheet(false); setConfirmDraftOpen(true); }}
            />
          </SheetContent>
        </Sheet>

        {/* ── CONFIRMAR MOVER A BORRADOR ── */}
        <MoveToDraftConfirmDialog
          open={confirmDraftOpen}
          onOpenChange={setConfirmDraftOpen}
          isLoading={isUpdating}
          onConfirm={async () => {
            await handleStatusChange('draft');
            setConfirmDraftOpen(false);
          }}
        />

        {/* ── DIÁLOGO ELIMINAR ── */}
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent
            showCloseButton={false}
            closeOnOutsideClick={!isDeleting}
            className="sm:max-w-sm p-0 overflow-hidden"
          >
            {/* Zona de icono + título */}
            <div className="flex flex-col items-center text-center px-6 pt-8 pb-5">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-feedback-danger-subtle border border-feedback-danger/20 shadow-sm">
                <Trash2 className="w-7 h-7 text-feedback-danger" />
              </div>
              <DialogTitle className="text-xl">¿Eliminar producto?</DialogTitle>
              <DialogDescription className="mt-1.5 text-sm">
                Esta acción es permanente y no se puede deshacer.
              </DialogDescription>
            </div>

            {/* Bloque destacado: nombre del producto */}
            <div className="mx-6 mb-4 rounded-xl border border-border bg-surface px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-text-subtle mb-0.5">
                Producto a eliminar
              </p>
              <p className="text-sm font-semibold text-origen-bosque truncate">{product.name}</p>
            </div>

            {/* Texto explicativo */}
            <p className="mx-6 mb-4 text-sm text-text-subtle leading-relaxed">
              Se eliminarán permanentemente todas sus imágenes, variantes, atributos y estadísticas asociadas.
            </p>

            {/* Alerta ventas */}
            {product.sales && product.sales > 0 && (
              <div className="mx-6 mb-4 flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700 leading-relaxed">
                  Este producto tiene <span className="font-semibold">
                    {product.saleMode === 'WEIGHT'
                      ? `${formatProductQuantity(product.sales, product.saleMode)} vendidos`
                      : `${product.sales} ventas registradas`}
                  </span>. Su historial de ventas no se podrá recuperar.
                </p>
              </div>
            )}

            <DialogFooter className="flex-col-reverse sm:flex-row gap-2 px-6 py-4">
              <Button
                variant="ghost"
                className={cn(TINTED_BUTTON, 'flex-1')}
                onClick={() => setShowDeleteDialog(false)}
                disabled={isDeleting}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleDelete}
                disabled={isDeleting}
                loading={isDeleting}
                loadingText="Eliminando..."
                leftIcon={!isDeleting ? <Trash2 className="w-4 h-4" /> : undefined}
              >
                Eliminar producto
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

      </motion.div>
    </MobilePullRefresh>

    {/* ── ACTION BAR MÓVIL ──
        Fuera de MobilePullRefresh a propósito: su motion.div interno anima
        `y` (framer-motion siempre lo renderiza como transform, incluso en
        y:0), y un transform en un ancestro convierte a los descendientes
        position:fixed en position:absolute relativos a ESE ancestro en vez
        del viewport -- dentro, la ActionBar dejaba de quedarse fija en
        pantalla y se desplazaba con el contenido, tapando el final de la
        página en vez de quedarse anclada abajo. */}
    <ActionBar
      primaryAction={{
        id: 'edit',
        label: 'Editar producto',
        leftIcon: <Edit className="w-4 h-4" />,
        onClick: () => router.push(`/dashboard/products/${product.id}/edit`),
      }}
      secondaryActions={[
        {
          id: 'status',
          label: 'Estado',
          leftIcon: <Send className="w-4 h-4" />,
          onClick: () => setShowStatusSheet(true),
          disabled: isUpdating,
        },
        {
          id: 'delete',
          label: 'Eliminar',
          leftIcon: <Trash2 className="w-4 h-4" />,
          onClick: () => setShowDeleteDialog(true),
          disabled: isDeleting,
          variant: 'ghost' as const,
          className: 'text-feedback-danger hover:text-feedback-danger',
        },
      ]}
    />
    </>
  );
}
