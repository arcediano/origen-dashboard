/**
 * Guardado de un paso del onboarding: sube los archivos nuevos (S3) y llama al
 * endpoint del paso con el contrato ADR-020. Devuelve un parche del estado del
 * formulario donde los archivos recién subidos pasan a tener `key` (así no se
 * vuelven a subir si el productor regresa y guarda otra vez).
 */

import type { UploadedFile } from '@/components/shared/upload/file-upload';
import { uploadFile } from '@/lib/api/media';
import {
  saveStep1,
  saveStep2,
  saveStep3,
} from '@/lib/api/onboarding';
import type { OnboardingFormData } from './types';

/** Sube un archivo si es nuevo; si ya viene del servidor devuelve su clave. */
async function ensureKey(
  file: UploadedFile | null | undefined,
  category: string,
  options?: Parameters<typeof uploadFile>[2],
): Promise<string | undefined> {
  if (!file) return undefined;
  if (file.file) return (await uploadFile(file.file, category, options)).key;
  return file.key;
}

const withKey = (file: UploadedFile, key: string | undefined): UploadedFile =>
  key && file.file ? { ...file, file: undefined, key } : file;

export type StepPatch = Partial<OnboardingFormData>;

export async function saveOnboardingStep(stepIndex: number, form: OnboardingFormData): Promise<StepPatch> {
  switch (stepIndex) {
    case 0: {
      // Las fotos del entorno ya no se piden aquí (van en el paso «Perfil visual»): sin `locationImageKeys` no se tocan.
      await saveStep1(form.step1);
      return {};
    }

    case 1: {
      const teamCount = form.step2.teamPhotos.length;
      const [logoKey, bannerKey, ...photoKeys] = await Promise.all([
        ensureKey(form.step2.logo, 'visual/logo'),
        ensureKey(form.step2.banner, 'visual/banner'),
        ...form.step2.teamPhotos.map((f) => ensureKey(f, 'visual/team')),
        ...form.step2.locationImages.map((f) => ensureKey(f, 'visual/location')),
      ]).catch((e) => {
        throw new Error(`No se pudieron subir las imágenes: ${e instanceof Error ? e.message : 'error desconocido'}`);
      });
      const teamKeys = photoKeys.slice(0, teamCount);
      const locationKeys = photoKeys.slice(teamCount);
      await saveStep2({
        logoKey,
        bannerKey,
        teamPhotoKeys: teamKeys.filter((k): k is string => Boolean(k)),
        locationImageKeys: locationKeys.filter((k): k is string => Boolean(k)),
        tagline: form.step2.tagline?.trim(),
        introVideoUrl: form.step2.introVideo,
      });
      return {
        step2: {
          ...form.step2,
          logo: form.step2.logo ? withKey(form.step2.logo, logoKey) : null,
          banner: form.step2.banner ? withKey(form.step2.banner, bannerKey) : null,
          teamPhotos: form.step2.teamPhotos.map((f, i) => withKey(f, teamKeys[i])),
          locationImages: form.step2.locationImages.map((f, i) => withKey(f, locationKeys[i])),
        },
      };
    }

    case 2: {
      if (!form.step3.deliveryChoice) throw new Error('Elige cómo vas a gestionar el envío.');
      await saveStep3({ ...form.step3, deliveryChoice: form.step3.deliveryChoice });
      return {};
    }

    default:
      throw new Error(`Paso de onboarding desconocido: ${stepIndex}`);
  }
}
