/**
 * @file producers.ts
 * @description Capa de acceso a datos del perfil del productor autenticado.
 *
 * Endpoint:
 *   GET /api/v1/producers/me — perfil del productor autenticado
 */

import { gatewayClient, GatewayError } from './client';
import type { ApiResponse } from './products';
import type { ProducerProfile } from '@/components/features/dashboard/types';

type ProducerProfileApi = Omit<ProducerProfile, 'profileCompletenessPercent' | 'profileCompletenessRatio' | 'profileCompletenessMeta'> & {
  profileCompletenessScore?: number;
  profileCompletenessRatio?: number;
  profileCompletenessPercent?: number;
  profileCompletenessMeta?: ProducerProfile['profileCompletenessMeta'];
};

function normalizeProducerProfile(data: ProducerProfileApi): ProducerProfile {
  const ratio = data.profileCompletenessRatio ?? data.profileCompletenessScore ?? 0;
  const percent = data.profileCompletenessPercent ?? Math.round(Math.min(1, Math.max(0, ratio)) * 100);

  return {
    ...data,
    profileCompletenessScore: data.profileCompletenessScore,
    profileCompletenessRatio: Math.min(1, Math.max(0, ratio)),
    profileCompletenessPercent: Math.min(100, Math.max(0, percent)),
    profileCompletenessMeta: data.profileCompletenessMeta ?? {
      completedSteps: 0,
      totalSteps: 6,
      version: 'legacy',
    },
  };
}

export interface ProfileViewStats {
  today: number;
  week: number;
  month: number;
  total: number;
}

export interface ProfileViewChartPoint {
  label: string;
  currentPeriod: number;
  previousPeriod: number;
}

export interface ProducerProfileImage {
  key: string;
  url: string | null;
}

export interface ProducerProfileVisual {
  logoUrl: string | null;
  bannerUrl: string | null;
  logoKey: string | null;
  bannerKey: string | null;
  /** Listas en el orden guardado (el que ve el visitante). Ausentes en backends anteriores. */
  teamPhotos?: ProducerProfileImage[];
  locationImages?: ProducerProfileImage[];
  galleryImages?: ProducerProfileImage[];
}

export interface ProducerProfileData {
  /** Presencia online indicada en la solicitud de alta (solo lectura). */
  registration?: {
    website?: string | null;
    instagram?: string | null;
    facebook?: string | null;
    tiktok?: string | null;
  } | null;
  fiscal: {
    businessName?: string;
    legalName?: string;
    taxId?: string;
    businessPhone?: string;
    categories?: string[];
    entityType?: string;
    legalRepresentativeName?: string;
    billingAddress?: {
      street?: string;
      streetNumber?: string;
      streetComplement?: string | null;
      city?: string;
      province?: string;
      postalCode?: string;
    } | null;
  } | null;
  location: {
    street?: string;
    streetNumber?: string;
    streetComplement?: string | null;
    city?: string;
    province?: string;
    postalCode?: string;
    foundedYear?: number | null;
    teamSize?: string | null;
    /** Dirección a la que el comprador envía una devolución; null si el productor no la ha indicado. */
    returnAddress?: ReturnAddress | null;
  } | null;
  story: {
    businessName?: string;
    tagline?: string | null;
    description?: string | null;
    productionPhilosophy?: string | null;
    animalWelfare?: string | null;
    values?: string[];
    website?: string | null;
    introVideoUrl?: string | null;
    instagramHandle?: string | null;
  } | null;
  visual: ProducerProfileVisual | null;
  payment?: {
    stripeConnected?: boolean;
    stripeAccountId?: string | null;
    acceptedTermsAt?: string | null;
  } | null;
}

/** Dirección de devolución del productor (opcional, propia: no se deriva de la del negocio). */
export interface ReturnAddress {
  street: string;
  streetNumber: string;
  streetComplement?: string | null;
  city: string;
  province: string;
  postalCode: string;
  contactName: string;
  phone?: string | null;
  notes?: string | null;
}

export interface ProducerProfileResponse {
  success: boolean;
  data: ProducerProfileData;
}

export interface UpdateProducerProfilePayload {
  businessName?: string;
  legalName?: string;
  taxId?: string;
  entityType?: string;
  legalRepresentativeName?: string;
  businessPhone?: string;
  street?: string;
  streetNumber?: string;
  streetComplement?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  foundedYear?: number;
  teamSize?: string;
  billingAddressSameAsProduction?: boolean;
  billingAddress?: {
    street: string;
    streetNumber: string;
    streetComplement?: string;
    city: string;
    province: string;
    postalCode: string;
  };
  /** Omitida = no se toca; `null` = la borra. */
  returnAddress?: {
    street: string;
    streetNumber: string;
    streetComplement?: string;
    city: string;
    province: string;
    postalCode: string;
    contactName: string;
    phone?: string;
    notes?: string;
  } | null;
  tagline?: string;
  description?: string;
  animalWelfare?: string;
  productionPhilosophy?: string;
  values?: string[];
  website?: string;
  introVideoUrl?: string;
  instagramHandle?: string;
  categories?: string[];
  logoKey?: string;
  bannerKey?: string;
  /**
   * Listas de claves S3. Si se envían (incluso `[]`) REEMPLAZAN la lista guardada y
   * fijan su orden; si se omiten, no se tocan. Envíalas solo si han cambiado.
   */
  teamPhotoKeys?: string[];
  locationImageKeys?: string[];
  galleryImageKeys?: string[];
}

/**
 * Obtiene estadísticas de visitas al perfil público del productor autenticado.
 * GET /api/v1/producers/me/profile-views
 */
export async function fetchProfileViewStats(): Promise<ApiResponse<ProfileViewStats>> {
  try {
    const data = await gatewayClient.get<ProfileViewStats>('/producers/me/profile-views');
    return { data, status: 200 };
  } catch (err) {
    console.error('[producers] fetchProfileViewStats error');
    const message =
      err instanceof GatewayError ? err.message : 'Error al cargar visitas al perfil';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

/**
 * Obtiene la serie temporal de visitas al perfil del productor para la gráfica del dashboard.
 * Compara el período actual con el anterior de la misma duración.
 * GET /api/v1/producers/me/profile-views/chart?period=7d|6m|1y
 */
export async function fetchProfileViewChart(
  period: '7d' | '6m' | '1y',
): Promise<ApiResponse<ProfileViewChartPoint[]>> {
  try {
    const data = await gatewayClient.get<ProfileViewChartPoint[]>(
      `/producers/me/profile-views/chart?period=${period}`,
    );
    return { data, status: 200 };
  } catch (err) {
    console.error('[producers] fetchProfileViewChart error');
    const message =
      err instanceof GatewayError ? err.message : 'Error al cargar serie de visitas';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

/**
 * Obtiene el perfil del productor autenticado.
 * GET /api/v1/producers/me
 */
export async function fetchMyProfile(): Promise<ApiResponse<ProducerProfile>> {
  try {
    const data = await gatewayClient.get<ProducerProfileApi>('/producers/me');
    return { data: normalizeProducerProfile(data), status: 200 };
  } catch (err) {
    console.error('[producers] fetchMyProfile error');
    const message =
      err instanceof GatewayError
        ? err.message
        : 'Error al cargar el perfil del productor';
    return {
      error: message,
      status: err instanceof GatewayError ? err.status : 500,
    };
  }
}

export async function getProducerProfile(): Promise<ProducerProfileResponse> {
  return gatewayClient.get('/producers/profile');
}

export async function updateProducerProfile(
  payload: UpdateProducerProfilePayload,
): Promise<ProducerProfileResponse> {
  return gatewayClient.patch('/producers/profile', payload);
}
