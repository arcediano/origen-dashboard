/**
 * @file ad-reservations.ts
 * @description Cliente de las reservas de publicidad CPD del productor: puntos disponibles, presupuesto, reserva con pago,
 * confirmación tras 3D Secure / tarjeta nueva y cancelación. Rutas: GET /ads/placements · POST /ads/reservations[/quote|/:id/confirm|/:id/cancel].
 */

import { gatewayClient, GatewayError } from './client';
import type { ApiResponse } from './products';

export type AdFormat = 'WIDE' | 'SLIM' | 'CARD';
export type AdSurface = 'WEB' | 'APP' | 'BOTH';
export type AdScope = 'GLOBAL' | 'CATEGORY' | 'TERRITORY' | 'PRODUCER';
export type AdTargetType = 'PRODUCT' | 'PRODUCER';

export interface AdPlacement {
  key: string;
  label: string;
  description: string;
  format: AdFormat;
  surface: AdSurface;
  scope: AdScope;
  allowsProduct: boolean;
  allowsProducer: boolean;
  capacity: number;
  /** Tarifa por día, IVA incluido. */
  dailyRate: number;
  /** Se reserva con créditos: precio por día en `dailyPriceCredits`. */
  payWithCredits?: boolean;
  dailyPriceCredits?: number | null;
  isActive: boolean;
  sortOrder: number;
}

export interface ReservationContext {
  placement: string;
  start: string;
  end: string;
  categorySlug?: string;
  territorySlug?: string;
}

export interface ReservationQuote {
  placement: string;
  days: number;
  /** true: la reserva se paga con créditos (precio en `totalCredits`) en vez de con tarjeta. */
  payWithCredits?: boolean;
  dailyPriceCredits?: number;
  totalCredits?: number;
  dailyRate: number;
  totalCents: number;
  discountPercent: number;
  capacity: number;
  fullDays: string[];
  available: boolean;
}

export interface CreateReservationInput extends ReservationContext {
  targetType: AdTargetType;
  productSlug?: string;
  headline?: string;
  tagline?: string;
  ctaText?: string;
  imageUrl?: string;
  imageMobileUrl?: string;
  /** FULL (imagen a todo el banner), SPLIT (foto sobre el fondo crema de la marca) o SHOWCASE (SPLIT con el collage de los 3 productos más vendidos; solo perfil). */
  layout?: 'FULL' | 'SPLIT' | 'SHOWCASE';
  theme?: string;
  paymentMethodId?: string;
}

export type ReservationPaymentStatus = 'succeeded' | 'requires_action' | 'requires_payment_method' | 'processing';

export interface ReservationResult {
  campaignId: string;
  status: ReservationPaymentStatus;
  clientSecret: string | null;
  totalCents: number;
  /** Solo si se pagó con créditos. */
  totalCredits?: number;
  holdMinutes: number;
}

export interface ReservationSummary {
  id: string;
  status: string;
  paymentStatus: string;
  placement: string;
  startsAt: string | null;
  endsAt: string | null;
}

function fail<T>(err: unknown, fallback: string): ApiResponse<T> {
  return { error: err instanceof GatewayError ? err.message : fallback, status: err instanceof GatewayError ? err.status : 500 };
}

export async function fetchAdPlacements(): Promise<ApiResponse<AdPlacement[]>> {
  try {
    const r = await gatewayClient.get<{ success: boolean; data: AdPlacement[] }>('/ads/placements');
    return { data: r.data, status: 200 };
  } catch (err) {
    return fail(err, 'Error al cargar los puntos de publicidad');
  }
}

export async function quoteReservation(input: ReservationContext): Promise<ApiResponse<ReservationQuote>> {
  try {
    const r = await gatewayClient.post<{ success: boolean; data: ReservationQuote }>('/ads/reservations/quote', input);
    return { data: r.data, status: 200 };
  } catch (err) {
    return fail(err, 'No se ha podido calcular la reserva');
  }
}

export async function createReservation(input: CreateReservationInput): Promise<ApiResponse<ReservationResult>> {
  try {
    const r = await gatewayClient.post<{ success: boolean; data: ReservationResult }>('/ads/reservations', input, { timeoutMs: 45_000 });
    return { data: r.data, status: 201 };
  } catch (err) {
    return fail(err, 'No se ha podido crear la reserva');
  }
}

export async function confirmReservation(id: string): Promise<ApiResponse<ReservationSummary>> {
  try {
    const r = await gatewayClient.post<{ success: boolean; data: ReservationSummary }>(`/ads/reservations/${id}/confirm`, {});
    return { data: r.data, status: 200 };
  } catch (err) {
    return fail(err, 'No se ha podido confirmar el pago');
  }
}

export async function cancelReservation(id: string): Promise<ApiResponse<ReservationSummary>> {
  try {
    const r = await gatewayClient.post<{ success: boolean; data: ReservationSummary }>(`/ads/reservations/${id}/cancel`, {});
    return { data: r.data, status: 200 };
  } catch (err) {
    return fail(err, 'No se ha podido cancelar la reserva');
  }
}

export interface MyTerritory {
  slug: string;
  name: string;
}

/** Zonas promocionables donde produce el productor: solo puede anunciarse en ellas. */
export async function fetchMyTerritories(): Promise<ApiResponse<MyTerritory[]>> {
  try {
    const r = await gatewayClient.get<MyTerritory[]>('/territories/mine');
    return { data: Array.isArray(r) ? r : [], status: 200 };
  } catch (err) {
    return fail(err, 'Error al cargar tus zonas');
  }
}

export interface PlacementAvailability {
  placement: string;
  capacity: number;
  dailyRate: number;
  /** Primer día contratable (mañana, hora de España). */
  firstBookableDay: string;
  days: Array<{ date: string; taken: number; free: number }>;
}

/** Calendario de un punto: por cada día, cuántas campañas lo ocupan y cuántos huecos quedan. */
export async function fetchAdAvailability(input: ReservationContext): Promise<ApiResponse<PlacementAvailability>> {
  try {
    const r = await gatewayClient.post<{ success: boolean; data: PlacementAvailability }>('/ads/reservations/availability', input);
    return { data: r.data, status: 200 };
  } catch (err) {
    return fail(err, 'No se ha podido cargar el calendario');
  }
}
