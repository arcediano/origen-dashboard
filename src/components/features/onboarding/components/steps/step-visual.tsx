/**
 * @file step-visual.tsx
 * @description Paso 2 del onboarding: perfil visual (logo, cabecera, fotos del equipo y vídeo).
 */

'use client';

import * as React from 'react';
import { Input } from '@arcediano/ux-library';
import { FileUpload } from '@/components/shared';
import { IMAGE_QUALITY_PRESETS, getImageQualityHint } from '@/lib/validations/image-quality';
import { checkBannerFile } from '@/lib/validations/banner-check';
import { BannerFormatAssist } from '@/app/dashboard/profile/components/BannerFormatAssist';
import { getVideoEmbedUrl, isValidVideoUrl } from '@/lib/onboarding/video';
import type { VisualData } from '@/lib/onboarding/types';
import { cn } from '@/lib/utils';
import { Camera, ChevronDown, Image as ImageIcon, Sparkles, Users, Video } from 'lucide-react';
import { STORIES_SECTION_NAME } from '@/lib/profile/visibility';
import { MAX_TAGLINE_LENGTH, MIN_TAGLINE_LENGTH } from '@/lib/profile/tagline';
import { FieldError, FileRow, OptionalBadge } from '../FormBits';
import { StepSection } from '../StepSection';

export type { VisualData as EnhancedVisualData };

export interface EnhancedStep2VisualProps {
  data: VisualData;
  onChange: (data: VisualData) => void;
  errors?: Record<string, string>;
  /** Nombre del negocio (de la cuenta) para la vista previa de la tienda. */
  businessName?: string;
}

/** Cómo se verá su tienda en el listado de productores: cabecera, logo, nombre y eslogan, al instante. */
function StorePreview({ name, tagline, logoSrc, bannerSrc }: { name?: string; tagline?: string; logoSrc: string | null; bannerSrc: string | null }) {
  return (
    <section aria-label="Así te verán los compradores" data-testid="store-preview" className="overflow-hidden rounded-2xl border border-border bg-surface-alt shadow-xs">
      <p className="px-4 pt-3 text-xs font-semibold uppercase tracking-wide text-text-subtle sm:px-5">Así te verán los compradores</p>
      <div className="p-3 sm:p-4">
        <div className="overflow-hidden rounded-xl border border-border-subtle bg-surface">
          <div className={cn('h-20 w-full sm:h-28', !bannerSrc && 'bg-linear-to-br from-origen-pino to-origen-bosque')}>
            {bannerSrc && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={bannerSrc} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="px-4 pb-4">
            <div className={cn('-mt-7 flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border-2 border-surface-alt shadow-sm', logoSrc ? 'bg-surface-alt' : 'bg-origen-pastel')}>
              {logoSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoSrc} alt="" className="h-full w-full object-contain" />
              ) : (
                <ImageIcon className="h-6 w-6 text-hoja-tinta" aria-hidden="true" />
              )}
            </div>
            <p className="mt-2 truncate text-base font-semibold text-origen-bosque">{name?.trim() || 'Nombre de tu negocio'}</p>
            <p className={cn('line-clamp-2 text-sm', tagline?.trim() ? 'text-text-subtle' : 'text-text-disabled')}>{tagline?.trim() || 'Tu eslogan aparecerá aquí'}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

const kb = (size: number) => (size > 0 ? `${(size / 1024).toFixed(1)} KB` : undefined);

export function EnhancedStep2Visual({ data, onChange, errors = {}, businessName }: EnhancedStep2VisualProps) {
  const [videoExpanded, setVideoExpanded] = React.useState(Boolean(data.introVideo));
  const update = (patch: Partial<VisualData>) => onChange({ ...data, ...patch });
  // Cabecera rechazada (no panorámica o pequeña): se enseña el motivo y el asistente puede darle formato.
  const [bannerIssue, setBannerIssue] = React.useState<{ file: File; message: string; adaptable: boolean } | null>(null);
  const acceptBanner = (file: File) => {
    setBannerIssue(null);
    update({
      banner: {
        id: `banner-${Date.now()}`,
        file,
        name: file.name,
        size: file.size,
        type: file.type,
        preview: URL.createObjectURL(file),
        status: 'pending',
      },
    });
  };

  const video = data.introVideo?.trim() ?? '';
  const videoValid = video !== '' && isValidVideoUrl(video);
  const embedUrl = videoValid ? getVideoEmbedUrl(video) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl bg-origen-pastel/60 p-4 text-sm text-origen-oscuro" data-testid="visibility-tip">
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-hoja-tinta" aria-hidden="true" />
        <p>
          <strong>Quien tiene una buena cabecera y una frase que le define se ve más</strong> en la sección Productores y puede salir en «{STORIES_SECTION_NAME}».
          Escribe tu eslogan (obligatorio) y sube el logo y la cabecera; tus valores y tu historia los completas después en tu perfil.
        </p>
      </div>

      <StorePreview
        name={businessName}
        tagline={data.tagline}
        logoSrc={data.logo?.preview ?? data.logo?.url ?? null}
        bannerSrc={data.banner?.preview ?? data.banner?.url ?? null}
      />

      {/* ── Eslogan (obligatorio) ──────────────────────────────────────── */}
      <StepSection
        icon={<Sparkles className="h-5 w-5" />}
        title="Tu eslogan"
        description="Obligatorio. Una frase corta que te defina; sale bajo tu nombre en el listado de productores y es lo primero que leen los compradores."
      >
        <div id="onb-tagline" tabIndex={-1} className="space-y-2 focus:outline-hidden">
          <label htmlFor="onb-tagline-input" className="sr-only">Eslogan del negocio</label>
          <Input
            id="onb-tagline-input"
            value={data.tagline ?? ''}
            maxLength={MAX_TAGLINE_LENGTH}
            placeholder="Ej.: Queso de cabra artesano desde 1990"
            aria-required="true"
            aria-invalid={errors['onb-tagline'] ? true : undefined}
            onChange={(e) => update({ tagline: e.target.value })}
          />
          <p className="text-xs text-text-subtle">{(data.tagline ?? '').length}/{MAX_TAGLINE_LENGTH} · mínimo {MIN_TAGLINE_LENGTH} caracteres</p>
          <FieldError>{errors['onb-tagline']}</FieldError>
        </div>
      </StepSection>

      {/* ── Logo (obligatorio) ──────────────────────────────────────────── */}
      <StepSection
        icon={<ImageIcon className="h-5 w-5" />}
        title="Logo del negocio"
        description="Obligatorio. Un fondo transparente queda mejor."
      >
        <div id="onb-logo" tabIndex={-1} className="space-y-2 focus:outline-hidden">
          {data.logo ? (
            <FileRow
              name={data.logo.name}
              meta={kb(data.logo.size)}
              removeLabel="Quitar el logo"
              onRemove={() => update({ logo: null })}
              leading={
                // eslint-disable-next-line @next/next/no-img-element
                <img src={data.logo.preview ?? data.logo.url ?? ''} alt="Vista previa del logo" className="h-full w-full bg-surface-alt object-contain" />
              }
            />
          ) : (
            <FileUpload
              compact
              optimizeImages
              title="Sube tu logo"
              value={[]}
              onChange={(files) => files[0] && update({ logo: files[0] })}
              helperText="Mejor cuadrado y con el fondo transparente (PNG). Se ve pequeño, así que prioriza que se lea bien."
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple={false}
              maxSize={2}
              qualityRequirement={IMAGE_QUALITY_PRESETS.businessLogo}
              dimensionsHint={getImageQualityHint(IMAGE_QUALITY_PRESETS.businessLogo)}
            />
          )}
          <FieldError>{errors['onb-logo']}</FieldError>
        </div>
      </StepSection>

      {/* ── Cabecera (opcional) ─────────────────────────────────────────── */}
      <StepSection
        icon={<Camera className="h-5 w-5" />}
        title="Imagen de cabecera"
        description="Una foto panorámica (horizontal) y nítida para la parte superior de tu tienda. No sirve una imagen cuadrada. Sin ella no podrás salir en «Historias que merece la pena conocer», la zona destacada de la sección Productores."
        badge={<OptionalBadge />}
      >
        {data.banner ? (
          <div className="space-y-3">
            <div className="h-28 w-full overflow-hidden rounded-xl border border-border bg-surface sm:h-36">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={data.banner.preview ?? data.banner.url ?? ''} alt="Vista previa de la cabecera" className="h-full w-full object-cover" />
            </div>
            <FileRow
              name={data.banner.name}
              meta={kb(data.banner.size)}
              removeLabel="Quitar la imagen de cabecera"
              onRemove={() => update({ banner: null })}
            />
          </div>
        ) : (
          <>
          <FileUpload
            optimizeImages
            title="Sube tu imagen de cabecera"
            value={[]}
            onChange={async (files) => {
              const picked = files[0];
              if (!picked) return;
              const check = picked.file ? await checkBannerFile(picked.file) : ({ ok: true } as const);
              if (!check.ok && picked.file) {
                setBannerIssue({ file: picked.file, message: check.message, adaptable: check.adaptable });
                return;
              }
              setBannerIssue(null);
              update({ banner: picked });
            }}
            helperText="Horizontal y nítida. En el móvil se recorta por los lados: coloca lo importante en el centro."
            accept="image/jpeg,image/png,image/webp"
            multiple={false}
            maxSize={5}
            dimensionsHint={getImageQualityHint(IMAGE_QUALITY_PRESETS.profileBanner)}
          />
          {bannerIssue && (
            <div className="mt-3">
              <BannerFormatAssist
                file={bannerIssue.file}
                message={bannerIssue.message}
                canAdapt={bannerIssue.adaptable}
                onAdapted={acceptBanner}
                onDismiss={() => setBannerIssue(null)}
              />
            </div>
          )}
          </>
        )}
      </StepSection>

      {/* ── Fotos del equipo (opcional) ─────────────────────────────────── */}
      <StepSection
        icon={<Users className="h-5 w-5" />}
        title="Fotos del equipo"
        description="Hasta 3 fotos de las personas detrás de tus productos. Aparecen en tu perfil público y generan confianza."
        badge={<OptionalBadge />}
      >
        <FileUpload
          optimizeImages
          title="Sube fotos del equipo"
          value={data.teamPhotos}
          onChange={(files) => update({ teamPhotos: files })}
          helperText="Vale una foto del móvil, vertical u horizontal. Las reducimos nosotros si pesan mucho. Hasta 3."
          accept="image/jpeg,image/png,image/webp"
          multiple
          maxFiles={3}
          maxSize={12}
          qualityRequirement={IMAGE_QUALITY_PRESETS.profileGallery}
          dimensionsHint={getImageQualityHint(IMAGE_QUALITY_PRESETS.profileGallery)}
        />
      </StepSection>

      {/* ── Fotos del entorno (opcional) ────────────────────────────────── */}
      <StepSection
        icon={<Camera className="h-5 w-5" />}
        title="Fotos del entorno"
        description="Tu huerta, taller o establecimiento (hasta 10). Enseñan dónde y cómo trabajas y dan confianza al comprador."
        badge={<OptionalBadge />}
      >
        <FileUpload
          optimizeImages
          title="Sube fotos de tu entorno"
          value={data.locationImages}
          onChange={(files) => update({ locationImages: files })}
          helperText="Vale una foto del móvil, vertical u horizontal. Las reducimos nosotros si pesan mucho."
          accept="image/jpeg,image/png,image/webp"
          multiple
          maxFiles={10}
          maxSize={12}
          qualityRequirement={IMAGE_QUALITY_PRESETS.profileGallery}
          dimensionsHint={getImageQualityHint(IMAGE_QUALITY_PRESETS.profileGallery)}
        />
      </StepSection>

      {/* ── Vídeo de presentación (opcional, plegado) ───────────────────── */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface-alt shadow-xs">
        <button
          type="button"
          onClick={() => setVideoExpanded((e) => !e)}
          aria-expanded={videoExpanded}
          aria-controls="onb-video-panel"
          className="flex min-h-11 w-full items-center justify-between gap-3 p-4 text-left sm:p-5"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-origen-pradera/20 to-origen-hoja/20 text-hoja-tinta">
              <Video className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-semibold leading-tight text-origen-bosque">Vídeo de presentación</span>
                <OptionalBadge />
              </span>
              <span className="block text-xs text-text-subtle sm:text-sm">Enlace de YouTube o Vimeo.</span>
            </span>
          </span>
          <ChevronDown className={cn('h-4 w-4 shrink-0 text-text-subtle transition-transform', videoExpanded && 'rotate-180')} />
        </button>
        {videoExpanded && (
          <div id="onb-video-panel" className="space-y-3 border-t border-border-subtle p-4 sm:p-5">
            <Input
              id="onb-video"
              label="Enlace del vídeo"
              value={data.introVideo || ''}
              onChange={(e) => update({ introVideo: e.target.value })}
              placeholder="https://youtube.com/watch?v=… o https://vimeo.com/…"
              inputMode="url"
              error={video && !videoValid ? 'Introduce un enlace válido de YouTube o Vimeo.' : errors['onb-video']}
            />
            {embedUrl && (
              <div className="aspect-video overflow-hidden rounded-xl border border-border bg-black">
                <iframe src={embedUrl} className="h-full w-full" allowFullScreen title="Vista previa del vídeo" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

EnhancedStep2Visual.displayName = 'EnhancedStep2Visual';

export default EnhancedStep2Visual;
