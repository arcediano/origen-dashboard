/**
 * @file file-upload.tsx
 * @description Componente de subida de archivos - Origen Marketplace v3.0
 * @version 1.0.0
 * @author Equipo de Desarrollo Origen
 *
 * Implementación según Manual de Marca v3.0 - Paleta "Bosque Profundo"
 *
 * @created Marzo 2026
 */

'use client';

import * as React from 'react';
import { useState, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { optimizeImageFile } from '@/lib/validations/optimize-image';
import {
  buildImageAspectRatioError,
  buildImageResolutionError,
  getImageDimensions,
  getImageQualityHint,
  meetsMinDimensions,
  type ImageQualityRequirement,
  isImageFile,
} from '@/lib/validations/image-quality';
import { Button } from '@arcediano/ux-library';
import { Alert, AlertTitle, AlertDescription } from '@arcediano/ux-library';

import {
  Upload,
  X,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Download
} from 'lucide-react';

// ============================================================================
// TIPOS
// ============================================================================

export interface UploadedFile {
  id: string;
  file?: File;
  name: string;
  size: number;
  type: string;
  url?: string;
  preview?: string;
  status?: string;
  /** Clave S3 del fichero ya subido — presente en archivos hidratados desde el servidor */
  key?: string;
}

export interface FileUploadProps {
  /** Archivos actualmente cargados */
  value: UploadedFile[];
  /** Callback cuando cambian los archivos */
  onChange: (files: UploadedFile[]) => void;
  /** Texto de ayuda para el usuario */
  helperText?: string;
  /** Tipos MIME aceptados (ej: "image/*", ".pdf", ".doc,.docx") */
  accept?: string;
  /** Si permite múltiples archivos */
  multiple?: boolean;
  /** Tamaño máximo en MB */
  maxSize?: number;
  /** Número máximo de archivos */
  maxFiles?: number;
  /** Clases CSS adicionales */
  className?: string;
  /** Si está deshabilitado */
  disabled?: boolean;
  /** Texto personalizado para el botón de subida */
  buttonText?: string;
  /** Si mostrar previsualización de imágenes */
  showPreview?: boolean;
  /** Dimensiones mínimas para imágenes (en píxeles) */
  minDimensions?: { width: number; height: number };
  /** Etiqueta de dimensiones recomendadas a mostrar en la zona de drop (ej: "200×200 px mín.") */
  dimensionsHint?: string;
  /** Requisito de calidad para imagenes visibles en el escaparate publico */
  qualityRequirement?: ImageQualityRequirement;
  /** Reduce en el navegador las fotos pesadas o muy grandes antes de validarlas (evita rechazar fotos de móvil por peso). */
  optimizeImages?: boolean;
  /** Zona de subida compacta (sin cabecera ni icono grande): para logos y campos pequeños. */
  compact?: boolean;
  /** Zona en una sola fila (icono, textos y botón alineados): para un campo que comparte fila con otro (p. ej. fecha + archivo). */
  inline?: boolean;
  /** Título de la zona de subida (por defecto «Sube tus archivos»). */
  title?: string;
}

// ============================================================================
// UTILIDADES
// ============================================================================

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
};

const createPreview = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      resolve(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  });
};

const formatAcceptHint = (accept: string): string => {
  if (accept === '*/*') return '';
  return accept
    .split(',')
    .map(t => t.trim().replace('image/', '').replace('application/', '').toUpperCase())
    .join(', ');
};

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export function FileUpload({
  value,
  onChange,
  helperText = 'Arrastra archivos o haz clic para subir',
  accept = '*/*',
  multiple = false,
  maxSize = 10,
  maxFiles = 10,
  className,
  disabled = false,
  buttonText = 'Subir archivos',
  showPreview = true,
  minDimensions,
  dimensionsHint,
  qualityRequirement,
  optimizeImages = false,
  compact = false,
  inline = false,
  title = 'Sube tus archivos',
}: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const acceptHint = accept !== '*/*' ? formatAcceptHint(accept) : '';
  const resolvedMinDimensions = qualityRequirement?.minDimensions ?? minDimensions;
  const resolvedDimensionsHint = dimensionsHint ?? (qualityRequirement ? getImageQualityHint(qualityRequirement) : undefined);

  // Validar tipo de archivo con mensaje específico
  const validateFileType = useCallback(
    (file: File): string | null => {
      if (accept === '*/*') return null;
      const acceptedTypes = accept.split(',').map((t) => t.trim());
      const isValidType = acceptedTypes.some((type) => {
        if (type.startsWith('.')) return file.name.toLowerCase().endsWith(type.toLowerCase());
        if (type.endsWith('/*')) return file.type.startsWith(type.replace('/*', '/'));
        return file.type === type;
      });
      if (!isValidType) {
        const hint = acceptHint || accept;
        return `Formato no válido: "${file.name}". Formatos aceptados: ${hint}`;
      }
      return null;
    },
    [accept, acceptHint]
  );

  // Procesar archivos (con validación de tamaño, formato y dimensiones)
  const processFiles = useCallback(
    async (files: File[]) => {
      setError(null);
      const newFiles: UploadedFile[] = [];
      const errors: string[] = [];

      for (const picked of files) {
        // Límite de archivos
        if (!multiple && newFiles.length + value.length >= 1) {
          errors.push('Solo se permite un archivo');
          break;
        }
        if (newFiles.length + value.length >= maxFiles) {
          errors.push(`Solo se permiten ${maxFiles} archivos como máximo`);
          break;
        }

        // Validar formato
        const typeError = validateFileType(picked);
        if (typeError) { errors.push(typeError); continue; }

        // Fotos pesadas o enormes (móvil): se reducen aquí, antes de validar peso y medidas.
        const file = optimizeImages ? await optimizeImageFile(picked) : picked;

        // Validar tamaño
        const maxSizeBytes = maxSize * 1024 * 1024;
        if (file.size > maxSizeBytes) {
          errors.push(`El archivo "${file.name}" pesa ${(file.size / 1024 / 1024).toFixed(1)} MB. El máximo permitido es ${maxSize} MB.`);
          continue;
        }

        // Validar dimensiones mínimas (solo imágenes)
        if (resolvedMinDimensions && isImageFile(file.type)) {
          try {
            const { width, height } = await getImageDimensions(file);
            const ratioError = qualityRequirement ? buildImageAspectRatioError(file.name, { width, height }, qualityRequirement) : null;
            if (ratioError) {
              errors.push(ratioError);
              continue;
            }
            if (!meetsMinDimensions({ width, height }, resolvedMinDimensions)) {
              if (qualityRequirement) {
                errors.push(buildImageResolutionError(file.name, { width, height }, qualityRequirement));
              } else {
                errors.push(
                  `La imagen "${file.name}" mide ${width}x${height} px. El minimo requerido es ${resolvedMinDimensions.width}x${resolvedMinDimensions.height} px para que se vea nitida.`
                );
              }
              continue;
            }
          } catch {
            // Si no se pueden leer dimensiones, dejamos pasar
          }
        }

        // Crear uploaded file
        const uploadedFile: UploadedFile = {
          id: `${file.name}-${Date.now()}-${Math.random()}`,
          file,
          name: file.name,
          size: file.size,
          type: file.type,
        };

        // Preview para imágenes
        if (isImageFile(file.type) && showPreview) {
          uploadedFile.preview = await createPreview(file);
        }

        newFiles.push(uploadedFile);
      }

      if (errors.length > 0) setError(errors[0]);
      onChange([...value, ...newFiles]);
    },
    [value, onChange, validateFileType, multiple, maxFiles, maxSize, resolvedMinDimensions, qualityRequirement, showPreview, optimizeImages]
  );

  // Manejar drag & drop
  const handleDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!disabled) {
        setIsDragging(true);
      }
    },
    [disabled]
  );

  const handleDragLeave = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
    },
    []
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      if (!disabled && e.dataTransfer.files) {
        processFiles(Array.from(e.dataTransfer.files));
      }
    },
    [disabled, processFiles]
  );

  // Manejar input file
  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
        processFiles(Array.from(e.target.files));
      }
      // Reset input
      e.target.value = '';
    },
    [processFiles]
  );

  // Eliminar archivo
  const handleRemoveFile = useCallback(
    (fileId: string) => {
      onChange(value.filter((f) => f.id !== fileId));
    },
    [value, onChange]
  );

  // Descargar archivo
  const handleDownloadFile = useCallback(
    (file: UploadedFile) => {
      const url = file.preview || (file.file ? URL.createObjectURL(file.file) : '');
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      if (!file.preview) {
        URL.revokeObjectURL(url);
      }
    },
    []
  );

  return (
    <div className={cn('w-full', className)}>
      {/* Área de subida */}
      <div
        className={cn(
          'relative border-2 border-dashed rounded-xl transition-all duration-200',
          inline ? 'px-3 py-2.5' : compact ? 'p-4' : 'p-8',
          isDragging
            ? 'border-origen-pradera bg-origen-pastel/50'
            : 'border-border hover:border-origen-pradera hover:bg-origen-crema/30',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Input file oculto */}
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileSelect}
          disabled={disabled}
          className="hidden"
        />

        {/* Contenido del área de subida */}
        {inline ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-origen-bosque to-origen-pino shadow-sm">
              <Upload className="h-4 w-4 text-white" />
            </div>
            <p className="min-w-0 flex-1 basis-40 text-left text-xs text-muted-foreground">
              <span className="block text-sm font-semibold text-origen-bosque">{title}</span>
              {helperText}
              {acceptHint && <> · {acceptHint}</>} · Máx. {maxSize} MB
            </p>
            <Button type="button" variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()} disabled={disabled} className={TINTED_BUTTON}>
              {buttonText}
            </Button>
          </div>
        ) : (
          <div className="text-center">
            {/* Icono de subida con gradiente de marca */}
            <div className={cn('mx-auto rounded-xl bg-linear-to-br from-origen-bosque to-origen-pino flex items-center justify-center shadow-md', compact ? 'mb-2 w-10 h-10' : 'mb-4 w-16 h-16')}>
              <Upload className={compact ? 'w-5 h-5 text-white' : 'w-8 h-8 text-white'} />
            </div>

            {/* Título */}
            <h3 className="text-sm font-semibold text-origen-bosque mb-2">
              {title}
            </h3>

            {/* Texto de ayuda */}
            <p className="text-xs text-muted-foreground mb-4">
              {helperText}
            </p>

            {/* Información de límites */}
            <p className="text-[10px] text-muted-foreground mb-4">
              {acceptHint && <><span className="font-medium">{acceptHint}</span> · </>}
              Máx. {maxSize} MB
              {resolvedDimensionsHint && <> · {resolvedDimensionsHint}</>}
            </p>

            {/* Botón de subida */}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
              className={TINTED_BUTTON}
            >
              {buttonText}
            </Button>
          </div>
        )}
      </div>

      {/* Error de validación */}
      {error && (
        <Alert
          variant="error"
          className="mt-3"
        >
          <AlertTitle>Error de validación</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Lista de archivos */}
      {value.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-medium text-foreground flex items-center gap-2">
            <FileText className="w-4 h-4 text-hoja-tinta" />
            Archivos cargados ({value.length}/{maxFiles})
          </p>

          {value.map((file) => (
            <div
              key={file.id}
              className="flex items-start gap-3 p-3 bg-surface-alt rounded-lg border border-border hover:border-origen-pradera/30 transition-all"
            >
              {/* Preview o icono */}
              {file.preview && showPreview ? (
                <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-surface">
                  <img
                    src={file.preview}
                    alt={file.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-lg bg-linear-to-br from-origen-crema to-origen-pastel flex items-center justify-center shrink-0">
                  {isImageFile(file.type) ? (
                    <ImageIcon className="w-8 h-8 text-origen-bosque" />
                  ) : (
                    <FileText className="w-8 h-8 text-origen-bosque" />
                  )}
                </div>
              )}

              {/* Información del archivo */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-origen-oscuro truncate">
                  {file.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(file.size)}
                </p>
              </div>

              {/* Acciones */}
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDownloadFile(file)}
                  className={cn(TINTED_BUTTON, 'h-11 w-11 p-0')}
                >
                  <Download className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemoveFile(file.id)}
                  className="text-muted-foreground hover:text-red-600 h-11 w-11 p-0"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

FileUpload.displayName = 'FileUpload';


