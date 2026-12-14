import { describe, it, expect, vi, beforeEach } from 'vitest';

const uploadFile = vi.fn();
const saveStep1 = vi.fn(); const saveStep2 = vi.fn(); const saveStep3 = vi.fn();
vi.mock('@/lib/api/media', () => ({ uploadFile: (...a: unknown[]) => uploadFile(...a) }));
vi.mock('@/lib/api/onboarding', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/onboarding')>('@/lib/api/onboarding');
  return { ...actual, saveStep1: (...a: unknown[]) => saveStep1(...a), saveStep2: (...a: unknown[]) => saveStep2(...a), saveStep3: (...a: unknown[]) => saveStep3(...a) };
});

import { saveOnboardingStep } from '@/lib/onboarding/save-step';
import { INITIAL_FORM_DATA } from '@/lib/onboarding/types';

const newFile = (name: string) => ({ id: name, name, size: 1, type: 'image/png', file: new File(['x'], name, { type: 'image/png' }) });
const stored = (key: string) => ({ id: key, key, name: key, size: 0, type: 'image/png' });

beforeEach(() => {
  vi.clearAllMocks();
  let n = 0;
  uploadFile.mockImplementation(async () => ({ key: `up-${++n}` }));
});

describe('saveOnboardingStep', () => {
  it('paso 2: sube solo lo nuevo, reutiliza claves hidratadas y marca lo subido', async () => {
    const form = { ...INITIAL_FORM_DATA, step2: { logo: newFile('logo'), banner: stored('b-key'), teamPhotos: [stored('t1'), newFile('t2')], locationImages: [], introVideo: '' } };
    const patch = await saveOnboardingStep(1, form);
    expect(uploadFile).toHaveBeenCalledTimes(2);
    expect(saveStep2).toHaveBeenCalledWith({ logoKey: 'up-1', bannerKey: 'b-key', teamPhotoKeys: ['t1', 'up-2'], locationImageKeys: [], introVideoUrl: '' });
    expect(patch.step2?.logo).toMatchObject({ key: 'up-1', file: undefined });
  });

  it('paso 2: las fotos del entorno = hidratadas + nuevas, separadas de las del equipo', async () => {
    const form = { ...INITIAL_FORM_DATA, step2: { ...INITIAL_FORM_DATA.step2, teamPhotos: [newFile('t')], locationImages: [stored('a'), newFile('b')] } };
    await saveOnboardingStep(1, form);
    expect(saveStep2.mock.calls[0][0]).toMatchObject({ teamPhotoKeys: ['up-1'], locationImageKeys: ['a', 'up-2'] });
  });

  it('paso 1: ya no toca las fotos del entorno (no envía locationImageKeys)', async () => {
    await saveOnboardingStep(0, INITIAL_FORM_DATA);
    expect(saveStep1.mock.calls[0]).toHaveLength(1);
  });

  it('paso 3: exige elección', async () => {
    await expect(saveOnboardingStep(2, INITIAL_FORM_DATA)).rejects.toThrow(/Elige/);
    expect(saveStep3).not.toHaveBeenCalled();
  });

  it('rechaza pasos que ya no existen (documentos y pagos salieron del alta: 4 y 5, y la numeración vieja 6 y 7)', async () => {
    await expect(saveOnboardingStep(3, INITIAL_FORM_DATA)).rejects.toThrow();
    await expect(saveOnboardingStep(4, INITIAL_FORM_DATA)).rejects.toThrow();
    await expect(saveOnboardingStep(5, INITIAL_FORM_DATA)).rejects.toThrow();
  });
});
