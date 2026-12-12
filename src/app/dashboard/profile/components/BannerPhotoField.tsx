'use client';

import { ADS_ENABLED } from '@/lib/ads-enabled';
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, Loader2, RefreshCw, Wand2 } from 'lucide-react';
import { assessBannerPhoto, type BannerPhotoVerdict } from '@/lib/profile/banner-photo';
import { describeBannerRequirement } from '@/lib/profile/banner-spec';
import { BannerHeroPreview } from './BannerHeroPreview';

interface Props {
  file: File | null;
  verdict: BannerPhotoVerdict | null;
  onChange: (file: File | null, verdict: BannerPhotoVerdict | null) => void;
  disabled?: boolean;
}

/**
 * Foto de cabecera del paquete «Crear mi perfil con IA»: obligatoria y horizontal (se muestra así en el perfil y en las
 * secciones de publicidad). Muestra la medida exigida, comprueba la foto al elegirla y enseña una vista previa con
 * spinner mientras se lee y se carga. Una foto que no es horizontal se acepta si es grande: el asistente la ajusta.
 */
export function BannerPhotoField({ file, verdict, onChange, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [checking, setChecking] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoaded, setPreviewLoaded] = useState(false);

  useEffect(() => {
    if (!file || verdict?.kind === 'error') {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setPreviewLoaded(false);
    return () => URL.revokeObjectURL(url);
  }, [file, verdict]);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setChecking(true);
    try {
      const result = await assessBannerPhoto(picked);
      onChange(result.kind === 'error' ? null : picked, result);
    } finally {
      setChecking(false);
    }
  }

  const hasPhoto = !!file && verdict && verdict.kind !== 'error';

  return (
    <div className="space-y-3" data-testid="banner-photo-field">
      <div className="rounded-xl bg-origen-pastel/40 p-3 text-sm text-origen-oscuro">
        <p className="font-semibold text-origen-bosque">La foto tiene que ser horizontal</p>
        <p className="mt-0.5">
          Tu foto de cabecera se muestra en horizontal en tu perfil{ADS_ENABLED ? ' y en la publicidad' : ''}. {describeBannerRequirement()}. Si tu foto no es horizontal, el asistente la ajusta por
          ti sin deformarla, sin coste extra.
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label="Subir la foto de cabecera"
        onChange={(e) => void pick(e)}
        disabled={disabled || checking}
      />

      {checking && (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-border-subtle bg-surface-alt p-4 text-sm text-text-subtle">
          <Loader2 className="h-5 w-5 animate-spin text-hoja-tinta" aria-hidden="true" />
          Leyendo la foto…
        </div>
      )}

      {!checking && verdict?.kind === 'error' && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-feedback-danger/30 bg-feedback-danger-subtle p-4 text-sm text-feedback-danger-text">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>{verdict.message}</p>
        </div>
      )}

      {!checking && hasPhoto && previewUrl && verdict?.kind === 'ok' && (
        <div className="space-y-2">
          <BannerHeroPreview src={previewUrl} width={verdict.width} height={verdict.height} />
          <p className="flex items-center gap-2 text-sm font-medium text-feedback-success-text">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> Foto válida ({verdict.width}×{verdict.height} px).
          </p>
        </div>
      )}

      {!checking && hasPhoto && previewUrl && verdict?.kind === 'adjust' && (
        <div className="space-y-2">
          <div className="relative aspect-[3/1] w-full overflow-hidden rounded-xl border border-border-subtle bg-surface">
            {!previewLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-surface" role="status">
                <Loader2 className="h-6 w-6 animate-spin text-hoja-tinta" aria-hidden="true" />
                <span className="sr-only">Cargando la vista previa…</span>
              </div>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Vista previa de la foto de cabecera"
              onLoad={() => setPreviewLoaded(true)}
              className={`h-full w-full object-cover transition-opacity ${previewLoaded ? 'opacity-100' : 'opacity-0'}`}
            />
          </div>
          {verdict?.kind === 'adjust' && (
            <p className="flex items-start gap-2 text-sm font-medium text-feedback-warning-text">
              <Wand2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Esta foto no tiene las proporciones de una cabecera ({verdict.width}×{verdict.height} px): si la usáramos tal cual, podría verse
                recortada o perder calidad. El asistente la ajustará al crear tu perfil, sin deformarla, y verás el resultado antes de guardar.
              </span>
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || checking}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-origen-pastel/60 px-4 py-2 text-sm font-semibold text-hoja-tinta transition-colors hover:bg-origen-pastel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:opacity-60 sm:w-auto"
      >
        {hasPhoto ? <RefreshCw className="h-4 w-4" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
        {hasPhoto || verdict?.kind === 'error' ? 'Elegir otra foto' : 'Elegir la foto de cabecera'}
      </button>
    </div>
  );
}
