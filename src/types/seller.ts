/**
 * @file seller.ts
 * @description Tipos y configuraciones para el estado del vendedor
 * 
 * @data-services
 * - GET /api/producer/status - Obtener estado actual del productor
 */

import { 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  XCircle, 
  Pause,
  Rocket 
} from 'lucide-react';

export type SellerStatus = 
  | 'pending_approval'      // Solicitud enviada, pendiente de revisión inicial
  | 'rejected'              // Solicitud rechazada
  | 'approved_access'       // Aprobado, puede empezar onboarding
  | 'onboarding_in_progress' // En medio del proceso de onboarding
  | 'pending_verification'  // Documentos subidos, en verificación
  | 'active'                // Todo verificado, cuenta activa
  | 'suspended'             // Suspendido temporalmente
  | 'deactivated';          // Desactivado permanentemente

export interface SellerStatusConfig {
  label: string;
  message: string;
  color: 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'orange' | 'gray';
  nextAction?: {
    label: string;
    href: string;
  };
  icon: React.ElementType;
}

// ─── PRODUCER CATEGORY ───────────────────────────────────────────────────────

export type ProducerCategory =
  | 'agricola'
  | 'ganadero'
  | 'artesano'
  | 'apicultor'
  | 'viticultor'
  | 'especializado';

// ─── TOURISTIC REGION ────────────────────────────────────────────────────────

export interface TouristicRegion {
  id: string;
  name: string;
  province: string;
  description: string;
}

// ─── SELLER ──────────────────────────────────────────────────────────────────

export interface SellerLocation {
  street?: string;
  number?: string;
  postalCode?: string;
  city?: string;
  province?: string;
  autonomousCommunity?: string;
  country?: string;
  touristicRegion?: TouristicRegion;
}

export interface Seller {
  id: string;
  userId: string;
  status: SellerStatus;
  businessName: string;
  slug: string;
  contactName: string;
  email: string;
  phone: string;
  location?: SellerLocation;
  producerCategory: ProducerCategory;
  subcategories: string[];
  stripeAccountId?: string;
  stripeAccountStatus?: string;
  canPublishProducts: boolean;
  canReceivePayments: boolean;
  createdAt: Date;
  updatedAt: Date;
}