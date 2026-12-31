// 📁 /src/app/dashboard/profile/certifications/page.tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileBadge,
  Shield,
  Award,
  CheckCircle,
  Clock,
  Upload,
  Eye,
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  RefreshCw,
} from 'lucide-react';
import { Card, CardContent, Input, PageLoader } from '@arcediano/ux-library';
import { Button, Badge } from '@arcediano/ux-library';
import { Alert, AlertDescription } from '@arcediano/ux-library';
import { ConfirmDialog, DateInput, Spinner } from '@arcediano/ux-library';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@arcediano/ux-library';
import { appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';
import { FileUpload, type UploadedFile } from '@/components/shared';
import { loadOnboardingData, updateProducerDocument, updateProducerCertification, submitCensalByCsv } from '@/lib/api/onboarding';
import { uploadFile } from '@/lib/api/media';
import { GatewayError } from '@/lib/api/client';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { DocList, DocRow } from './DocRow';
import { CERTIFICATION_CATALOG } from '@/lib/onboarding/certification-catalog';
import { DialogHeaderWithClose } from '@/components/shared/DialogHeaderWithClose';
import { 
  type DocStatus,
  countDocumentStates,
  hasDocumentReference,
  isExpiringSoon,
  isValidDocumentRef,
  shouldConfirmReplacement,
  daysUntilExpiry,
  EXPIRING_SOON_DAYS,
} from './certification-utils';

type DocType = 'SEGURO_RC' | 'MANIPULADOR_ALIMENTOS' | 'CENSAL_AEAT';

interface CertItem {
  certificationId: string;
  name: string;
  issuingBody: string;
  documentRef: string | null;
  documentUrl: string | null;
  status: DocStatus | null; // null = no doc subido aún
  verifiedAt: string | null;
  expiresAt: string | null;
  pendingDocumentRef: string | null; // ADR-009: renovación graciosa pendiente
  pendingExpiresAt: string | null;
  /** Motivo con el que el equipo de Origen rechazó la certificación. */
  rejectedReason?: string | null;
}

interface LegalDocItem {
  type: DocType;
  label: string;
  description: string;
  documentRef: string | null;
  documentUrl: string | null;
  status: DocStatus | null;
  verifiedAt: string | null;
  expiresAt: string | null;
  pendingDocumentRef?: string | null; // ADR-009
  pendingExpiresAt?: string | null;
  /** Certificado censal aportado solo con su código CSV (sin archivo). */
  verificationCode?: string | null;
  issuedAt?: string | null;
  /** Fin de la cortesía de 15 días tras vencer: hasta entonces el perfil sigue visible. */
  graceEndsAt?: string | null;
  /** Motivo con el que el equipo de Origen rechazó el documento. */
  rejectedReason?: string | null;
}

const DOC_META: Record<DocType, { label: string; description: string; category: string }> = {
  SEGURO_RC: {
    label: 'Seguro de Responsabilidad Civil',
    description: 'Recomendado (no obligatorio) · mínimo 150.000€ de cobertura',
    category: 'documents/seguro-rc',
  },
  CENSAL_AEAT: {
    label: 'Certificado de situación censal',
    description: 'Obligatorio · descárgalo en la sede de la Agencia Tributaria. Puedes subir el archivo o, más rápido, indicar solo su código seguro de verificación (CSV)',
    category: 'documents/censal-aeat',
  },
  MANIPULADOR_ALIMENTOS: {
    label: 'Formación en manipulación de alimentos',
    description: 'Recomendado (no obligatorio) · curso de formación acreditado adaptado al riesgo de tu actividad',
    category: 'documents/manipulador-alimentos',
  },
};

/** ¿Venció ya, pero sigue dentro de la cortesía de 15 días (perfil visible, con aviso)? */
/** Fecha de hoy (YYYY-MM-DD) en la hora local del usuario. */
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Una fecha de caducidad no puede ser anterior a hoy (la de hoy vale): el campo `min` solo es una pista y se salta escribiendo la fecha. */
const PAST_EXPIRY_MESSAGE = 'La fecha de caducidad no puede ser anterior a hoy: el documento ya estaría caducado. Sube uno en vigor.';
function isPastDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value < localToday();
}

function isInGrace(status: DocStatus | null, expiresAt: string | null, graceEndsAt: string | null | undefined): boolean {
  if (status !== 'VERIFIED' || !expiresAt || !graceEndsAt) return false;
  const now = Date.now();
  return new Date(expiresAt).getTime() < now && new Date(graceEndsAt).getTime() >= now;
}

function getStatusBadge(status: DocStatus | null, expiresAt: string | null = null, graceEndsAt: string | null = null) {
  if (isInGrace(status, expiresAt, graceEndsAt)) {
    return (
      <Badge variant="warning" size="sm" className="flex items-center gap-1 w-fit">
        <AlertTriangle className="w-3 h-3" />
        Vencido · renuévalo
      </Badge>
    );
  }
  if (status === 'VERIFIED' && isExpiringSoon(expiresAt)) {
    const days = daysUntilExpiry(expiresAt);
    return (
      <Badge variant="warning" size="sm" className="flex items-center gap-1 w-fit">
        <CalendarClock className="w-3 h-3" />
        Caduca en {days} día{days !== 1 ? 's' : ''}
      </Badge>
    );
  }
  if (status === 'VERIFIED') {
    return (
      <Badge variant="success" size="sm" className="flex items-center gap-1 w-fit">
        <CheckCircle className="w-3 h-3" /> Verificado
      </Badge>
    );
  }
  if (status === 'PENDING') {
    return (
      <Badge variant="warning" size="sm" className="flex items-center gap-1 w-fit">
        <Clock className="w-3 h-3" /> En revisión
      </Badge>
    );
  }
  if (status === 'REJECTED') {
    return (
      <Badge variant="danger" size="sm" className="flex items-center gap-1 w-fit">
        <AlertCircle className="w-3 h-3" /> Rechazado
      </Badge>
    );
  }
  if (status === 'EXPIRED') {
    return (
      <Badge variant="danger" size="sm" className="flex items-center gap-1 w-fit">
        <AlertTriangle className="w-3 h-3" /> Caducado
      </Badge>
    );
  }
  return <Badge variant="neutral" size="sm" className="w-fit">Pendiente de subir</Badge>;
}

function formatDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function resolveDocumentUrl(documentRef: string | null, explicitUrl: string | null): string | null {
  if (explicitUrl && /^https?:\/\//i.test(explicitUrl)) return explicitUrl;
  if (documentRef && /^https?:\/\//i.test(documentRef)) return documentRef;
  return null;
}

function getCardTone(): string {
  return 'border-border-subtle bg-surface-alt shadow-subtle';
}

/** Aviso en línea dentro de una card: sin caja propia para no anidar cards. */
function StatusNote({ tone, icon, children }: { tone: 'danger' | 'warning'; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className={`flex items-start gap-2 text-xs ${tone === 'danger' ? 'text-feedback-danger-text' : 'text-feedback-warning-text'}`}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span>{children}</span>
    </p>
  );
}

// ─── Componente ───────────────────────────────────────────────────────────────

interface DocumentsManagerProps {
  /** Pasos obligatorios que van ANTES del certificado censal (actividad y registros). */
  requiredBefore?: React.ReactNode;
  /** Pasos obligatorios que van DESPUÉS del certificado censal (declaración responsable). */
  requiredAfter?: React.ReactNode;
  /** Muestra el certificado censal (por defecto sí). La guía paso a paso solo lo enseña cuando es el paso actual. */
  showCensal?: boolean;
}

/**
 * Bloque de «Documentación y verificación»: lo obligatorio para vender (los pasos que le pasa la página y, en medio, el
 * certificado de situación censal) y, plegado aparte, los sellos de confianza opcionales (seguro, formación y certificados de
 * calidad). El NIF/CIF no se pide a nadie.
 */
export function DocumentsManager({ requiredBefore, requiredAfter, showCensal = true }: DocumentsManagerProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [certifications, setCertifications] = useState<CertItem[]>([]);
  const [legalDocs, setLegalDocs] = useState<LegalDocItem[]>([]);
  const [uploadingFor, setUploadingFor] = useState<string | null>(null);
  const [savingFor, setSavingFor] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [openingDoc, setOpeningDoc] = useState<string | null>(null);

  // Fechas de caducidad para nuevos uploads
  const [expiresAtInputs, setExpiresAtInputs] = useState<Partial<Record<DocType, string>>>({});
  const [expiresAtCertInputs, setExpiresAtCertInputs] = useState<Record<string, string>>({});
  // Certificado censal: fecha de emisión (de ella se deduce la caducidad) y, opcionalmente, solo su código CSV en vez del archivo
  const [censalIssuedAt, setCensalIssuedAt] = useState('');
  const [censalMode, setCensalMode] = useState<'file' | 'csv'>('csv');
  const [censalCsv, setCensalCsv] = useState('');
  // Error del envío del código CSV: se muestra pegado al campo (el aviso general va arriba de la página y pasaba desapercibido).
  const [csvError, setCsvError] = useState<string | null>(null);
  // Error del envío de un certificado de calidad, junto a su formulario.
  const [certError, setCertError] = useState<{ id: string; message: string } | null>(null);

  // Un error de guardado general va arriba de la página: se lleva a la vista para que no pase desapercibido.
  useEffect(() => {
    if (saveError) document.getElementById('docs-save-error')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [saveError]);

  // Confirmación de reemplazo de documento verificado
  const [confirmReplace, setConfirmReplace] = useState<{
    id: string;
    label: string;
    kind: 'cert' | 'doc';
  } | null>(null);

  // Visor integrado: evita window.open tras un await, que los navegadores bloquean como popup
  const [viewer, setViewer] = useState<{ url: string; title: string; isPdf: boolean } | null>(null);

  const handleOpenDocument = useCallback(async (documentRef: string | null, explicitUrl: string | null, download = false, title = 'Documento') => {
    setSaveError(null);
    let actionUrl = resolveDocumentUrl(documentRef, explicitUrl);

    // Ruta lenta: clave S3 privada → obtener URL prefirmada del servidor
    if (!actionUrl) {
      if (!documentRef) {
        setSaveError('No se encontró la referencia del documento.');
        return;
      }
      setOpeningDoc(documentRef);
      try {
        const res = await fetch(`/api/document-download?key=${encodeURIComponent(documentRef)}`);
        const data = await res.json();
        if (!res.ok || !data.downloadUrl) {
          // El fichero ya no existe en S3 — limpiar la referencia del estado para
          // que el UI muestre "Subir documento" en lugar de los botones Ver/Descargar.
          if (res.status === 404) {
            setSaveError('El documento ya no está disponible en el servidor. Por favor, súbelo de nuevo.');
            setCertifications((prev) =>
              prev.map((c) =>
                c.documentRef === documentRef ? { ...c, documentRef: null, documentUrl: null } : c,
              ),
            );
            setLegalDocs((prev) =>
              prev.map((d) => {
                if (d.documentRef === documentRef) return { ...d, documentRef: null, documentUrl: null };
                return d;
              }),
            );
          } else {
            setSaveError(data.message ?? 'No se pudo obtener la URL del documento.');
          }
          return;
        }
        actionUrl = data.downloadUrl;
      } catch {
        setSaveError('Error al intentar abrir el documento. Inténtalo de nuevo.');
        return;
      } finally {
        setOpeningDoc(null);
      }
    }

    if (!actionUrl) return;

    if (download) {
      const link = document.createElement('a');
      link.href = actionUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.download = '';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const pathOnly = (documentRef ?? actionUrl).split('?')[0].toLowerCase();
    setViewer({ url: actionUrl, title, isPdf: pathOnly.endsWith('.pdf') });
  }, []);

  // ── Solicitar reemplazo — con aviso si el doc está verificado ────────────────
  const requestReplace = useCallback(
    (id: string, label: string, kind: 'cert' | 'doc', status: DocStatus | null) => {
      if (shouldConfirmReplacement(status)) {
        setConfirmReplace({ id, label, kind });
      } else {
        setUploadingFor(id);
      }
    },
    [],
  );

  const handleConfirmReplace = useCallback(() => {
    if (!confirmReplace) return;
    setUploadingFor(confirmReplace.id);
    setConfirmReplace(null);
  }, [confirmReplace]);

  // ── Carga de datos ──────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadOnboardingData();

      // Certifications
      const certs: CertItem[] = (res.data.certifications ?? []).map((c) => ({
        status: c.status as DocStatus,
        certificationId: c.certificationId,
        name: c.name,
        issuingBody: c.issuingBody ?? '',
        documentRef: c.documentKey ?? null,
        documentUrl: c.documentUrl ?? null,
        verifiedAt: c.verifiedAt ?? null,
        expiresAt: c.expiresAt ?? null,
        pendingDocumentRef: c.pendingDocumentKey ?? null, // ADR-009
        pendingExpiresAt: c.pendingExpiresAt ?? null,
        rejectedReason: c.rejectedReason ?? null,
      }));

      // Documentos legales: construct from known types + merge API data
      const docMap = new Map<DocType, LegalDocItem>();
      for (const type of ['CENSAL_AEAT', 'SEGURO_RC', 'MANIPULADOR_ALIMENTOS'] as DocType[]) {
        const meta = DOC_META[type];
        docMap.set(type, {
          type,
          label: meta.label,
          description: meta.description,
          documentRef: null,
          documentUrl: null,
          status: null,
          verifiedAt: null,
          expiresAt: null,
        });
      }
      for (const d of res.data.documents ?? []) {
        const existing = docMap.get(d.type as DocType);
        if (existing) {
          existing.documentRef = d.documentKey ?? null;
          existing.documentUrl = d.documentUrl ?? null;
          existing.status = d.status as DocStatus;
          existing.verifiedAt = d.verifiedAt ?? null;
          existing.expiresAt = d.expiresAt ?? null;
          existing.verificationCode = d.verificationCode ?? null;
          existing.issuedAt = d.issuedAt ?? null;
          existing.graceEndsAt = d.graceEndsAt ?? null;
          existing.pendingDocumentRef = d.pendingDocumentKey ?? null; // ADR-009
          existing.pendingExpiresAt = d.pendingExpiresAt ?? null;
          existing.rejectedReason = d.rejectedReason ?? null;
        }
      }

      // Verificar existencia en S3 de todas las referencias privadas en paralelo.
      // Se hace antes del primer render para que los botones Ver/Descargar solo
      // aparezcan si el fichero realmente existe en almacenamiento.
      // El bloque está aislado para que fallos de red no impidan cargar la página.
      try {
        const s3CheckItems: Array<{ key: string; kind: 'cert'; certId: string } | { key: string; kind: 'doc'; type: DocType }> = [];

        for (const cert of certs) {
          if (cert.documentRef && isValidDocumentRef(cert.documentRef) && !/^https?:\/\//i.test(cert.documentRef)) {
            s3CheckItems.push({ key: cert.documentRef, kind: 'cert', certId: cert.certificationId });
          }
        }
        for (const [type, doc] of docMap.entries()) {
          if (doc.documentRef && isValidDocumentRef(doc.documentRef) && !/^https?:\/\//i.test(doc.documentRef)) {
            s3CheckItems.push({ key: doc.documentRef, kind: 'doc', type });
          }
        }

        if (s3CheckItems.length > 0) {
          const checkResults = await Promise.all(
            s3CheckItems.map(async (item) => {
              try {
                const r = await fetch(`/api/document-download?key=${encodeURIComponent(item.key)}`);
                // Solo se considera inexistente si el servidor devuelve explícitamente 404.
                // Errores de auth (401), del servidor (5xx) o de red se tratan como
                // "no podemos determinarlo" → mantenemos la referencia para no ocultar
                // botones de documentos que sí existen.
                return { item, exists: r.status !== 404 };
              } catch {
                return { item, exists: true }; // error de red → asumir que existe
              }
            }),
          );

          const missingCertIds = new Set<string>();
          const missingDocTypes = new Set<DocType>();

          for (const { item, exists } of checkResults) {
            if (!exists) {
              if (item.kind === 'cert') missingCertIds.add(item.certId);
              else missingDocTypes.add(item.type);
            }
          }

          for (const cert of certs) {
            if (missingCertIds.has(cert.certificationId)) {
              cert.documentRef = null;
              cert.documentUrl = null;
              // El fichero no existe en S3: el estado de BD es inconsistente.
              // Resetear al estado "sin documento" para que el UI sea coherente.
              cert.status = null;
              cert.verifiedAt = null;
            }
          }
          for (const type of missingDocTypes) {
            const doc = docMap.get(type);
            if (doc) {
              doc.documentRef = null;
              doc.documentUrl = null;
              // Ídem: limpiar estado de BD inconsistente.
              doc.status = null;
              doc.verifiedAt = null;
            }
          }
        }
      } catch {
        // Si la comprobación S3 falla completamente, se muestran los datos tal cual
        // y el usuario descubrirá el estado real al intentar abrir el documento.
      }

      setCertifications(certs);
      setLegalDocs(Array.from(docMap.values()));
    } catch (err) {
      if (err instanceof GatewayError) {
        if (err.status === 401) {
          setError('Tu sesión ha expirado. Por favor, vuelve a iniciar sesión.');
        } else if (err.status === 503 || err.message.includes('timeout') || err.message.includes('de espera')) {
          setError('El servidor no está disponible temporalmente o hay un problema de conexión. Inténtalo de nuevo en unos segundos.');
        } else {
          setError(`Error ${err.status}: ${err.message || 'No se pudieron cargar los datos. Inténtalo de nuevo.'}`);
        }
      } else {
        setError('No se pudieron cargar los datos. Inténtalo de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // ── Upload de documentos legales ────────────────────────────────────────────
  const handleLegalDocUpload = async (type: DocType, files: UploadedFile[]) => {
    if (files.length === 0) return;
    const nativeFile = (files[0] as unknown as { file?: File }).file;
    if (!nativeFile) return;

    // Validar que la fecha de caducidad está presente (requerida). En el certificado censal se pide la fecha de emisión.
    if (type === 'CENSAL_AEAT' ? !censalIssuedAt : !expiresAtInputs[type]) {
      if (type === 'CENSAL_AEAT') setCsvError('Indica la fecha de emisión del certificado antes de subirlo.');
      else setSaveError('Debes indicar la fecha de caducidad del documento antes de subirlo.');
      return;
    }
    if (type !== 'CENSAL_AEAT' && isPastDate(expiresAtInputs[type] ?? '')) {
      setSaveError(PAST_EXPIRY_MESSAGE);
      return;
    }

    setSavingFor(type);
    setSaveError(null);
    setCsvError(null);
    try {
      const { key } = await uploadFile(nativeFile, DOC_META[type].category);
      await updateProducerDocument(type, key, expiresAtInputs[type] ?? undefined, undefined, type === 'CENSAL_AEAT' ? censalIssuedAt : undefined);
      // El formulario solo se cierra si el envío ha ido bien: con un error se queda abierto y el motivo se ve junto a él.
      setUploadingFor(null);
      if (type === 'CENSAL_AEAT') {
        setCensalIssuedAt('');
        setCensalCsv('');
      }
      // Limpiar la fecha de caducidad después de subir
      setExpiresAtInputs((prev) => {
        const next = { ...prev };
        delete next[type];
        return next;
      });
      await fetchData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al guardar el documento.';
      if (type === 'CENSAL_AEAT') setCsvError(message);
      else setSaveError(message);
    } finally {
      setSavingFor(null);
    }
  };

  // ── Certificado censal solo con su código CSV ────────────────────────────────
  const handleCensalCsvSave = async () => {
    if (!censalCsv.trim() || !censalIssuedAt) {
      setCsvError('Indica el código CSV y la fecha de emisión del certificado.');
      return;
    }
    setSavingFor('CENSAL_AEAT');
    setSaveError(null);
    setCsvError(null);
    try {
      await submitCensalByCsv(censalCsv.trim(), censalIssuedAt);
      setCensalCsv('');
      setCensalIssuedAt('');
      // El formulario solo se cierra si el envío ha ido bien: con un error se queda abierto, con el motivo junto al campo.
      setUploadingFor(null);
      await fetchData();
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : 'No se pudo enviar el código del certificado.');
    } finally {
      setSavingFor(null);
    }
  };

  // ── Upload de certificaciones ───────────────────────────────────────────────
  const handleCertUpload = async (certificationId: string, files: UploadedFile[]) => {
    if (files.length === 0) return;
    const nativeFile = (files[0] as unknown as { file?: File }).file;
    if (!nativeFile) return;

    // Validar que la fecha de caducidad está presente (requerida)
    if (!expiresAtCertInputs[certificationId]) {
      setCertError({ id: certificationId, message: 'Debes indicar la fecha de caducidad del certificado antes de subirlo.' });
      return;
    }
    if (isPastDate(expiresAtCertInputs[certificationId])) {
      setCertError({ id: certificationId, message: PAST_EXPIRY_MESSAGE });
      return;
    }

    setSavingFor(certificationId);
    setSaveError(null);
    setCertError(null);
    try {
      const { key } = await uploadFile(nativeFile, `documents/certifications/${certificationId}`);
      await updateProducerCertification(
        certificationId,
        key,
        expiresAtCertInputs[certificationId] ?? undefined,
      );
      // El formulario solo se cierra si el envío ha ido bien: con un error se queda abierto y el motivo se ve junto a él.
      setUploadingFor(null);
      // Limpiar la fecha de caducidad después de subir
      setExpiresAtCertInputs((prev) => {
        const next = { ...prev };
        delete next[certificationId];
        return next;
      });
      await fetchData();
    } catch (err) {
      setCertError({ id: certificationId, message: err instanceof Error ? err.message : 'Error al guardar el certificado.' });
    } finally {
      setSavingFor(null);
    }
  };

  // Todos los certificados que se pueden aportar: los ya declarados (con su estado) y el resto del catálogo, listos para subir
  // (antes solo salían los declarados en el alta y, al quitarse ese paso, no había forma de subir ninguno).
  const certRows: CertItem[] = [
    ...CERTIFICATION_CATALOG.map(
      (entry): CertItem =>
        certifications.find((c) => c.certificationId === entry.id) ?? {
          certificationId: entry.id,
          name: entry.name,
          issuingBody: entry.description,
          documentRef: null,
          documentUrl: null,
          status: null,
          verifiedAt: null,
          expiresAt: null,
          pendingDocumentRef: null,
          pendingExpiresAt: null,
        },
    ),
    ...certifications.filter((c) => !CERTIFICATION_CATALOG.some((entry) => entry.id === c.certificationId)),
  ];

  // ── Stats ───────────────────────────────────────────────────────────────────
  const certificationStats = countDocumentStates(certifications);
  const legalDocStats = countDocumentStates(legalDocs);
  const verifiedCerts = certificationStats.verified;
  const verifiedDocs = legalDocStats.verified;
  const pendingCount = certificationStats.pending + legalDocStats.pending;
  const rejectedCount = certificationStats.rejected + legalDocStats.rejected;
  const expiredCount = certificationStats.expired + legalDocStats.expired;
  const expiringSoonCount = certificationStats.expiringSoon + legalDocStats.expiringSoon;
  const totalItems = certifications.length + legalDocs.length;
  const overallProgress = totalItems > 0
    ? Math.round(((verifiedCerts + verifiedDocs) / totalItems) * 100)
    : 0;
  const today = localToday();

  // ── Render ──────────────────────────────────────────────────────────────────
  if (loading) return <PageLoader message="Cargando documentación..." />;

  const censalDateInput = (
    <DateInput
      id="censal-issued-at"
      label="Fecha de emisión (obligatoria)"
      min={new Date(Date.now() - 90 * 86_400_000).toISOString().split('T')[0]}
      max={today}
      value={censalIssuedAt}
      onChange={(e) => setCensalIssuedAt(e.target.value)}
      required
    />
  );
  const censalDateHelp = (
    <p className="text-xs text-text-subtle">
      Debe haberse emitido hace menos de 90 días (si es más antiguo, descarga uno nuevo en la sede de la Agencia Tributaria: es inmediato). Vale 12 meses desde su emisión.
    </p>
  );

  const renderLegalDocs = (docs: LegalDocItem[]) => (
    <DocList label="Documentos">
      {docs.map((doc) => {
        const hasFile = hasDocumentReference(doc.documentRef, doc.documentUrl);
        // Certificado censal aportado solo con su código CSV: cuenta como presentado aunque no haya archivo que abrir.
        const hasUploadedDocument = hasFile || !!doc.verificationCode;
        const showUploadZone = uploadingFor === doc.type;
        const showUploadButton = !hasUploadedDocument && !showUploadZone;
        return (
          <DocRow
            key={doc.type}
            testId={`doc-row-${doc.type}`}
            icon={FileBadge}
            title={doc.label}
            subtitle={doc.description}
            status={getStatusBadge(hasUploadedDocument ? doc.status : null, doc.expiresAt, doc.graceEndsAt)}
            meta={
              doc.expiresAt || doc.verificationCode ? (
                <>
                  {doc.verificationCode && !hasFile && <span>Código CSV: {doc.verificationCode}</span>}
                  {doc.expiresAt && (
                    <span className={doc.status === 'EXPIRED' ? 'text-feedback-danger-text' : isExpiringSoon(doc.expiresAt) || isInGrace(doc.status, doc.expiresAt, doc.graceEndsAt) ? 'text-feedback-warning-text' : undefined}>
                      {isInGrace(doc.status, doc.expiresAt, doc.graceEndsAt) ? 'Venció' : 'Caduca'} el {formatDate(doc.expiresAt)}
                    </span>
                  )}
                </>
              ) : undefined
            }
            actions={
              <>
                {hasUploadedDocument && !showUploadZone && (
                            <>
                              {hasFile && (
                              <Button
                                variant="outline"
                                size="sm"
                                className={TINTED_BUTTON}
                                aria-label={`Ver documento ${doc.label}`}
                                disabled={openingDoc === doc.documentRef}
                                leftIcon={<Eye className="w-4 h-4" />}
                                onClick={() => handleOpenDocument(doc.documentRef, doc.documentUrl, false, doc.label)}
                              >
                                Ver
                              </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                className={TINTED_BUTTON}
                                disabled={savingFor === doc.type}
                                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                                onClick={() => requestReplace(doc.type, doc.label, 'doc', doc.status)}
                              >
                                Actualizar
                              </Button>
                            </>
)}
                {showUploadButton && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                className={TINTED_BUTTON}
                                disabled={savingFor === doc.type}
                                leftIcon={<Upload className="w-3.5 h-3.5" />}
                                onClick={() => setUploadingFor(doc.type)}
                              >
                                Subir documento
                              </Button>
                            </>
)}
              </>
            }
            notes={
              <>
                {hasUploadedDocument && doc.status === 'VERIFIED' && doc.verifiedAt && (
                            <p className="text-xs text-origen-hoja flex items-center gap-1">
                              <CheckCircle className="w-3 h-3" />
                              Verificado el {formatDate(doc.verifiedAt)}
                            </p>
                          )}

                          {doc.status === 'REJECTED' && (
                            <StatusNote tone="danger" icon={<AlertCircle className="w-3.5 h-3.5" />}>
                              {doc.rejectedReason
                                ? <>Documento rechazado: <strong>{doc.rejectedReason}</strong>. Sube una nueva versión.</>
                                : 'Documento rechazado. Sube una nueva versión.'}
                            </StatusNote>
                          )}

                          {doc.pendingDocumentRef && (
                            <StatusNote tone="warning" icon={<Clock className="w-3.5 h-3.5" />}>
                              Renovación pendiente de revisión. El documento actual permanece activo.
                            </StatusNote>
                          )}

                          {isInGrace(doc.status, doc.expiresAt, doc.graceEndsAt) && (
                            <StatusNote tone="warning" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                              Este documento venció el {formatDate(doc.expiresAt)}. Tu perfil sigue visible hasta el {formatDate(doc.graceEndsAt ?? null)}: renuévalo antes para que no se oculte.
                            </StatusNote>
                          )}

                          {doc.status === 'EXPIRED' && (
                            <StatusNote tone="danger" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                              Este documento caducó el {formatDate(doc.expiresAt)}. Renuévalo para recuperar visibilidad.
                            </StatusNote>
                          )}

                          {doc.status === 'PENDING' && (
                            <StatusNote tone="warning" icon={<Clock className="w-3.5 h-3.5" />}>
                              Documento en revisión. Te avisaremos cuando esté verificado.
                            </StatusNote>
                          )}
              </>
            }
            expanded={showUploadZone}
          >
            <div className="space-y-3">
              {doc.type === 'CENSAL_AEAT' ? (
                <div className="space-y-3" data-testid="censal-form">
                  <div role="group" aria-label="Cómo presentar el certificado" className="flex flex-wrap gap-2">
                    {([
                      ['csv', 'Indicar solo el código CSV'],
                      ['file', 'Subir el archivo PDF'],
                    ] as const).map(([mode, label]) => (
                      <Button
                        key={mode}
                        variant={censalMode === mode ? 'primary' : 'outline'}
                        size="sm"
                        aria-pressed={censalMode === mode}
                        className={censalMode === mode ? undefined : TINTED_BUTTON}
                        onClick={() => setCensalMode(mode)}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                  {savingFor === 'CENSAL_AEAT' ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-6">
                      <Spinner size="sm" variant="primary" />
                      <span className="text-xs text-text-subtle">Enviando…</span>
                    </div>
                  ) : censalMode === 'csv' ? (
                    <div className="space-y-2">
                      {censalDateInput}
                      {censalDateHelp}
                      <Input
                        id="censal-csv"
                        label="Código seguro de verificación (CSV)"
                        value={censalCsv}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setCensalCsv(e.target.value); setCsvError(null); }}
                        error={csvError ?? undefined}
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        helperText="Aparece en el pie del certificado. Nosotros lo comprobamos en la sede de la Agencia Tributaria."
                      />
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button variant="outline" size="sm" className={TINTED_BUTTON} onClick={() => setUploadingFor(null)}>
                          Cancelar
                        </Button>
                        <Button size="sm" disabled={!censalCsv.trim() || !censalIssuedAt} onClick={() => void handleCensalCsvSave()}>
                          Enviar código
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end" data-testid="censal-file-row">
                        <div className="sm:w-56 sm:shrink-0">{censalDateInput}</div>
                        <div className="min-w-0 flex-1">
                          {censalIssuedAt ? (
                            <FileUpload
                              inline
                              title="Archivo PDF"
                              value={[]}
                              onChange={(files) => handleLegalDocUpload('CENSAL_AEAT', files)}
                              helperText="Elige el certificado"
                              accept=".pdf"
                              multiple={false}
                              maxSize={5}
                            />
                          ) : (
                            <p className="text-xs text-text-subtle" role="status">
                              Indica la fecha de emisión para poder seleccionar el archivo.
                            </p>
                          )}
                        </div>
                      </div>
                      {censalDateHelp}
                      {csvError && (
                        <Alert variant="error">
                          <AlertDescription>{csvError}</AlertDescription>
                        </Alert>
                      )}
                      <div className="flex justify-end">
                        <Button variant="outline" size="sm" className={TINTED_BUTTON} onClick={() => setUploadingFor(null)}>
                          Cancelar
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <>
              <DateInput
                                id={`expires-${doc.type}`}
                                label="Fecha de caducidad (obligatoria)"
                                min={today}
                                value={expiresAtInputs[doc.type] ?? ''}
                                onChange={(e) => setExpiresAtInputs((prev) => ({ ...prev, [doc.type]: e.target.value }))}
                                error={isPastDate(expiresAtInputs[doc.type] ?? '') ? PAST_EXPIRY_MESSAGE : undefined}
                                required
                              />
                              {savingFor === doc.type ? (
                                <div className="flex flex-col items-center justify-center gap-2 py-6">
                                  <Spinner size="sm" variant="primary" />
                                  <span className="text-xs text-text-subtle">Subiendo documento…</span>
                                </div>
                              ) : (
                                <>
                                  {expiresAtInputs[doc.type] && !isPastDate(expiresAtInputs[doc.type] ?? '') ? (
                                    <FileUpload
                                      value={[]}
                                      onChange={(files) => handleLegalDocUpload(doc.type, files)}
                                      helperText="Sólo PDF · Máx 5MB"
                                      accept=".pdf"
                                      multiple={false}
                                      maxSize={5}
                                    />
                                  ) : (
                                    <p className="text-xs text-text-subtle" role="status">
                                      Indica una fecha de caducidad en vigor para poder seleccionar el archivo.
                                    </p>
                                  )}
                                  <div className="flex justify-end">
                                    <Button variant="outline" size="sm" className={TINTED_BUTTON} onClick={() => setUploadingFor(null)}>
                                      Cancelar
                                    </Button>
                                  </div>
                                </>
                              )}
                </>
              )}
            </div>
          </DocRow>
        );
      })}
    </DocList>
  );

  return (
    <>
        <div className="space-y-6">
          {/* Error global de carga */}
          {error && (
            <Alert variant="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Error al guardar */}
          {saveError && (
            <Alert variant="error" id="docs-save-error">
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}

          {/* Aviso global — documentos críticos */}
          {!loading && !error && expiredCount > 0 && (
            <Alert variant="error">
              <AlertDescription>
                <strong>Tienes {expiredCount} documento{expiredCount > 1 ? 's' : ''} caducado{expiredCount > 1 ? 's' : ''}.</strong>{' '}
                Tu perfil y productos están ocultos en la plataforma hasta que renueves y sean verificados.
              </AlertDescription>
            </Alert>
          )}

          {!loading && !error && rejectedCount > 0 && (
            <Alert variant="error">
              <AlertDescription>
                <strong>{rejectedCount} documento{rejectedCount > 1 ? 's' : ''} ha{rejectedCount > 1 ? 'n' : ''} sido rechazado{rejectedCount > 1 ? 's' : ''}.</strong>{' '}
                Revisa el motivo y sube el documento correcto.
              </AlertDescription>
            </Alert>
          )}

          {!loading && !error && expiringSoonCount > 0 && expiredCount === 0 && (
            <Alert variant="warning">
              <AlertDescription>
                Tienes <strong>{expiringSoonCount} documento{expiringSoonCount > 1 ? 's' : ''}</strong> que caduca{expiringSoonCount === 1 ? '' : 'n'} en menos de {EXPIRING_SOON_DAYS} días. Renuévalos ahora para evitar interrupciones.
              </AlertDescription>
            </Alert>
          )}

          {/* ═══ PARA PODER VENDER (obligatorio) ═══ */}
          {!loading && !error && (
            <section id="documentos-obligatorios" aria-labelledby="required-title" className="scroll-mt-24 space-y-4">
              <div>
                <h2 id="required-title" className="flex items-center gap-2 text-lg font-semibold text-origen-bosque">
                  <Shield className="w-5 h-5 text-hoja-tinta" />
                  Para poder vender
                  <Badge variant="danger" size="sm">Obligatorio</Badge>
                </h2>
                <p className="text-sm text-text-subtle">
                  Solo necesitas esto. No hace falta que subas tu DNI ni tu NIF: validamos tu número y Stripe comprueba tu identidad. Cuando lo
                  tengas, el equipo de Origen lo revisa en 24-48 h laborables.
                </p>
              </div>
              {requiredBefore}
              {showCensal && (
                <div id="censal" className="scroll-mt-24">
                  {renderLegalDocs(legalDocs.filter((d) => d.type === 'CENSAL_AEAT'))}
                </div>
              )}
              {requiredAfter}
            </section>
          )}

          {/* ═══ OPCIONAL: seguro y formación ═══ (sin caja propia: las filas ya son cards y una card dentro de otra rompe la guía de diseño) */}
          {!loading && !error && (
            <div id="opcionales" className="scroll-mt-24 space-y-6">
            <section aria-labelledby="legal-docs-title" className="space-y-3">
              <div>
                <h2 id="legal-docs-title" className="flex items-center gap-2 text-lg font-semibold text-origen-bosque">
                  <Shield className="w-5 h-5 text-hoja-tinta" />
                  Seguro y formación
                  <span className="rounded-full bg-origen-pastel px-2.5 py-0.5 text-xs font-semibold text-hoja-tinta">Opcional</span>
                </h2>
                <p className="text-sm text-text-subtle">
                  No hacen falta para vender, pero si los subes y los verificamos, tu perfil muestra un sello de confianza.
                </p>
              </div>
              {renderLegalDocs(legalDocs.filter((d) => d.type !== 'CENSAL_AEAT'))}
            </section>

            {/* Certificaciones */}
            <section aria-labelledby="quality-certs-title" className="space-y-3">
              <div>
                <h2 id="quality-certs-title" className="flex items-center gap-2 text-lg font-semibold text-origen-bosque">
                  <Award className="w-5 h-5 text-hoja-tinta" />
                  Certificados de calidad
                  <span className="rounded-full bg-origen-pastel px-2.5 py-0.5 text-xs font-semibold text-hoja-tinta">Opcional</span>
                </h2>
                <p className="text-sm text-text-subtle">
                  Ecológico, denominación de origen… Avalan tus productos y se muestran en tu perfil.
                </p>
              </div>
              <div>
                <DocList label="Certificados de calidad">
                  {certRows.map((cert) => {
                    const hasUploadedDocument = hasDocumentReference(cert.documentRef, cert.documentUrl);
                    const showUploadZone = uploadingFor === cert.certificationId;
                    const showUploadButton = !hasUploadedDocument && !showUploadZone;
                    return (
                      <DocRow
                        key={cert.certificationId}
                        testId={`cert-row-${cert.certificationId}`}
                        icon={Award}
                        title={cert.name}
                        subtitle={cert.issuingBody}
                        status={getStatusBadge(hasUploadedDocument ? cert.status : null, cert.expiresAt)}
                        meta={
                          cert.expiresAt ? (
                            <span className={cert.status === 'EXPIRED' ? 'text-feedback-danger-text' : isExpiringSoon(cert.expiresAt) ? 'text-feedback-warning-text' : undefined}>
                              Caduca el {formatDate(cert.expiresAt)}
                            </span>
                          ) : undefined
                        }
                        actions={
                          <>
                            {hasUploadedDocument && !showUploadZone && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                className={TINTED_BUTTON}
                                aria-label={`Ver documento ${cert.name}`}
                                disabled={openingDoc === cert.documentRef}
                                leftIcon={<Eye className="w-4 h-4" />}
                                onClick={() => handleOpenDocument(cert.documentRef, cert.documentUrl, false, cert.name)}
                              >
                                Ver
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className={TINTED_BUTTON}
                                disabled={savingFor === cert.certificationId}
                                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                                onClick={() => requestReplace(cert.certificationId, cert.name, 'cert', cert.status)}
                              >
                                Actualizar
                              </Button>
                            </>
)}
                            {showUploadButton && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                className={TINTED_BUTTON}
                                disabled={savingFor === cert.certificationId}
                                leftIcon={<Upload className="w-3.5 h-3.5" />}
                                onClick={() => setUploadingFor(cert.certificationId)}
                              >
                                Subir certificado
                              </Button>
                            </>
)}
                          </>
                        }
                        notes={
                          <>
                            {hasUploadedDocument && cert.status === 'VERIFIED' && cert.verifiedAt && (
                            <p className="text-xs text-origen-hoja flex items-center gap-1">
                              <CheckCircle className="w-3 h-3" />
                              Verificada el {formatDate(cert.verifiedAt)}
                            </p>
                          )}

                          {cert.status === 'REJECTED' && (
                            <StatusNote tone="danger" icon={<AlertCircle className="w-3.5 h-3.5" />}>
                              {cert.rejectedReason
                                ? <>Certificado rechazado: <strong>{cert.rejectedReason}</strong>. Sube una nueva versión del documento.</>
                                : 'Certificado rechazado. Sube una nueva versión del documento.'}
                            </StatusNote>
                          )}

                          {cert.pendingDocumentRef && (
                            <StatusNote tone="warning" icon={<Clock className="w-3.5 h-3.5" />}>
                              Renovación pendiente de revisión. El certificado actual permanece activo.
                            </StatusNote>
                          )}

                          {cert.status === 'EXPIRED' && (
                            <StatusNote tone="danger" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                              Este certificado caducó el {formatDate(cert.expiresAt)}. Renuévalo antes de volver a usarlo.
                            </StatusNote>
                          )}

                          {cert.status === 'PENDING' && (
                            <StatusNote tone="warning" icon={<Clock className="w-3.5 h-3.5" />}>
                              Tu certificado está siendo revisado. Te notificaremos cuando esté verificado.
                            </StatusNote>
                          )}
                          </>
                        }
                        expanded={showUploadZone}
                      >
                        <div className="space-y-3">
                          {certError?.id === cert.certificationId && (
                            <Alert variant="error">
                              <AlertDescription>{certError.message}</AlertDescription>
                            </Alert>
                          )}
                          <DateInput
                                id={`expires-cert-${cert.certificationId}`}
                                label="Fecha de caducidad (obligatoria)"
                                min={today}
                                value={expiresAtCertInputs[cert.certificationId] ?? ''}
                                onChange={(e) => setExpiresAtCertInputs((prev) => ({ ...prev, [cert.certificationId]: e.target.value }))}
                                error={isPastDate(expiresAtCertInputs[cert.certificationId] ?? '') ? PAST_EXPIRY_MESSAGE : undefined}
                                required
                              />
                              {savingFor === cert.certificationId ? (
                                <div className="flex flex-col items-center justify-center gap-2 py-6">
                                  <Spinner size="sm" variant="primary" />
                                  <span className="text-xs text-text-subtle">Subiendo certificado…</span>
                                </div>
                              ) : (
                                <>
                                  {expiresAtCertInputs[cert.certificationId] && !isPastDate(expiresAtCertInputs[cert.certificationId]) ? (
                                    <FileUpload
                                      value={[]}
                                      onChange={(files) => handleCertUpload(cert.certificationId, files)}
                                      helperText="Sólo PDF · Máx 5MB"
                                      accept=".pdf"
                                      multiple={false}
                                      maxSize={5}
                                    />
                                  ) : (
                                    <p className="text-xs text-text-subtle" role="status">
                                      Indica una fecha de caducidad en vigor para poder seleccionar el archivo.
                                    </p>
                                  )}
                                  <div className="flex justify-end">
                                    <Button variant="outline" size="sm" className={TINTED_BUTTON} onClick={() => setUploadingFor(null)}>
                                      Cancelar
                                    </Button>
                                  </div>
                                </>
                              )}
                        </div>
                      </DocRow>
                    );
                  })}
                </DocList>
              </div>
            </section>
            </div>
          )}

        </div>

      <Dialog open={viewer !== null} onOpenChange={(open) => { if (!open) setViewer(null); }}>
        <DialogContent showCloseButton={false} className="max-w-3xl">
          <DialogHeaderWithClose>
            <DialogTitle>{viewer?.title}</DialogTitle>
            <DialogDescription>Vista previa del documento subido.</DialogDescription>
          </DialogHeaderWithClose>
          {viewer && (
            <div className="space-y-3">
              <div className="max-h-[70vh] overflow-auto rounded-2xl border border-border-subtle bg-surface-alt">
                {viewer.isPdf ? (
                  <iframe src={viewer.url} title={viewer.title} className="h-[65vh] w-full" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={viewer.url} alt={viewer.title} className="mx-auto h-auto max-w-full" />
                )}
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <a
                  href={viewer.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center px-4 py-2 text-sm font-semibold ${TINTED_BUTTON}`}
                >
                  Abrir en pestaña nueva
                </a>
                <a
                  href={viewer.url}
                  download
                  className="inline-flex items-center rounded-xl bg-origen-pradera px-4 py-2 text-sm font-semibold text-white hover:bg-origen-hoja"
                >
                  Descargar
                </a>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Dialog de confirmación de reemplazo ──────────────────────────────── */}
      <ConfirmDialog
        open={confirmReplace !== null}
        onOpenChange={(open) => { if (!open) setConfirmReplace(null); }}
        title="¿Actualizar el documento verificado?"
        description={confirmReplace?.label}
        icon={<AlertTriangle className="w-5 h-5" />}
        body={'El equipo de Origen volverá a revisar el nuevo archivo. Mientras tanto no se verá el sello de verificado. Tu perfil y tus productos siguen visibles.'}
        highlightLabel="Impacto"
        highlightValue="Sin impacto en la visibilidad"
        confirmLabel="Sí, actualizar"
        confirmVariant="danger"
        cancelLabel="Cancelar"
        onConfirm={handleConfirmReplace}
        onCancel={() => setConfirmReplace(null)}
      />
    </>
  );
}

