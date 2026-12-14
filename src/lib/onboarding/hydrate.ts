/**
 * Rehidratación del formulario del onboarding desde `GET onboarding/data`
 * . Función pura: recibe la respuesta y el estado previo y
 * devuelve el nuevo estado, sin perder lo que el productor haya escrito en
 * campos que el servidor no devuelva.
 */

import type { UploadedFile } from '@/components/shared/upload/file-upload';
import type { OnboardingData } from '@/lib/api/onboarding';
import { freeShippingFromApi } from './free-shipping';
import type {
  DeliveryOption,
  EntityType,
  LocationData,
  OnboardingFormData,
  ShippingZone,
} from './types';

const FALLBACK_IMAGE_TYPE = 'image/jpeg';

function fileFromKey(key: string, url: string | null | undefined, fallbackName: string, type = FALLBACK_IMAGE_TYPE): UploadedFile {
  return {
    id: key,
    key,
    name: key.split('/').pop() || fallbackName,
    size: 0,
    type,
    url: url ?? undefined,
    preview: url ?? undefined,
  };
}

/** Lista `{ key, url }` → archivos hidratados (inline `visual.*Urls` o, si no, `visualUrls.*`). */
function imageList(
  inline: Array<{ key: string; url: string }> | undefined | null,
  separate: Array<{ key: string; url: string }> | undefined | null,
  fallbackName: string,
): UploadedFile[] {
  const list = inline && inline.length > 0 ? inline : separate && separate.length > 0 ? separate : [];
  return list.map((img) => fileFromKey(img.key, img.url, fallbackName));
}

const zoneFromApi = (z: NonNullable<NonNullable<OnboardingData['logistics']>['shippingZones']>[number], i: number): ShippingZone => ({
  id: z.id ?? `zone-${i}`,
  type: z.type.toLowerCase() as ShippingZone['type'],
  value: z.value,
  label: z.label,
});

/** Dirección de devoluciones guardada: «misma que producción» si coincide con ella; si no, se enseña aparte. */
function hydrateReturnAddress(loc: OnboardingData['location'] | undefined, prev: LocationData) {
  const r = loc?.returnAddress;
  if (!r) return {};
  const same =
    r.street === loc?.street && r.streetNumber === loc?.streetNumber && (r.streetComplement ?? '') === (loc?.streetComplement ?? '') &&
    r.city === loc?.city && r.postalCode === loc?.postalCode;
  return {
    returnAddressSameAsProduction: same,
    returnAddress: same
      ? undefined
      : { street: r.street, streetNumber: r.streetNumber, streetComplement: r.streetComplement ?? '', city: r.city, province: r.province, postalCode: r.postalCode },
    returnContactName: r.contactName ?? prev.returnContactName,
    returnPhone: r.phone ?? prev.returnPhone,
  };
}

export function hydrateOnboardingForm(d: OnboardingData, prev: OnboardingFormData): OnboardingFormData {
  const loc = d.location;
  const fiscal = d.fiscal;
  const story = d.story;
  const visual = d.visual;
  const visualUrls = d.visualUrls;
  const logistics = d.logistics;

  const logoKey = visual?.logoDocId ?? visualUrls?.logoKey ?? null;
  const logoUrl = visual?.logoUrl ?? visualUrls?.logoUrl ?? null;
  const bannerKey = visual?.bannerDocId ?? visualUrls?.bannerKey ?? null;
  const bannerUrl = visual?.bannerUrl ?? visualUrls?.bannerUrl ?? null;

  const locationImages = imageList(visual?.locationImageUrls, visualUrls?.locationImages, 'location-image');
  const teamPhotos = imageList(visual?.teamPhotoUrls, visualUrls?.teamPhotos, 'team-photo');

  const options: DeliveryOption[] = (logistics?.deliveryOptions ?? []).map((o, i) => ({
    id: o.id ?? `option-${i}`,
    name: o.name,
    description: o.description ?? '',
    price: Number(o.price),
    estimatedDaysValue: o.estimatedDaysValue ?? null,
    estimatedDaysUnit: o.estimatedDaysUnit ?? 'DAYS',
  }));
  const zones = logistics?.shippingZones ?? [];

  const billing = fiscal?.billingAddress;

  return {
    step1: {
      ...prev.step1,
      entityType: (fiscal?.entityType as EntityType | undefined) ?? prev.step1.entityType,
      legalRepresentativeName: fiscal?.legalRepresentativeName ?? prev.step1.legalRepresentativeName,
      businessPhone: fiscal?.businessPhone ?? prev.step1.businessPhone,
      taxId: fiscal?.taxId ?? prev.step1.taxId,
      street: loc?.street ?? prev.step1.street,
      streetNumber: loc?.streetNumber ?? prev.step1.streetNumber,
      streetComplement: loc?.streetComplement ?? prev.step1.streetComplement,
      city: loc?.city ?? prev.step1.city,
      province: loc?.province ?? fiscal?.legalProvince ?? prev.step1.province,
      postalCode: loc?.postalCode ?? prev.step1.postalCode,
      categories: fiscal?.categories?.length ? fiscal.categories : prev.step1.categories,
      ...hydrateReturnAddress(loc, prev.step1),
      billingAddressSameAsProduction: billing == null,
      billingAddress: billing
        ? {
            street: billing.street ?? '',
            streetNumber: billing.streetNumber ?? '',
            streetComplement: billing.streetComplement ?? '',
            city: billing.city ?? '',
            province: billing.province ?? '',
            postalCode: billing.postalCode ?? '',
          }
        : prev.step1.billingAddress,
    },
    step2: {
      ...prev.step2,
      logo: logoKey && logoUrl ? fileFromKey(logoKey, logoUrl, 'logo') : prev.step2.logo,
      banner: bannerKey && bannerUrl ? fileFromKey(bannerKey, bannerUrl, 'banner') : prev.step2.banner,
      teamPhotos: teamPhotos.length > 0 ? teamPhotos : prev.step2.teamPhotos,
      locationImages: locationImages.length > 0 ? locationImages : prev.step2.locationImages,
      tagline: story?.tagline ?? prev.step2.tagline,
      introVideo: story?.introVideoUrl ?? prev.step2.introVideo,
    },
    step3: logistics
      ? {
          ...prev.step3,
          deliveryChoice: logistics.deliveryChoice ?? prev.step3.deliveryChoice,
          minOrderAmount: Number.isFinite(Number(logistics.minOrderAmount))
            ? Number(logistics.minOrderAmount)
            : prev.step3.minOrderAmount,
          freeShipping: freeShippingFromApi(logistics.freeShippingFrom),
          sustainablePackaging: Boolean(logistics.sustainablePackaging),
          packagingDescription: logistics.packagingDescription ?? '',
          deliveryOptions: options,
          includedZones: zones.filter((z) => !z.isExcluded).map(zoneFromApi),
          excludedZones: zones.filter((z) => z.isExcluded).map(zoneFromApi),
        }
      : prev.step3,
    meta: {
      businessName: fiscal?.businessName ?? story?.businessName ?? prev.meta.businessName,
      website: story?.website ?? prev.meta.website,
    },
  };
}
