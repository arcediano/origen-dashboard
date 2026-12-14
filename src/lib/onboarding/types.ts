/**
 * Tipos del formulario del onboarding de productores (3 pasos).
 *
 * Viven en `lib/` (no en los componentes de cada paso) para que el cliente de
 * API, la hidratación, la validación y los componentes compartan un único
 * contrato sin dependencias circulares.
 */

import type { UploadedFile } from '@/components/shared/upload/file-upload';
import type { DeliveryTimeUnit } from '@/lib/format-estimated-delivery';

// ─── Paso 1 — Ubicación e identidad legal ────────────────────────────────────

import { NO_FREE_SHIPPING, type FreeShippingConfig } from './free-shipping';

export type EntityType =
  | 'autonomo'
  | 'sl'
  | 'sa'
  | 'cooperativa'
  | 'comunidad_bienes'
  | 'asociacion'
  | 'otro';

export const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  autonomo: 'Autónomo / Empresario individual',
  sl: 'Sociedad Limitada (SL)',
  sa: 'Sociedad Anónima (SA)',
  cooperativa: 'Cooperativa',
  comunidad_bienes: 'Comunidad de Bienes',
  asociacion: 'Asociación / Fundación',
  otro: 'Otra forma jurídica',
};

export interface AddressFields {
  street: string;
  streetNumber: string;
  streetComplement?: string;
  city: string;
  province: string;
  postalCode: string;
}

export interface LocationData {
  entityType?: EntityType;
  legalRepresentativeName?: string;
  businessPhone?: string;
  taxId?: string;

  /** Dirección de producción (punto de recogida de pedidos). */
  street: string;
  streetNumber: string;
  streetComplement?: string;
  city: string;
  province: string;
  postalCode: string;

  billingAddressSameAsProduction: boolean;
  billingAddress?: AddressFields;

  /**
   * Dirección de devoluciones: adonde el comprador envía un pedido devuelto (obligatoria para marcar pedidos como enviados).
   * Por defecto, la de producción; el nombre de contacto es lo único que siempre se pide.
   */
  returnAddressSameAsProduction: boolean;
  returnAddress?: AddressFields;
  /** Persona o nombre que figurará en el paquete devuelto. */
  returnContactName: string;
  returnPhone?: string;

  categories: string[];
}

// ─── Paso 2 — Perfil visual ──────────────────────────────────────────────────

export interface VisualData {
  logo: UploadedFile | null;
  banner: UploadedFile | null;
  /** Fotos del equipo (antes en el paso de historia). */
  teamPhotos: UploadedFile[];
  /** Fotos del entorno (huerta, taller, establecimiento; opcional). Las hidratadas traen `key`. Antes se pedían en el paso 1. */
  locationImages: UploadedFile[];
  /** Eslogan del negocio: obligatorio (sin él la ficha queda pobre en el listado de productores y no se publica). */
  tagline?: string;
  introVideo?: string;
}

// ─── Paso 3 — Envíos ─────────────────────────────────────────────────────────

export type { DeliveryTimeUnit };
export type DeliveryChoice = 'delegated' | 'own';

export interface ShippingZone {
  id: string;
  type: 'province' | 'postal' | 'custom';
  /** Provincia, código postal (o patrón) o descripción. */
  value: string;
  label: string;
}

export interface DeliveryOption {
  id: string;
  name: string;
  description: string;
  price: number;
  /** Null = aún sin fijar. */
  estimatedDaysValue: number | null;
  estimatedDaysUnit: DeliveryTimeUnit;
}

export interface ShippingData {
  /** Elección explícita y obligatoria (delegar en Origen / gestión propia). */
  deliveryChoice?: DeliveryChoice;
  minOrderAmount: number;
  /** Envío gratuito (solo con `deliveryChoice === 'own'`). */
  freeShipping: FreeShippingConfig;
  sustainablePackaging: boolean;
  packagingDescription: string;
  /** Solo se piden con `deliveryChoice === 'own'`; con `delegated` se conservan las ya guardadas. */
  deliveryOptions: DeliveryOption[];
  includedZones: ShippingZone[];
  /** No editables en el wizard: se conservan tal cual llegan del servidor. */
  excludedZones: ShippingZone[];
}

export type ShippingCoverageStatus = 'COVERED' | 'NOT_COVERED' | 'MISSING_POSTAL_CODE';

export interface ShippingCoverage {
  status: ShippingCoverageStatus;
  postalCode: string | null;
  canDelegate: boolean;
  /** Mensaje es-ES listo para mostrar (solo si `canDelegate` es false). */
  reason?: string;
  pickupRoute: { id: string; name: string; warehouseName: string | null } | null;
  currentChoice: DeliveryChoice | null;
}

// ─── Cobros (Stripe): se conectan desde el panel, ya no son un paso del alta ───

export interface StripeData {
  /** Solo lo escribe el webhook de Stripe: nunca se envía al backend. */
  stripeConnected: boolean;
  stripeAccountId?: string;
  /** Stripe pide más información o ha restringido la cuenta (dato del servidor, solo lectura). */
  stripeNeedsAttention?: boolean;
  acceptTerms: boolean;
}

// ─── Estado global del wizard ────────────────────────────────────────────────

export interface OnboardingFormData {
  step1: LocationData;
  step2: VisualData;
  step3: ShippingData;
  /** Datos de solo lectura que precargan Stripe y el resumen (vienen del registro / perfil comercial). */
  meta: { businessName: string; website: string };
}

export const INITIAL_FORM_DATA: OnboardingFormData = {
  step1: {
    street: '',
    streetNumber: '',
    streetComplement: '',
    city: '',
    province: '',
    postalCode: '',
    categories: [],
    taxId: '',
    entityType: undefined,
    legalRepresentativeName: '',
    businessPhone: '',
    billingAddressSameAsProduction: true,
    billingAddress: undefined,
    returnAddressSameAsProduction: true,
    returnAddress: undefined,
    returnContactName: '',
    returnPhone: '',
  },
  step2: { logo: null, banner: null, teamPhotos: [], locationImages: [], tagline: '', introVideo: '' },
  step3: {
    deliveryChoice: undefined,
    minOrderAmount: 0,
    freeShipping: NO_FREE_SHIPPING,
    sustainablePackaging: false,
    packagingDescription: '',
    deliveryOptions: [],
    includedZones: [],
    excludedZones: [],
  },
  meta: { businessName: '', website: '' },
};
