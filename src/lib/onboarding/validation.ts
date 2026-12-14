/**
 * Validación por paso del onboarding. Cada incidencia lleva el `fieldId` del
 * control afectado para poder (a) pintar el error junto al campo y (b) llevar
 * el foco al primero pendiente desde el resumen del paso.
 */

import { validateSpanishTaxId } from '@/lib/utils/tax-id';
import { MIN_TAGLINE_LENGTH } from '@/lib/profile/tagline';
import { isDeliveryOptionComplete } from './shipping';
import { isValidVideoUrl } from './video';
import { validateFreeShipping } from './free-shipping';
import type { OnboardingFormData, ShippingCoverage } from './types';

export interface StepIssue {
  message: string;
  /** `id` del control asociado (los controles de cada paso usan el prefijo `onb-`). */
  fieldId?: string;
}

export interface ValidationContext {
  /** Cobertura de Origen (paso 3). `null` mientras no se haya podido comprobar. */
  coverage: ShippingCoverage | null;
  /** Hay un método de envío en edición sin confirmar (paso 3). */
  shippingEditorOpen?: boolean;
}

const PHONE_RE = /^[6789]\d{8}$/;
const POSTAL_RE = /^\d{5}$/;

export function validateStep(stepIndex: number, form: OnboardingFormData, ctx: ValidationContext): StepIssue[] {
  const issues: StepIssue[] = [];

  switch (stepIndex) {
    case 0: {
      const s = form.step1;
      if (!s.entityType) issues.push({ message: 'Selecciona la forma jurídica.', fieldId: 'onb-entity-type' });
      if (!validateSpanishTaxId(s.taxId ?? '').valid) issues.push({ message: 'Introduce un NIF/CIF/NIE válido.', fieldId: 'onb-tax-id' });
      if (!PHONE_RE.test(s.businessPhone ?? '')) issues.push({ message: 'Introduce un teléfono válido (9 dígitos, empieza por 6, 7, 8 o 9).', fieldId: 'onb-phone' });
      if (!s.street.trim()) issues.push({ message: 'Completa el nombre de la vía.', fieldId: 'onb-street' });
      if (!s.streetNumber.trim()) issues.push({ message: 'Completa el número.', fieldId: 'onb-street-number' });
      if (!POSTAL_RE.test(s.postalCode)) issues.push({ message: 'El código postal debe tener 5 dígitos.', fieldId: 'onb-postal-code' });
      else if (!s.province) issues.push({ message: 'No reconocemos ese código postal. Revísalo.', fieldId: 'onb-postal-code' });
      if (!s.city.trim()) issues.push({ message: 'Completa la ciudad o municipio.', fieldId: 'onb-city' });
      if (s.categories.length < 1) issues.push({ message: 'Selecciona al menos una categoría de productos.', fieldId: 'onb-categories' });
      if (!(s.returnContactName ?? '').trim()) issues.push({ message: 'Indica quién recibirá las devoluciones (persona o nombre en el paquete).', fieldId: 'onb-return-contact' });
      if (s.returnAddressSameAsProduction === false) {
        const r = s.returnAddress;
        if (!r?.street.trim()) issues.push({ message: 'Completa la vía de la dirección de devoluciones.', fieldId: 'onb-return-street' });
        if (!r?.streetNumber.trim()) issues.push({ message: 'Completa el número de la dirección de devoluciones.', fieldId: 'onb-return-street-number' });
        if (!POSTAL_RE.test(r?.postalCode ?? '')) issues.push({ message: 'El código postal de devoluciones debe tener 5 dígitos.', fieldId: 'onb-return-postal-code' });
        if (!r?.city.trim()) issues.push({ message: 'Completa la ciudad de la dirección de devoluciones.', fieldId: 'onb-return-city' });
      }
      if (!s.billingAddressSameAsProduction) {
        const b = s.billingAddress;
        if (!b?.street.trim()) issues.push({ message: 'Completa la vía de facturación.', fieldId: 'onb-billing-street' });
        if (!b?.streetNumber.trim()) issues.push({ message: 'Completa el número de facturación.', fieldId: 'onb-billing-street-number' });
        if (!POSTAL_RE.test(b?.postalCode ?? '')) issues.push({ message: 'El código postal de facturación debe tener 5 dígitos.', fieldId: 'onb-billing-postal-code' });
        if (!b?.city.trim()) issues.push({ message: 'Completa la ciudad de facturación.', fieldId: 'onb-billing-city' });
      }
      break;
    }
    case 1: {
      const tagline = form.step2.tagline?.trim() ?? '';
      if (tagline.length < MIN_TAGLINE_LENGTH) issues.push({ message: 'Escribe el eslogan de tu negocio: una frase que te defina (mínimo 5 caracteres).', fieldId: 'onb-tagline' });
      if (!form.step2.logo) issues.push({ message: 'Sube el logo de tu negocio.', fieldId: 'onb-logo' });
      const video = form.step2.introVideo?.trim();
      if (video && !isValidVideoUrl(video)) issues.push({ message: 'El vídeo debe ser un enlace válido de YouTube o Vimeo.', fieldId: 'onb-video' });
      break;
    }
    case 2: {
      const s = form.step3;
      const cov = ctx.coverage;
      if (!cov) {
        issues.push({ message: 'Estamos comprobando la cobertura de Origen en tu código postal.', fieldId: 'onb-delivery-choice' });
        break;
      }
      if (cov.status === 'MISSING_POSTAL_CODE') {
        issues.push({ message: 'Completa primero la ubicación (paso 1) para poder configurar los envíos.', fieldId: 'onb-delivery-choice' });
        break;
      }
      if (!s.deliveryChoice) {
        issues.push({ message: 'Elige cómo vas a gestionar el envío.', fieldId: 'onb-delivery-choice' });
      } else if (s.deliveryChoice === 'delegated' && !cov.canDelegate) {
        issues.push({ message: 'Origen no cubre tu código postal: gestiona tú el envío.', fieldId: 'onb-delivery-choice' });
      }
      if (s.deliveryChoice === 'own') {
        if (s.deliveryOptions.length < 1) {
          issues.push({ message: 'Añade al menos un método de envío.', fieldId: 'onb-delivery-options' });
        } else if (!s.deliveryOptions.every(isDeliveryOptionComplete)) {
          issues.push({ message: 'Completa nombre, descripción, precio (mayor que 0 €) y plazo de todos tus métodos de envío.', fieldId: 'onb-delivery-options' });
        }
      }
      if (ctx.shippingEditorOpen) {
        issues.push({ message: 'Confirma (✓) o descarta (✕) el método de envío que estás editando.', fieldId: 'onb-delivery-options' });
      }
      if (s.includedZones.length < 1) issues.push({ message: 'Añade al menos una zona de entrega.', fieldId: 'onb-zone-value' });
      // El pedido mínimo es opcional: 0 (o vacío) = sin pedido mínimo.
      if (s.minOrderAmount < 0) issues.push({ message: 'El pedido mínimo no puede ser negativo.', fieldId: 'onb-min-order' });
      if (s.deliveryChoice === 'own') {
        const freeShippingError = validateFreeShipping(s.freeShipping);
        if (freeShippingError) issues.push({ message: freeShippingError, fieldId: 'onb-free-shipping-amount' });
      }
      if (s.sustainablePackaging && !s.packagingDescription.trim()) issues.push({ message: 'Describe tu packaging sostenible.', fieldId: 'onb-packaging-description' });
      break;
    }
  }
  return issues;
}

/** `fieldId → mensaje` (primer mensaje por campo), para pintar errores junto a cada control. */
export function issuesToFieldErrors(issues: StepIssue[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const i of issues) if (i.fieldId && !map[i.fieldId]) map[i.fieldId] = i.message;
  return map;
}
