'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Store,
  FileText,
  MapPin,
  Phone,
  Loader2,
  X,
  Camera,
  Image as ImageIcon,
  Building2,
  Tags,
  Images,
  Undo2, Sparkles, } from 'lucide-react';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { ProfileStepper, ProfileStepBar, neighbourSteps, type ProfileStepKey } from '@/app/dashboard/profile/components/ProfileStepper';
import { ProfileImageManager } from '@/app/dashboard/profile/components/ProfileImageManager';
import { ProfileAiReviewButton } from '@/app/dashboard/profile/components/ProfileAiReviewButton';
import { HideBottomTabBar } from '@/components/shared/mobile/HideBottomTabBar';
import {
  Alert,
  AlertDescription,
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardTitle,
  CheckboxWithLabel,
  Input,
  Label,
  PageLoader,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Textarea,
  ToggleGroup,
  ToggleGroupItem,
  appShellPaddingClass,
  appShellBottomOffsetClass,
  NAV_HEIGHT_MOBILE_DASHBOARD,
} from '@arcediano/ux-library';
import { motion } from 'framer-motion';
import { PROVINCIAS_ESPANA } from '@/constants/provinces';
import { PRODUCER_CATEGORIES } from '@/constants/categories';
import { getProvinciaFromCP } from '@/constants/cp-provincias';
import {
  getProducerProfile,
  updateProducerProfile,
  type ProducerProfileData,
  type UpdateProducerProfilePayload,
} from '@/lib/api/producers';
import { uploadFile } from '@/lib/api/media';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { IMAGE_QUALITY_PRESETS } from '@/lib/validations/image-quality';
import { checkBannerFile } from '@/lib/validations/banner-check';
import { ImageWithSpinner } from '@/components/shared/ImageWithSpinner';
import { BannerFormatAssist } from '@/app/dashboard/profile/components/BannerFormatAssist';
import type { ProfilePackageToSave } from '@/app/dashboard/profile/components/ProfilePackageWizard';
import {
  PROFILE_IMAGE_COLLECTIONS,
  hasImageChanges,
  releasePendingUrls,
  toKeys,
  uploadPendingItems,
  type ProfileImageCollection,
  type ProfileImageItem,
} from '@/lib/profile/image-list';
import {
  getMyReadiness,
  type ProducerReadinessReport,
} from '@/lib/api/onboarding';
import { SectionHeader } from '@/app/dashboard/profile/components/BusinessSectionCard';
import {
  CORE_VALUES,
  EMPTY_FORM,
  ENTITY_TYPE_OPTIONS,
  IMAGE_COLLECTIONS,
  TEAM_SIZE_OPTIONS,
  buildProfilePayload,
  calculateSectionCompleteness,
  isFormDirty,
  mapProfileToForm,
  hasReturnAddress,
  validateBusinessForm,
  type BusinessFormState,
} from '@/lib/profile/business-form';

/** ¿Este campo bloquea la publicación según el informe de readiness? */
function isFieldBlocker(
  fieldKey: keyof ProducerReadinessReport['profileChecks'],
  readinessReport: ProducerReadinessReport | null,
): boolean {
  const check = readinessReport?.profileChecks?.[fieldKey];
  return !!check && !check.passed && !!check.blocker;
}

/** Etiqueta «Obligatorio» junto a un campo que impide publicar. */
function RequiredFieldIndicator({ isRequired }: { isRequired: boolean }) {
  if (!isRequired) return null;
  return (
    <Badge variant="danger" size="xs" className="ml-1">
      Obligatorio
    </Badge>
  );
}

type BusinessTab = 'datos' | 'direcciones' | 'tienda';
const STEP_OF_TAB: Record<BusinessTab, ProfileStepKey> = {
  datos: 'negocio',
  direcciones: 'direcciones',
  tienda: 'tienda',
};

/** Campos del formulario que valida cada paso: un fallo en otro paso no debe impedir continuar. */
const STEP_FIELDS: Record<BusinessTab, ReadonlyArray<string>> = {
  datos: ['businessName', 'website'],
  direcciones: ['returnContactName', 'returnStreet', 'returnStreetNumber', 'returnCity', 'returnProvince', 'returnPostalCode'],
  tienda: ['tagline', 'description', 'introVideoUrl'],
};

/** Nombre legible de una categoría (el formulario guarda el id; las antiguas de texto libre se muestran tal cual). */
function categoryName(id: string): string {
  return PRODUCER_CATEGORIES.find((category) => category.id === id)?.name ?? id;
}

export default function BusinessInfoPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<BusinessTab>('datos');
  const tabCls = (tab: BusinessTab) => (activeTab === tab ? undefined : 'hidden');
  // Los enlaces antiguos siguen abriendo la misma pestaña y sección.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get('tab');
    if (wanted === 'details' || wanted === 'datos') setActiveTab('datos');
    if (wanted === 'addresses' || wanted === 'direcciones') setActiveTab('direcciones');
    if (wanted === 'store' || wanted === 'tienda') setActiveTab('tienda');
    if (window.location.hash) {
      const hash = window.location.hash.slice(1);
      const id = hash === 'devoluciones' ? 'returns' : hash;
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 300);
    }
  }, []);
  // Lectura: más columnas y menos aire; edición: formulario cómodo a una columna en móvil.
  const fieldGrid = 'grid grid-cols-1 gap-4 sm:grid-cols-2';
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [form, setForm] = useState<BusinessFormState>(EMPTY_FORM);
  const [initialForm, setInitialForm] = useState<BusinessFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  /** Imagen rechazada como cabecera (no panorámica o pequeña) y el motivo: se ofrece adaptarla con el asistente. */
  const [bannerIssue, setBannerIssue] = useState<{ file: File; message: string; adaptable: boolean } | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [uploadingImageIds, setUploadingImageIds] = useState<ReadonlySet<string>>(new Set());
  const [imageErrors, setImageErrors] = useState<Record<string, string>>({});
  const [readinessReport, setReadinessReport] = useState<ProducerReadinessReport | null>(null);
  const [registration, setRegistration] = useState<ProducerProfileData['registration']>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  // Redes y web que el productor indicó en la solicitud de alta (solo lectura).
  const registeredSocials = useMemo(() => {
    const clean = (v?: string | null) => v?.trim() ?? '';
    const asUrl = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`);
    const handle = (v: string) => v.replace(/^@/, '');
    const out: Array<{ label: string; value: string; href: string | null }> = [];
    const website = clean(registration?.website);
    const instagram = clean(registration?.instagram);
    const facebook = clean(registration?.facebook);
    const tiktok = clean(registration?.tiktok);
    if (website) out.push({ label: 'Web', value: website, href: asUrl(website) });
    if (instagram) out.push({ label: 'Instagram', value: `@${handle(instagram)}`, href: `https://instagram.com/${handle(instagram)}` });
    if (facebook) out.push({ label: 'Facebook', value: facebook, href: /facebook\.com|fb\.com/i.test(facebook) ? asUrl(facebook) : null });
    if (tiktok) out.push({ label: 'TikTok', value: `@${handle(tiktok)}`, href: `https://tiktok.com/@${handle(tiktok)}` });
    return out;
  }, [registration]);

  const producerInitial = useMemo(() => {
    if (!form.businessName) return 'P';
    return form.businessName.charAt(0).toUpperCase();
  }, [form.businessName]);

  const isDirty = useMemo(() => isFormDirty(form, initialForm), [form, initialForm]);
  const isUploadingImages = uploadingImageIds.size > 0;

  // Avisa antes de abandonar la página con cambios sin guardar.
  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  const sectionCompleteness = useMemo(() => calculateSectionCompleteness(form), [form]);

  useEffect(() => {
    let mounted = true;

    const loadData = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        const [response, readiness] = await Promise.all([
          getProducerProfile(),
          getMyReadiness(),
        ]);

        if (!response?.data) {
          throw new Error('No hay datos de perfil para el negocio.');
        }

        const mapped = mapProfileToForm(response.data);

        if (!mounted) return;
        setRegistration(response.data.registration ?? null);
        setForm(mapped);
        setInitialForm(mapped);
        setReadinessReport(readiness);
      } catch (error) {
        if (!mounted) return;
        setLoadError(error instanceof Error ? error.message : 'Error al cargar perfil comercial.');
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    void loadData();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!saveSuccess) return undefined;
    const t = setTimeout(() => setSaveSuccess(null), 3000);
    return () => clearTimeout(t);
  }, [saveSuccess]);

  /** Valida solo los campos del paso actual: un dato pendiente de otro paso no impide continuar. */
  const validateForm = () => {
    const all = validateBusinessForm(form, initialForm);
    const nextErrors = Object.fromEntries(Object.entries(all).filter(([field]) => STEP_FIELDS[activeTab].includes(field)));
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleRemoveCategory = (category: string) => {
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.filter((item) => item !== category),
    }));
  };


  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLogo(true);
    setSaveError(null);
    try {
      const { key, url } = await uploadFile(file, 'visual/logo');
      setForm((prev) => ({ ...prev, logo: url ?? URL.createObjectURL(file), logoKey: key }));
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Error al subir el logo.');
    } finally {
      setIsUploadingLogo(false);
      e.target.value = '';
    }
  };

  const uploadBanner = async (file: File) => {
    setIsUploadingBanner(true);
    setSaveError(null);
    try {
      const { key, url } = await uploadFile(file, 'visual/banner');
      setForm((prev) => ({ ...prev, banner: url ?? URL.createObjectURL(file), bannerKey: key }));
      setBannerIssue(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Error al subir el banner.');
    } finally {
      setIsUploadingBanner(false);
    }
  };

  const handleBannerFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBannerIssue(null);
    // La cabecera tiene que ser panorámica y de un mínimo de resolución: si no, error y ayuda del asistente.
    const check = await checkBannerFile(file);
    if (!check.ok) {
      setBannerIssue({ file, message: check.message, adaptable: check.adaptable });
      return;
    }
    await uploadBanner(file);
  };

  /**
   * «Crear mi perfil con IA»: guarda la foto de cabecera y los textos aceptados DIRECTAMENTE (sin pasar por «Editar»).
   * Solo toca esos campos, en el formulario y en su estado inicial, para no pisar nada que el productor tenga a medias.
   */
  const handleSavePackage = async ({ fields, banner }: ProfilePackageToSave) => {
    const { key, url } = await uploadFile(banner, 'visual/banner');
    await updateProducerProfile({ ...fields, bannerKey: key });
    const changes = {
      ...fields,
      banner: url ?? URL.createObjectURL(banner),
      bannerKey: key,
    } as Partial<BusinessFormState>;
    setForm((prev) => ({ ...prev, ...changes }));
    setInitialForm((prev) => ({ ...prev, ...changes }));
    setBannerIssue(null);
    setSaveSuccess(
      Object.keys(fields).length > 0
        ? 'Perfil guardado: tu foto de cabecera y tus textos ya están publicados.'
        : 'Cabecera guardada: ya está publicada en tu tienda.',
    );
  };

  const stepKey = STEP_OF_TAB[activeTab];
  const { prev: previous, next } = neighbourSteps(stepKey);

  /** Cambia de paso dentro de esta pantalla (sin recargar) o va a otra pantalla del perfil. */
  const goToStep = (href: string) => {
    const tab = new URL(href, window.location.origin).searchParams.get('tab') as BusinessTab | null;
    if (href.startsWith('/dashboard/profile/business') && tab) {
      setActiveTab(tab);
      setSaveError(null);
      setSaveSuccess(null);
      window.history.replaceState(null, '', `${window.location.pathname}?tab=${tab}`);
      window.scrollTo({ top: 0 });
      return;
    }
    router.push(href);
  };

  const handleBack = () => {
    if (previous) goToStep(previous.href);
  };

  const handleSave = async () => {
    if (!validateForm()) {
      setSaveError('Hay campos con errores. Revisa los mensajes marcados en el formulario antes de guardar.');
      return;
    }

    const payload = buildProfilePayload(form, initialForm);

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    setImageErrors({});

    try {
      // 1) Subir las fotos nuevas de las galerías que han cambiado. Solo se envían las listas
      //    modificadas (las demás no se tocan) y siempre completas y en el orden elegido.
      const imagePayload: Partial<UpdateProducerProfilePayload> = {};
      const uploadedLists: Partial<Record<ProfileImageCollection, ProfileImageItem[]>> = {};
      let uploadFailed = false;

      for (const field of IMAGE_COLLECTIONS) {
        if (!hasImageChanges(form[field], initialForm[field])) continue;
        const config = PROFILE_IMAGE_COLLECTIONS[field];
        const outcome = await uploadPendingItems(
          form[field],
          (file) => uploadFile(file, config.uploadCategory),
          {
            onStart: (id) => setUploadingImageIds((prev) => new Set(prev).add(id)),
            onDone: (id) =>
              setUploadingImageIds((prev) => {
                const next = new Set(prev);
                next.delete(id);
                return next;
              }),
            onError: (id, message) => {
              setUploadingImageIds((prev) => {
                const next = new Set(prev);
                next.delete(id);
                return next;
              });
              setImageErrors((prev) => ({ ...prev, [id]: message }));
            },
          },
        );
        uploadedLists[field] = outcome.items;
        if (outcome.failed.length > 0) uploadFailed = true;
        else imagePayload[config.payloadKey] = toKeys(outcome.items);
      }

      // Se conservan las claves ya subidas: si algo falla, el reintento no las vuelve a subir.
      if (Object.keys(uploadedLists).length > 0) setForm((prev) => ({ ...prev, ...uploadedLists }));
      if (uploadFailed) {
        setSaveError('No se pudieron subir algunas fotos. Revisa los avisos junto a cada foto e inténtalo de nuevo; no se ha guardado nada.');
        return;
      }

      // 2) Guardar el perfil (campos + listas de imágenes cambiadas).
      const response = await updateProducerProfile({ ...payload, ...imagePayload });
      IMAGE_COLLECTIONS.forEach((field) => {
        if (response?.data) releasePendingUrls(form[field]);
      });
      const updated = response?.data ? mapProfileToForm(response.data) : form;

      if (response?.data) setRegistration(response.data.registration ?? null);
      setForm(updated);
      setInitialForm(updated);
      if (next) goToStep(next.href);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo guardar el perfil comercial.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <PageLoader message="Cargando datos de negocio..." />;

  return (
    <div className="w-full">
      <PageHeader
        title="Perfil del productor"
        description="Cinco pasos para tener tu negocio listo para vender"
        badgeIcon={Store}
        badgeText="Perfil"
        tooltip="Perfil del productor"
        tooltipDetailed="Completa tu perfil paso a paso: tus datos, tu negocio, dónde estás, tu tienda y tu documentación."
      />

      <div className={`container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 64)} sm:pb-8 lg:pb-28`}>
        <ProfileStepper current={STEP_OF_TAB[activeTab]} />

        <div className="mt-6">
          {loadError && (
            <Alert variant="error" className="mb-6">
              <AlertDescription>{loadError}</AlertDescription>
            </Alert>
          )}

          {saveError && (
            <Alert variant="error" className="mb-6">
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}

          {saveSuccess && (
            <Alert variant="success" className="mb-6">
              <AlertDescription>{saveSuccess}</AlertDescription>
            </Alert>
          )}



          {activeTab === 'tienda' && (
          <div className="mb-6">
            <Card variant="elevated" className="overflow-hidden">
              {/* Aviso de edición: sin él no se sabe que el banner y el logo se cambian con su icono de cámara. */}
                            <div
                role="note"
                className="flex items-center gap-2.5 border-b border-border-subtle bg-origen-pastel/40 px-4 py-2.5 text-sm text-origen-oscuro sm:px-6"
              >
                <Camera className="h-4 w-4 shrink-0 text-origen-bosque" aria-hidden="true" />
                <p>
                  Para cambiar el <strong>banner</strong> o el <strong>logo</strong>, pulsa el botón con el icono de
                  cámara sobre cada imagen. Se publican al guardar.
                </p>
              </div>
            
              {bannerIssue && (
                <div className="border-b border-border-subtle px-4 py-4 sm:px-6">
                  <BannerFormatAssist
                    file={bannerIssue.file}
                    message={bannerIssue.message}
                    canAdapt={bannerIssue.adaptable}
                    onAdapted={uploadBanner}
                    businessName={form.businessName}
                    businessDescription={[form.tagline, form.description].filter(Boolean).join('. ')}
                    onDismiss={() => setBannerIssue(null)}
                  />
                </div>
              )}

              <div className="h-40 sm:h-48 bg-linear-to-r from-origen-pradera to-origen-hoja relative">
                {form.banner ? (
                  <ImageWithSpinner src={form.banner} alt="Banner" className="w-full h-full object-cover" />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-white/70">
                    <ImageIcon className="w-12 h-12 sm:w-16 sm:h-16 text-white/40" aria-hidden="true" />
                    <span className="hidden text-sm font-medium sm:inline">Aún no tienes banner</span>
                  </div>
                )}
                {isUploadingBanner && (
                  <div className="absolute inset-0 flex items-center justify-center bg-origen-oscuro/50 backdrop-blur-[1px]">
                    <Loader2 className="w-7 h-7 text-white animate-spin" aria-hidden="true" />
                    <span className="sr-only">Subiendo imagen…</span>
                  </div>
                )}
                                <button
                  type="button"
                  disabled={isUploadingBanner}
                  onClick={() => bannerInputRef.current?.click()}
                  className="absolute bottom-3 right-3 inline-flex h-11 items-center gap-2 rounded-full bg-surface-alt px-4 text-sm font-semibold text-origen-bosque shadow-lg ring-1 ring-black/5 transition-colors hover:bg-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:opacity-50"
                  aria-label="Cambiar banner"
                >
                  <Camera className="h-5 w-5" aria-hidden="true" />
                  <span>{form.banner ? 'Cambiar banner' : 'Añadir banner'}</span>
                </button>
              
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleBannerFileChange}
                  aria-label="Subir banner"
                />
              </div>

              {/* Patron "identidad separada del banner": el nombre y el tagline viven
                  siempre en el flujo normal de CardContent (fondo blanco, tipografia de
                  marca), nunca superpuestos a la imagen del banner. Solo el avatar (con
                  su propio margen negativo, desacoplado del bloque de texto) se solapa
                  visualmente con el banner. Esto elimina por construccion el riesgo de
                  contraste que arrastraban los dos intentos anteriores (scrim posicionado
                  a ciegas en v5.18/v5.21, luego chip flotante en v5.21) — ver manual de
                  diseño para el detalle de por que se descartan ambos. */}
              <CardContent className="px-4 sm:px-6 pb-5 sm:pb-6">
                <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6">
                  <div className="relative flex flex-col items-start shrink-0 -mt-10 sm:-mt-14">
                    <div className="relative">
                      {(() => {
                        const avatar = (
                          <Avatar
                            key={form.logo ?? 'sin-logo'}
                            src={form.logo ?? undefined}
                            alt={form.businessName || 'Logo de negocio'}
                            shape="rounded"
                            size="2xl"
                            className="w-20 h-20 sm:w-28 sm:h-28 border-4 border-white shadow-xl bg-surface-alt"
                            fallback={<span className="text-2xl sm:text-3xl font-bold text-hoja-tinta">{producerInitial}</span>}
                          />
                        );
                        return (
                          // Todo el logo es el botón (objetivo táctil grande); la cámara de la esquina indica que se puede cambiar.
                          <button
                            type="button"
                            aria-label="Cambiar logo"
                            disabled={isUploadingLogo}
                            onClick={() => logoInputRef.current?.click()}
                            className="group relative block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:opacity-60"
                          >
                            {avatar}
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 hidden items-center justify-center rounded-xl bg-origen-oscuro/40 opacity-0 transition-opacity group-hover:opacity-100 sm:flex"
                            >
                              <Camera className="h-8 w-8 text-white" />
                            </span>
                            <span
                              aria-hidden="true"
                              className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-alt text-origen-bosque shadow-md"
                            >
                              <Camera className="h-4 w-4" />
                            </span>
                          </button>
                        );
                      })()}
                      {isUploadingLogo && (
                        <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-origen-oscuro/50 backdrop-blur-[1px]">
                          <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 text-white animate-spin" aria-hidden="true" />
                          <span className="sr-only">Subiendo imagen…</span>
                        </div>
                      )}
                    </div>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleLogoFileChange}
                      aria-label="Subir logo"
                    />
                    {isFieldBlocker('logo', readinessReport) && (
                      <Badge variant="danger" size="xs" className="mt-2">
                        Obligatorio
                      </Badge>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 max-w-full pt-2 sm:pt-3 text-left">
                    <CardTitle size="lg" className="break-words">
                      {form.businessName || 'Perfil del productor'}
                    </CardTitle>
                    <CardDescription size="sm" className="mt-1 break-words">
                      {form.tagline || 'Añade un eslogan que cuente qué hace único a tu negocio'}
                    </CardDescription>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          )}

          {/* Asistente de IA del perfil: siempre visible en la página principal, no solo al pulsar Editar.
              «Crear el perfil completo» y «Generar solo la cabecera» guardan sin pasar por el modo edición.
              (La opción «Mejorar lo que ya tienes» se retiró por petición del humano, 2026-12-08.) */}
          {activeTab === 'tienda' && (
          <details
            data-testid="ai-assistant-details"
            open={!form.tagline && !form.description}
            className="group mb-4 rounded-2xl border border-border-subtle bg-surface-alt shadow-subtle"
          >
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-origen-bosque sm:px-5 [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                Asistente de IA para tu perfil
              </span>
              <span className="text-xs font-medium text-text-subtle group-open:hidden">Crear perfil o cabecera con IA</span>
              <span className="hidden text-xs font-medium text-text-subtle group-open:inline">Ocultar</span>
            </summary>
            <div className="border-t border-border-subtle p-2 sm:p-3">
              <ProfileAiReviewButton
                businessName={form.businessName}
                fields={{
                  tagline: form.tagline,
                  description: form.description,
                  productionPhilosophy: form.productionPhilosophy,
                  animalWelfare: form.animalWelfare,
                }}
                onSavePackage={handleSavePackage}
              />
            </div>
          </details>
          )}

          <motion.div
              className="space-y-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
              <Card className={tabCls('datos')}>
                <SectionHeader icon={Building2} title="Identidad del negocio" status={sectionCompleteness.identity} />
                <CardContent>
                  <div className={fieldGrid}>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="businessName" className="flex items-center">
                        Nombre comercial
                        <RequiredFieldIndicator isRequired={isFieldBlocker('businessName', readinessReport)} />
                      </Label>
                      <Input id="businessName" value={form.businessName} onChange={(e) => setForm((prev) => ({ ...prev, businessName: e.target.value }))} />
                      {errors.businessName && <p className="text-xs text-feedback-danger">{errors.businessName}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="legalName">Razón social</Label>
                      <Input id="legalName" value={form.legalName} onChange={(e) => setForm((prev) => ({ ...prev, legalName: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="taxId" className="flex items-center">
                        CIF / NIF
                        <RequiredFieldIndicator isRequired={isFieldBlocker('taxId', readinessReport)} />
                      </Label>
                      <Input id="taxId" value={form.taxId} onChange={(e) => setForm((prev) => ({ ...prev, taxId: e.target.value.toUpperCase() }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="entityType" className="flex items-center">
                        Tipo de entidad
                        <RequiredFieldIndicator isRequired={isFieldBlocker('entityType', readinessReport)} />
                      </Label>
                      <Select value={form.entityType} onValueChange={(v) => setForm((prev) => ({ ...prev, entityType: v }))}>
                        <SelectTrigger id="entityType" className="w-full">
                          <SelectValue placeholder="Selecciona una opcion" />
                        </SelectTrigger>
                        <SelectContent>
                          {ENTITY_TYPE_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="legalRepresentativeName">Representante legal</Label>
                      <Input id="legalRepresentativeName" value={form.legalRepresentativeName} onChange={(e) => setForm((prev) => ({ ...prev, legalRepresentativeName: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="foundedYear">Año de fundación</Label>
                      <Input id="foundedYear" value={form.foundedYear} onChange={(e) => setForm((prev) => ({ ...prev, foundedYear: e.target.value.replace(/\D/g, '').slice(0, 4) }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="teamSize">Tamaño del equipo</Label>
                      <Select value={form.teamSize} onValueChange={(v) => setForm((prev) => ({ ...prev, teamSize: v }))}>
                        <SelectTrigger id="teamSize" className="w-full">
                          <SelectValue placeholder="Selecciona una opcion" />
                        </SelectTrigger>
                        <SelectContent>
                          {TEAM_SIZE_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className={tabCls('datos')}>
                <SectionHeader icon={Phone} title="Contacto y presencia web" status={sectionCompleteness.contact} />
                <CardContent>
                  <div className={fieldGrid}>
                    <div className="space-y-2">
                      <Label htmlFor="businessPhone">Teléfono</Label>
                      <Input id="businessPhone" value={form.phone} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="website">Sitio web</Label>
                      <Input id="website" maxLength={300} value={form.website} onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))} placeholder="https://..." />
                      {errors.website && <p className="text-xs text-feedback-danger">{errors.website}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="instagram">Instagram</Label>
                      <Input id="instagram" maxLength={100} value={form.instagram} onChange={(e) => setForm((prev) => ({ ...prev, instagram: e.target.value.replace(/^@/, '') }))} placeholder="@usuario" />
                    </div>
                  </div>
                  {registeredSocials.length > 0 && (
                    <div className="mt-4 rounded-xl border border-border-subtle bg-origen-pastel/20 p-3" data-testid="registered-socials">
                      <p className="text-xs font-semibold text-origen-bosque">Redes que indicaste en tu solicitud de alta</p>
                      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        {registeredSocials.map((social) => (
                          <li key={social.label}>
                            <span className="text-text-subtle">{social.label}: </span>
                            {social.href ? (
                              <a href={social.href} target="_blank" rel="noopener noreferrer" className="font-medium text-hoja-tinta underline-offset-2 hover:underline">{social.value}</a>
                            ) : (
                              <span className="font-medium text-origen-bosque">{social.value}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className={tabCls('direcciones')}>
                <SectionHeader icon={MapPin} title="Dirección productiva" status={sectionCompleteness.location} />
                <CardContent>
                  <div className={fieldGrid}>
                    <div className="space-y-2">
                      <Label htmlFor="street">Calle</Label>
                      <Input id="street" value={form.street} onChange={(e) => setForm((prev) => ({ ...prev, street: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="streetNumber">Número</Label>
                      <Input id="streetNumber" value={form.streetNumber} onChange={(e) => setForm((prev) => ({ ...prev, streetNumber: e.target.value }))} />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="streetComplement">Complemento</Label>
                      <Input id="streetComplement" value={form.streetComplement} onChange={(e) => setForm((prev) => ({ ...prev, streetComplement: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="city" className="flex items-center">
                        Ciudad
                        <RequiredFieldIndicator isRequired={isFieldBlocker('location', readinessReport)} />
                      </Label>
                      <Input id="city" value={form.city} onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="province" className="flex items-center">
                        Provincia
                        <RequiredFieldIndicator isRequired={isFieldBlocker('location', readinessReport)} />
                      </Label>
                      <Select value={form.province} onValueChange={(v) => setForm((prev) => ({ ...prev, province: v }))}>
                        <SelectTrigger id="province" className="w-full">
                          <SelectValue placeholder="Selecciona una provincia" />
                        </SelectTrigger>
                        <SelectContent>
                          {PROVINCIAS_ESPANA.map((province) => (
                            <SelectItem key={province} value={province}>{province}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="postalCode" className="flex items-center">
                        Código postal
                        <RequiredFieldIndicator isRequired={isFieldBlocker('location', readinessReport)} />
                      </Label>
                      <Input
                        id="postalCode"
                        value={form.postalCode}
                        onBlur={() => {
                          if (form.postalCode.length === 5 && !form.province) {
                            const suggested = getProvinciaFromCP(form.postalCode);
                            if (suggested) setForm((prev) => ({ ...prev, province: suggested }));
                          }
                        }}
                        onChange={(e) => setForm((prev) => ({ ...prev, postalCode: e.target.value.replace(/\D/g, '').slice(0, 5) }))}
                       
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className={tabCls('direcciones')}>
                <SectionHeader icon={MapPin} title="Dirección de facturación" trailing={<Badge variant="outline" size="xs" className="w-fit">Opcional</Badge>} />
                <CardContent>
                  <div className="space-y-4">
                    <CheckboxWithLabel
                        id="billingAddressSameAsProduction"
                        label="Usar la misma dirección que la productiva"
                        checked={form.billingAddressSameAsProduction}
                        onCheckedChange={(checked) => setForm((prev) => ({ ...prev, billingAddressSameAsProduction: checked === true }))}
                       
                    />

                    {!form.billingAddressSameAsProduction && (
                      <div className={fieldGrid}>
                        <div className="space-y-2">
                          <Label htmlFor="billingStreet">Calle</Label>
                          <Input id="billingStreet" value={form.billingStreet} onChange={(e) => setForm((prev) => ({ ...prev, billingStreet: e.target.value }))} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="billingStreetNumber">Número</Label>
                          <Input id="billingStreetNumber" value={form.billingStreetNumber} onChange={(e) => setForm((prev) => ({ ...prev, billingStreetNumber: e.target.value }))} />
                        </div>
                        <div className="space-y-2 sm:col-span-2">
                          <Label htmlFor="billingStreetComplement">Complemento</Label>
                          <Input id="billingStreetComplement" value={form.billingStreetComplement} onChange={(e) => setForm((prev) => ({ ...prev, billingStreetComplement: e.target.value }))} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="billingCity">Ciudad</Label>
                          <Input id="billingCity" value={form.billingCity} onChange={(e) => setForm((prev) => ({ ...prev, billingCity: e.target.value }))} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="billingProvince">Provincia</Label>
                          <Select value={form.billingProvince} onValueChange={(v) => setForm((prev) => ({ ...prev, billingProvince: v }))}>
                            <SelectTrigger id="billingProvince" className="w-full">
                              <SelectValue placeholder="Selecciona una provincia" />
                            </SelectTrigger>
                            <SelectContent>
                              {PROVINCIAS_ESPANA.map((province) => (
                                <SelectItem key={province} value={province}>{province}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="billingPostalCode">Código postal</Label>
                          <Input id="billingPostalCode" value={form.billingPostalCode} onChange={(e) => setForm((prev) => ({ ...prev, billingPostalCode: e.target.value.replace(/\D/g, '').slice(0, 5) }))} />
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card id="returns" className={cn('scroll-mt-24 lg:col-span-2', tabCls('direcciones'))} data-testid="return-address-card">
                <SectionHeader icon={Undo2} title="Dirección de devoluciones" trailing={<Badge variant={hasReturnAddress(form) ? 'outline' : 'warning'} size="xs" className="w-fit">{hasReturnAddress(form) ? 'Obligatoria' : 'Obligatoria · pendiente'}</Badge>} />
                <CardContent>
                  <div className="space-y-4">
                    <p className="text-sm text-text-subtle leading-relaxed">
                      Es obligatoria para poder marcar pedidos como enviados. Cuando un comprador devuelve un pedido, se le indica esta dirección para que te envíe el producto directamente.
                      Solo se muestra al comprador que ha pedido una devolución.
                    </p>

                    {(
                      <div className="space-y-4">
                                                <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className={TINTED_BUTTON}
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              returnContactName: prev.returnContactName || prev.legalRepresentativeName || prev.businessName,
                              returnStreet: prev.street,
                              returnStreetNumber: prev.streetNumber,
                              returnStreetComplement: prev.streetComplement,
                              returnCity: prev.city,
                              returnProvince: prev.province,
                              returnPostalCode: prev.postalCode,
                            }))
                          }
                        >
                          Usar la dirección de mi negocio
                        </Button>
                      
                        <div className={fieldGrid}>
                          <div className="space-y-2">
                            <Label htmlFor="returnContactName">Persona o nombre en el paquete</Label>
                            <Input id="returnContactName" value={form.returnContactName} onChange={(e) => setForm((prev) => ({ ...prev, returnContactName: e.target.value }))} />
                            {errors.returnContactName && <p className="text-xs text-feedback-danger">{errors.returnContactName}</p>}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="returnPhone">Teléfono (opcional)</Label>
                            <Input id="returnPhone" type="tel" value={form.returnPhone} onChange={(e) => setForm((prev) => ({ ...prev, returnPhone: e.target.value }))} />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="returnStreet">Calle</Label>
                            <Input id="returnStreet" value={form.returnStreet} onChange={(e) => setForm((prev) => ({ ...prev, returnStreet: e.target.value }))} />
                            {errors.returnStreet && <p className="text-xs text-feedback-danger">{errors.returnStreet}</p>}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="returnStreetNumber">Número</Label>
                            <Input id="returnStreetNumber" value={form.returnStreetNumber} onChange={(e) => setForm((prev) => ({ ...prev, returnStreetNumber: e.target.value }))} />
                            {errors.returnStreetNumber && <p className="text-xs text-feedback-danger">{errors.returnStreetNumber}</p>}
                          </div>
                          <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="returnStreetComplement">Complemento (nave, piso…)</Label>
                            <Input id="returnStreetComplement" value={form.returnStreetComplement} onChange={(e) => setForm((prev) => ({ ...prev, returnStreetComplement: e.target.value }))} />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="returnCity">Ciudad</Label>
                            <Input id="returnCity" value={form.returnCity} onChange={(e) => setForm((prev) => ({ ...prev, returnCity: e.target.value }))} />
                            {errors.returnCity && <p className="text-xs text-feedback-danger">{errors.returnCity}</p>}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="returnProvince">Provincia</Label>
                            <Select value={form.returnProvince} onValueChange={(v) => setForm((prev) => ({ ...prev, returnProvince: v }))}>
                              <SelectTrigger id="returnProvince" className="w-full">
                                <SelectValue placeholder="Selecciona una provincia" />
                              </SelectTrigger>
                              <SelectContent>
                                {PROVINCIAS_ESPANA.map((province) => (
                                  <SelectItem key={province} value={province}>{province}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {errors.returnProvince && <p className="text-xs text-feedback-danger">{errors.returnProvince}</p>}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="returnPostalCode">Código postal</Label>
                            <Input id="returnPostalCode" value={form.returnPostalCode} onChange={(e) => setForm((prev) => ({ ...prev, returnPostalCode: e.target.value.replace(/\D/g, '').slice(0, 5) }))} />
                            {errors.returnPostalCode && <p className="text-xs text-feedback-danger">{errors.returnPostalCode}</p>}
                          </div>
                          <div className="space-y-2 sm:col-span-2">
                            <Label htmlFor="returnNotes">Horario e indicaciones de entrega (opcional)</Label>
                            <Textarea id="returnNotes" rows={2} maxLength={300} placeholder="Ej.: lunes a viernes de 9 a 14 h, llamar al timbre de la nave" value={form.returnNotes} onChange={(e) => setForm((prev) => ({ ...prev, returnNotes: e.target.value }))} />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card id="historia" className={cn('scroll-mt-24 lg:col-span-2', tabCls('tienda'))}>
                <SectionHeader icon={FileText} title="Historia y valores" tags={<><Badge variant="warning" size="xs">Eslogan obligatorio</Badge></>} status={sectionCompleteness.story} />
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="tagline" className="flex items-center gap-2">
                      Eslogan <Badge variant="warning" size="xs">Obligatorio</Badge>
                    </Label>
                    <p className="text-xs text-text-subtle" id="tagline-help">Una frase corta que te defina; sale bajo tu nombre en el listado de productores.</p>
                    <Input id="tagline" aria-describedby="tagline-help" aria-invalid={errors.tagline ? true : undefined} required maxLength={150} value={form.tagline} onChange={(e) => setForm((prev) => ({ ...prev, tagline: e.target.value }))} />
                    {errors.tagline && <p className="text-xs text-feedback-danger">{errors.tagline}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="businessDescription" className="flex items-center">
                      Descripción
                    </Label>
                    <Textarea id="businessDescription" maxLength={2000} value={form.description} onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))} rows={5} />
                    {errors.description && <p className="text-xs text-feedback-danger">{errors.description}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="introVideoUrl">Vídeo de presentación</Label>
                    <Input id="introVideoUrl" maxLength={500} value={form.introVideoUrl} onChange={(e) => setForm((prev) => ({ ...prev, introVideoUrl: e.target.value }))} placeholder="https://youtube.com/watch?v=..." />
                    {errors.introVideoUrl && <p className="text-xs text-feedback-danger">{errors.introVideoUrl}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="productionPhilosophy">Filosofía de producción</Label>
                    <Textarea id="productionPhilosophy" maxLength={1000} value={form.productionPhilosophy} onChange={(e) => setForm((prev) => ({ ...prev, productionPhilosophy: e.target.value }))} rows={4} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="animalWelfare" className="flex items-center gap-2">
                      Bienestar animal
                      <Badge variant="neutral" size="xs">Si aplica</Badge>
                    </Label>
                    <Textarea id="animalWelfare" maxLength={1000} value={form.animalWelfare} onChange={(e) => setForm((prev) => ({ ...prev, animalWelfare: e.target.value }))} rows={3} placeholder="Cría en libertad, alimentación natural, sin antibióticos…" />
                    <p className="text-xs text-muted-foreground">Solo si tu negocio trabaja con animales: condiciones de cría y cuidados.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Valores</Label>
                    <ToggleGroup
                      type="multiple"
                      variant="pill"
                      size="sm"
                      value={form.values}
                      onValueChange={(next) => setForm((prev) => ({ ...prev, values: Array.isArray(next) ? next : [next] }))}
                      className="gap-2"
                    >
                      {CORE_VALUES.map((value) => (
                        <ToggleGroupItem key={value.id} value={value.id}>
                          {value.label}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                </CardContent>
              </Card>

              <Card id="galeria" className={cn('scroll-mt-24 lg:col-span-2', tabCls('tienda'))}>
                <SectionHeader icon={Images} title="Fotos de tu proyecto" tags={<Badge variant="neutral" size="xs">Opcional</Badge>}>
                  <CardDescription size="sm">
                    Se muestran en tu página pública. Ordénalas como quieras que las vea el cliente. Los cambios se publican al guardar.
                  </CardDescription>
                </SectionHeader>
                <CardContent className="space-y-8">
                  <section aria-labelledby="galeria-proceso-titulo" className="space-y-3">
                    <div>
                      <h3 id="galeria-proceso-titulo" className="text-sm font-semibold text-origen-bosque">Proceso de elaboración</h3>
                      <p className="text-xs text-text-subtle">Imágenes de cómo trabajas: el obrador, las técnicas, los productos en marcha. Que sean tuyas y reales.</p>
                    </div>
                    <ProfileImageManager
                      id="galleryImages"
                      items={form.galleryImages}
                      onChange={(items) => setForm((prev) => ({ ...prev, galleryImages: items }))}
                      max={PROFILE_IMAGE_COLLECTIONS.galleryImages.max}
                      editable
                      altPrefix={`Proceso de elaboración de ${form.businessName || 'tu negocio'}, foto`}
                      emptyLabel="Aún no has añadido fotos del proceso."
                      qualityRequirement={IMAGE_QUALITY_PRESETS.productionGallery}
                      uploadingIds={uploadingImageIds}
                      errors={imageErrors}
                    />
                  </section>

                  <section aria-labelledby="galeria-entorno-titulo" className="space-y-3">
                    <div>
                      <h3 id="galeria-entorno-titulo" className="text-sm font-semibold text-origen-bosque">Entorno y obrador</h3>
                      <p className="text-xs text-text-subtle">El lugar donde produces: campo, granja, taller o tienda.</p>
                    </div>
                    <ProfileImageManager
                      id="locationImages"
                      items={form.locationImages}
                      onChange={(items) => setForm((prev) => ({ ...prev, locationImages: items }))}
                      max={PROFILE_IMAGE_COLLECTIONS.locationImages.max}
                      editable
                      altPrefix={`Entorno de ${form.businessName || 'tu negocio'}, foto`}
                      emptyLabel="Aún no has añadido fotos del entorno."
                      qualityRequirement={IMAGE_QUALITY_PRESETS.profileGallery}
                      uploadingIds={uploadingImageIds}
                      errors={imageErrors}
                    />
                  </section>

                  <section aria-labelledby="galeria-equipo-titulo" className="space-y-3">
                    <div>
                      <h3 id="galeria-equipo-titulo" className="text-sm font-semibold text-origen-bosque">Equipo</h3>
                      <p className="text-xs text-text-subtle">Las personas detrás de tus productos. Generan confianza.</p>
                    </div>
                    <ProfileImageManager
                      id="teamPhotos"
                      items={form.teamPhotos}
                      onChange={(items) => setForm((prev) => ({ ...prev, teamPhotos: items }))}
                      max={PROFILE_IMAGE_COLLECTIONS.teamPhotos.max}
                      editable
                      altPrefix={`Equipo de ${form.businessName || 'tu negocio'}, foto`}
                      emptyLabel="Aún no has añadido fotos del equipo."
                      qualityRequirement={IMAGE_QUALITY_PRESETS.profileGallery}
                      uploadingIds={uploadingImageIds}
                      errors={imageErrors}
                    />
                  </section>
                </CardContent>
              </Card>

              <Card className={cn('lg:col-span-2', tabCls('tienda'))}>
                <SectionHeader icon={Tags} title="Categorías" tags={<><RequiredFieldIndicator isRequired={isFieldBlocker('categories', readinessReport)} /></>} status={sectionCompleteness.categories} />
                <CardContent>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {form.categories.map((cat) => (
                      <Badge key={cat} variant="leaf" size="md" className="px-3 py-1.5">
                        {categoryName(cat)}
                                                <button
                          type="button"
                          className="ml-2 p-0.5 rounded-full hover:text-feedback-danger"
                          onClick={() => handleRemoveCategory(cat)}
                          aria-label={`Eliminar categoría ${categoryName(cat)}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      
                      </Badge>
                    ))}
                  </div>

                                    <>
                    <ToggleGroup
                      type="multiple"
                      variant="pill"
                      size="sm"
                      value={form.categories.filter((cat) => PRODUCER_CATEGORIES.some((c) => c.id === cat))}
                      onValueChange={(next) => {
                        const selected = Array.isArray(next) ? next : [next];
                        // Preservar categorías de texto libre legadas (ya no se pueden añadir nuevas desde UI,
                        // pero mantener las existentes hasta que exista una decisión de migración)
                        const legacyFreeTextCategories = form.categories.filter(
                          (cat) => !PRODUCER_CATEGORIES.some((c) => c.id === cat)
                        );
                        setForm((prev) => ({ ...prev, categories: [...legacyFreeTextCategories, ...selected] }));
                      }}
                      className="gap-2 mb-3"
                    >
                      {PRODUCER_CATEGORIES.map((category) => (
                        <ToggleGroupItem key={category.id} value={category.id}>
                          {category.name}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </>
                
                </CardContent>
              </Card>
              </div>
          </motion.div>
        </div>
      </div>

      {/* Barra de guardado sticky – todos los breakpoints, para no obligar a volver
          arriba al editar secciones bajas de la pantalla (Categorías, Historia, etc.) */}
      <HideBottomTabBar />
      <div className={`fixed left-0 right-0 ${appShellBottomOffsetClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} lg:bottom-6 z-30 px-4 sm:px-6`}>
        <ProfileStepBar
          onBack={previous ? handleBack : undefined}
          onNext={handleSave}
          nextLabel={next ? 'Guardar y continuar' : 'Guardar'}
          isSaving={isSaving}
          disabled={isUploadingBanner || isUploadingLogo || isUploadingImages}
          status={isUploadingImages ? 'Subiendo fotos… no cierres la página.' : isDirty ? 'Tienes cambios sin guardar.' : null}
        />
      </div>
    </div>
  );
}
