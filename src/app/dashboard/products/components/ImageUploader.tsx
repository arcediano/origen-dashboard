/**
 * @file ImageUploader.tsx
 * @description Componente para subir imágenes - USA ProductImage
 */

'use client';

import React, { useCallback, useState } from 'react';
import { type FileRejection, useDropzone } from 'react-dropzone';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@arcediano/ux-library';
import {
  buildImageAspectRatioError,
  buildImageResolutionError,
  getImageDimensions,
  getImageQualityHint,
  type ImageQualityRequirement,
} from '@/lib/validations/image-quality';
import { Upload, X, Image as ImageIcon, Star, Sparkles, Loader2 } from 'lucide-react';
import { type ProductImage } from '@/types/product';
import { AiAssistError, adaptPhotoWithAi, getAiAssistQuota } from '@/lib/api/ai-assist';
import type { AiAssistQuota } from '@/lib/ai-assist/label-proposal';
import { AddCreditsModal } from './ai-onboarding/AddCreditsModal';
import { AiProgressSteps, useStageProgress } from './ai-onboarding/AiProgressSteps';
import { AI_CREDIT_COST, creditsLabel } from '@/lib/ai-assist/credit-costs';
import { MAIN_PHOTO_WHITE_ERROR, hasWhiteStudioBackground } from '@/lib/validations/white-background';

// ============================================================================
// TIPOS
// ============================================================================

export interface ImageUploaderProps {
  /** Array de imágenes (usa el mismo tipo que el producto) */
  value: ProductImage[];
  /** Callback cuando cambian las imágenes */
  onChange: (images: ProductImage[]) => void;
  /** Número máximo de archivos */
  maxFiles?: number;
  /** Tamaño máximo por archivo en MB */
  maxSize?: number;
  /** Mostrar badge de imagen principal */
  showMainBadge?: boolean;
  /** Texto del botón de subida */
  uploadButtonText?: string;
  /** Clase CSS adicional */
  className?: string;
  /** Aceptar solo imágenes */
  accept?: Record<string, string[]>;
  /** Regla de calidad de imagen para superficies publicas */
  qualityRequirement?: ImageQualityRequirement;
  /**
   * Ofrece "Adaptar con IA" (1 crédito, solo si sale válida) cuando una foto
   * se rechaza por proporción o resolución.
   */
  allowAiAdapt?: boolean;
  /**
   * `create` (alta): «Adaptar con IA» deja la foto cuadrada y con fondo blanco (1 crédito).
   * `edit` (producto ya creado): la IA solo corrige luz y formato, nunca el fondo (también 1 crédito), y la foto
   * principal debe ser de estudio con fondo blanco (si no, error y sin cobrar).
   */
  mode?: 'create' | 'edit';
}

/** Por debajo de este lado la IA no puede rescatar la foto (el servidor también lo rechaza). */
const AI_ADAPT_MIN_SIDE_PX = 200;

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export function ImageUploader({
  value = [],
  onChange,
  maxFiles = 5,
  maxSize = 10,
  showMainBadge = true,
  uploadButtonText = "Arrastra o haz clic para subir imágenes",
  className,
  qualityRequirement,
  allowAiAdapt = false,
  mode = 'create',
  accept = {
    'image/*': ['.jpeg', '.jpg', '.png', '.webp', '.gif']
  }
}: ImageUploaderProps) {
  const [error, setError] = useState<string | null>(null);
  const [adaptable, setAdaptable] = useState<{ file: File; width: number; height: number } | null>(null);
  const [adapting, setAdapting] = useState(false);
  const [quota, setQuota] = useState<AiAssistQuota | null>(null);
  const [showCredits, setShowCredits] = useState(false);
  const [adaptedNotice, setAdaptedNotice] = useState<string | null>(null);

  const isEdit = mode === 'edit';
  const adaptStages = isEdit
    ? ['Preparando tu foto', 'Corrigiendo luz y formato']
    : ['Preparando tu foto', 'Dejándola cuadrada y con fondo blanco', 'Comprobando que sigue siendo tu producto'];
  const adaptStage = useStageProgress(adaptStages.length, 8000, adapting);

  const refreshQuota = useCallback(() => {
    getAiAssistQuota()
      .then(setQuota)
      .catch(() => undefined);
  }, []);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setError(null);
    setAdaptable(null);
    setAdaptedNotice(null);

    const newImages: ProductImage[] = [];
    const errors: string[] = [];
    let adaptCandidate: { file: File; width: number; height: number } | null = null;

    for (const [index, file] of acceptedFiles.entries()) {
      let dimensions;

      if (qualityRequirement) {
        try {
          dimensions = await getImageDimensions(file);

          // Orden igual que en el uploader compartido (file-upload.tsx):
          // proporción antes que resolución (petición del humano,
          // 2026-10-17, guía de imágenes A.1 — hasta ahora `ImageUploader`
          // no comprobaba `aspectRatio` en absoluto, a diferencia de
          // `FileUpload`; una foto de producto claramente rectangular
          // pasaba sin aviso si cumplía la resolución mínima).
          const ratioError = buildImageAspectRatioError(file.name, dimensions, qualityRequirement);
          const canAdapt =
            allowAiAdapt && Math.min(dimensions.width, dimensions.height) >= AI_ADAPT_MIN_SIDE_PX;
          if (ratioError) {
            errors.push(ratioError);
            if (canAdapt && !adaptCandidate) adaptCandidate = { file, ...dimensions };
            continue;
          }

          if (
            dimensions.width < qualityRequirement.minDimensions.width ||
            dimensions.height < qualityRequirement.minDimensions.height
          ) {
            errors.push(buildImageResolutionError(file.name, dimensions, qualityRequirement));
            if (canAdapt && !adaptCandidate) adaptCandidate = { file, ...dimensions };
            continue;
          }
        } catch {
          errors.push(`No hemos podido comprobar la resolucion de "${file.name}". Intentalo con otra imagen.`);
          continue;
        }
      }

      // Edición: la foto principal solo puede ser de estudio con fondo blanco (las secundarias pueden tener cualquier fondo).
      if (isEdit && value.length === 0 && index === 0 && (await hasWhiteStudioBackground(file)) === false) {
        errors.push(MAIN_PHOTO_WHITE_ERROR);
        continue;
      }

      newImages.push({
        id: `temp-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 7)}`,
        url: URL.createObjectURL(file),
        file,
        isMain: value.length === 0 && index === 0,
        sortOrder: value.length + index,
        uploading: false,
        progress: 0,
        size: file.size,
        type: file.type,
        width: dimensions?.width,
        height: dimensions?.height,
      });
    }

    if (errors.length > 0) {
      setError(errors[0]);
    }
    if (adaptCandidate) {
      setAdaptable(adaptCandidate);
      refreshQuota();
    }

    if (newImages.length > 0) {
      onChange([...value, ...newImages]);
    }
  }, [qualityRequirement, allowAiAdapt, isEdit, refreshQuota, value, onChange]);

  const handleDropRejected = useCallback((rejections: FileRejection[]) => {
    const firstRejection = rejections[0];
    const firstError = firstRejection?.errors[0];

    if (!firstError) {
      setError('No hemos podido subir esa imagen. Intentalo de nuevo.');
      return;
    }

    switch (firstError.code) {
      case 'file-too-large':
        setError(`La imagen "${firstRejection.file.name}" supera el limite de ${maxSize} MB.`);
        break;
      case 'too-many-files':
        setError(`Solo puedes subir hasta ${maxFiles} imagenes en este bloque.`);
        break;
      case 'file-invalid-type':
        setError(`El archivo "${firstRejection.file.name}" no tiene un formato valido. Usa JPG, PNG, WebP o GIF.`);
        break;
      default:
        setError(`No hemos podido subir "${firstRejection.file.name}". Revisa el archivo e intentalo de nuevo.`);
    }
  }, [maxFiles, maxSize]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected: handleDropRejected,
    accept,
    maxFiles: maxFiles - value.length,
    maxSize: maxSize * 1024 * 1024,
    disabled: value.length >= maxFiles,
  });

  const remainingCredits = quota ? Math.max(0, quota.total - quota.used) : null;

  const handleAdaptWithAi = async () => {
    if (!adaptable || adapting) return;
    if (quota && quota.total - quota.used < AI_CREDIT_COST.PHOTO) {
      setShowCredits(true);
      return;
    }
    // En edición el fondo no se toca: si la foto va a ser la principal y no es de estudio con fondo blanco, se avisa ANTES
    // de llamar a la IA para no cobrar un crédito por algo que no se va a poder usar.
    if (isEdit && value.length === 0 && (await hasWhiteStudioBackground(adaptable.file)) === false) {
      setError(MAIN_PHOTO_WHITE_ERROR);
      setAdaptable(null);
      return;
    }
    setAdapting(true);
    try {
      const adapted = await adaptPhotoWithAi(adaptable.file, mode);
      if (isEdit && value.length === 0 && (await hasWhiteStudioBackground(adapted)) === false) {
        setError(MAIN_PHOTO_WHITE_ERROR);
        setAdaptable(null);
        return;
      }
      const image: ProductImage = {
        id: `temp-${Date.now()}-ai-${Math.random().toString(36).substring(2, 7)}`,
        url: URL.createObjectURL(adapted),
        file: adapted,
        isMain: value.length === 0,
        sortOrder: value.length,
        uploading: false,
        progress: 0,
        size: adapted.size,
        type: adapted.type,
        width: 2000,
        height: 2000,
      };
      onChange([...value, image]);
      setAdaptable(null);
      setError(null);
      const left = Math.max(0, (remainingCredits ?? AI_CREDIT_COST.PHOTO) - AI_CREDIT_COST.PHOTO);
      setAdaptedNotice(
        `${isEdit ? 'Foto mejorada (luz y formato) y añadida; no se ha cambiado el fondo.' : 'Foto adaptada y añadida.'} Se ${AI_CREDIT_COST.PHOTO === 1 ? 'ha usado' : 'han usado'} ${creditsLabel(AI_CREDIT_COST.PHOTO)}` +
          (remainingCredits !== null ? ` · te ${left === 1 ? 'queda' : 'quedan'} ${creditsLabel(left)}.` : '.'),
      );
      refreshQuota();
    } catch (e) {
      if (e instanceof AiAssistError && e.code === 'AI_PRODUCER_QUOTA_EXCEEDED') {
        setShowCredits(true);
      } else {
        setError(
          e instanceof AiAssistError
            ? e.message
            : 'No hemos podido adaptar la foto. No se ha gastado ningún crédito.',
        );
      }
    } finally {
      setAdapting(false);
    }
  };


  const handleRemove = (id: string) => {
    const imageToRemove = value.find(img => img.id === id);
    if (imageToRemove?.url.startsWith('blob:')) {
      URL.revokeObjectURL(imageToRemove.url);
    }
    onChange(value.filter(img => img.id !== id));
  };

  const handleSetMain = async (id: string) => {
    if (isEdit) {
      const candidate = value.find((img) => img.id === id);
      const source = candidate?.file ?? candidate?.url;
      if (source && (await hasWhiteStudioBackground(source)) === false) {
        setError(MAIN_PHOTO_WHITE_ERROR);
        return;
      }
      setError(null);
    }
    onChange(value.map(img => ({
      ...img,
      isMain: img.id === id,
    })));
  };

  const handleCaptionChange = (id: string, caption: string) => {
    onChange(value.map(img =>
      img.id === id ? { ...img, caption } : img
    ));
  };

  return (
    <div className={cn('space-y-4', className)}>
      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-xl p-6 transition-colors cursor-pointer',
          isDragActive
            ? 'border-origen-pradera bg-origen-pradera/5'
            : 'border-border hover:border-origen-pradera/50 hover:bg-surface',
          value.length >= maxFiles && 'opacity-50 cursor-not-allowed'
        )}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center text-center">
          <Upload className="w-8 h-8 text-text-subtle mb-2" />
          <p className="text-sm font-medium text-foreground">
            {isDragActive ? 'Suelta las imágenes aquí' : uploadButtonText}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            PNG, JPG, WebP hasta {maxSize}MB
          </p>
          {qualityRequirement && (
            <p className="text-xs text-muted-foreground mt-1">
              {getImageQualityHint(qualityRequirement)}
            </p>
          )}
          <p className="text-xs text-text-subtle mt-2">
            {value.length} de {maxFiles} imágenes
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="error">
          <AlertTitle>Imagen rechazada</AlertTitle>
          <AlertDescription>
            {error}
            {adaptable && (
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={handleAdaptWithAi}
                  disabled={adapting}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-origen-bosque px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-origen-pino disabled:opacity-60"
                >
                  {adapting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden />
                  )}
                  {adapting ? (isEdit ? 'Mejorando…' : 'Adaptando…') : isEdit ? 'Mejorar luz y formato (' + creditsLabel(AI_CREDIT_COST.PHOTO) + ')' : 'Adaptar con IA (' + creditsLabel(AI_CREDIT_COST.PHOTO) + ')'}
                </button>
                {adapting ? (
                  <AiProgressSteps stages={adaptStages} current={adaptStage} className="sm:max-w-xs" />
                ) : (
                <span className="text-sm text-text-subtle">
                  {isEdit
                    ? 'La dejamos cuadrada y a buena resolución, con la luz ajustada. No cambiamos el fondo.'
                    : 'La dejamos cuadrada, a buena resolución y con fondo blanco.'}{' '}
                  Solo se cobra si la foto sale bien
                  {remainingCredits !== null ? ` · te ${remainingCredits === 1 ? 'queda' : 'quedan'} ${creditsLabel(remainingCredits)}` : ''}.
                </span>
                )}
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}
      {adaptedNotice && !error && (
        <Alert variant="success">
          <AlertDescription>{adaptedNotice}</AlertDescription>
        </Alert>
      )}
      <AddCreditsModal
        open={showCredits}
        onOpenChange={setShowCredits}
        onCreditsPurchased={() => {
          setShowCredits(false);
          refreshQuota();
        }}
      />

      {/* Grid de imágenes */}
      {value.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {value.map((image) => (
            <div
              key={image.id}
              className="relative group aspect-square rounded-lg border border-border overflow-hidden bg-surface"
            >
              {/* Imagen */}
              {image.url ? (
                <img
                  src={image.url}
                  alt={image.alt || 'Producto'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <ImageIcon className="w-8 h-8 text-border" />
                </div>
              )}

              {/* Acciones — siempre visibles en móvil (no hay :hover en touch);
                  en escritorio se revelan solo al pasar el ratón, como antes. */}
              <div className="absolute top-1 right-1 flex items-center gap-1.5 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                {showMainBadge && !image.isMain && (
                  <button
                    type="button"
                    onClick={() => void handleSetMain(image.id)}
                    className="inline-flex h-11 w-11 items-center justify-center bg-surface-alt/95 rounded-lg shadow-subtle hover:bg-origen-crema transition-colors"
                    aria-label="Marcar como principal"
                    title="Marcar como principal"
                  >
                    <Star className="w-4 h-4 text-muted-foreground" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(image.id)}
                  className="inline-flex h-11 w-11 items-center justify-center bg-surface-alt/95 rounded-lg shadow-subtle hover:bg-feedback-danger-subtle transition-colors"
                  aria-label="Eliminar imagen"
                  title="Eliminar"
                >
                  <X className="w-4 h-4 text-feedback-danger" />
                </button>
              </div>

              {/* Badge de imagen principal */}
              {showMainBadge && image.isMain && (
                <div className="absolute top-1 left-1 bg-origen-bosque text-white text-xs px-1.5 py-0.5 rounded flex items-center gap-1">
                  <Star className="w-3 h-3 fill-white" />
                  Principal
                </div>
              )}

              {/* Indicador de subida */}
              {image.uploading && (
                <div className="absolute inset-x-0 bottom-0 h-1 bg-border">
                  <div
                    className="h-full bg-origen-pradera transition-all duration-300"
                    style={{ width: `${image.progress || 0}%` }}
                  />
                </div>
              )}

              {/* Input para caption — siempre visible en móvil, solo al hover en escritorio */}
              <input
                type="text"
                value={image.caption || ''}
                onChange={(e) => handleCaptionChange(image.id, e.target.value)}
                placeholder="Añadir título..."
                aria-label="Título de la imagen"
                className="absolute bottom-0 inset-x-0 p-1 text-xs bg-surface-alt/90 border-t border-border sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
