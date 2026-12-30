/**
 * @page EditProductPage
 * @description Página de edición de productos.
 */

'use client';

import { parseNetContentFix, formatNetContent } from '@/lib/net-content-fix';
import { useState } from 'react';
import { useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { motion, type Variants } from 'framer-motion';
import { Package, ChevronLeft, ChevronRight, Save, Send, RefreshCw, X } from 'lucide-react';

import { ProductRejectionNotice } from '../../components/ProductRejectionNotice';
import { Badge, Button, ActionBar, PageLoader, PageError, Alert, AlertTitle, AlertDescription, appShellPaddingClass, appShellBottomOffsetClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';
import { PageHeader } from '../../../components/PageHeader';
import { HideBottomTabBar } from '@/components/shared/mobile/HideBottomTabBar';

import {
  CreateProductProgress,
  CreateProductNavigation,
  CreateProductCancelDialog,
  SuccessPublishModal,
  PublicationRequirementsChecklist,
} from '../../components';
import { ProductFormSteps } from '../../components/ProductFormSteps';
import { ProductFormSidebar } from '../../components/ProductFormSidebar';

import { useProductForm, REQUIRED_STEPS_FOR_PUBLISH } from '@/hooks/useProductForm';
import { useAiFeedback } from '@/hooks/useAiFeedback';
import { AiFeedbackNotice } from '../../components/AiFeedbackNotice';
import { useStepTips, KEY_FACTS_BY_STEP } from '@/hooks/useStepTips';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { FORM_STEPS, type FormStepId } from '@/types/product';
import { FormStepsProvider } from '../../components/form-steps-context';
import { SENSITIVE_FIELD_LABELS } from '@/lib/constants/sensitiveFields';

// ─── Animaciones ──────────────────────────────────────────────────────────────

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.2 } },
};

// ─── Componente principal ─────────────────────────────────────────────────────

export default function EditProductPage() {
  const params = useParams();
  const productId = params.id as string;
  const searchParams = useSearchParams();

  const {
    formData,
    activeTab,
    setActiveTab,
    completedTabs,
    foodInfoApplies,
    formSteps,
    isLoading,
    error,
    isSaving,
    isAutoSaving,
    lastSaved,
    isPublishing,
    publishStatus,
    publishError,
    showCancelDialog,
    setShowCancelDialog,
    showSuccessModal,
    setShowSuccessModal,
    skuSuggestion,
    onVariantsChange,
    allStepsCompleted,
    publicationStatus,
    requiredStepErrors,
    hasCertifications,
    certificationsApproved,
    hasPendingManualCerts,
    isEditMode,
    currentStepErrors,
    handleInputChange,
    handleNestedChange,
    handleImagesChange,
    replaceMainImage,
    handleSave,
    handlePublish,
    handleCancel,
    reloadProduct,
    isPublishedProduct,
    isPendingApproval,
    sensitiveDirtyFields,
    pendingSensitiveConfirmation,
    confirmSensitiveSave,
  } = useProductForm(productId);

  const showPageLoader = useDelayedLoading(isLoading);

  const aiFeedback = useAiFeedback(productId, !isPendingApproval);
  // `?step=` (enlaces directos desde «Qué hay que corregir»): abre el paso que arregla el problema.
  const stepFromUrl = searchParams.get('step');
  useEffect(() => {
    const target = FORM_STEPS.find((s) => s.id === stepFromUrl);
    if (target && !isLoading) setActiveTab(target.id);
    // Solo al terminar de cargar el producto: no pisa la navegación posterior del usuario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, stepFromUrl]);

  const tips = useStepTips(activeTab, formData);

  const handleTabChange = (tab: FormStepId) => {
    setShowMobileErrors(false);
    setActiveTab(tab);
  };

  /**
   * Salto desde el aviso de correcciones (arriba de la página): además de cambiar de paso, lleva la
   * vista hasta el formulario. En móvil el paso se abría fuera de pantalla y el productor no se
   * enteraba de que había cambiado.
   */
  const jumpToStep = (tab: FormStepId) => {
    handleTabChange(tab);
    requestAnimationFrame(() => {
      const el = document.getElementById('product-form-step');
      if (!el) return;
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      el.focus({ preventScroll: true });
    });
  };

  // Al fallar el envío a revisión, lleva la vista hasta el aviso (arriba de la página): desde la barra inferior
  // el error salía fuera de pantalla y pulsar «Publicar» parecía no hacer nada.
  useEffect(() => {
    if (publishStatus !== 'error') return;
    const el = document.getElementById('publish-error');
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
  }, [publishStatus, publishError]);

  // ─── Navegación por pasos (usado por ActionBar móvil) ─────────────────────
  const currentIndex = formSteps.findIndex(s => s.id === activeTab);
  const isFirstStep  = currentIndex === 0;
  const isLastStep   = currentIndex === formSteps.length - 1;
  const prevStep     = !isFirstStep ? formSteps[currentIndex - 1].id as FormStepId : null;
  const nextStep     = !isLastStep  ? formSteps[currentIndex + 1].id as FormStepId : null;
  // Lo que aún exige el servidor (p. ej. ingredientes o conservación): manda sobre la comprobación del formulario.
  const serverMissing = publicationStatus?.missing ?? [];
  // El servidor exige además algo que no está en el formulario (actividad, establecimiento autorizado…): se corrige en Verificación.
  const serverBlocked = serverMissing.length > 0 || !!publicationStatus?.restriction;
  const canPublish   = allStepsCompleted && (!hasCertifications || certificationsApproved);

  // Estado para el panel de errores del ActionBar móvil
  const [showMobileErrors, setShowMobileErrors] = useState(false);

  const BLOCKING_STEPS: FormStepId[] = ['basic', 'images', 'pricing'];
  const isMobileStepBlocked = BLOCKING_STEPS.includes(activeTab) && currentStepErrors.length > 0;

  const handlePrev = () => {
    setShowMobileErrors(false);
    if (prevStep) { handleTabChange(prevStep); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };
  const handleNext = () => {
    if (isMobileStepBlocked) {
      setShowMobileErrors(true);
      return;
    }
    setShowMobileErrors(false);
    if (nextStep) { handleTabChange(nextStep); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };

  // `isLoading` (no el `showPageLoader` ya debounced) es lo que decide si se
  // pinta el formulario — si no, durante la ventana de 200 ms en la que
  // useDelayedLoading todavía suprime el spinner (a propósito, para cargas
  // rápidas) se colaba el formulario completo con `defaultFormData` (nombre
  // vacío, sin categoría...) antes de que llegase el producto real: un
  // parpadeo real (formulario en blanco → spinner → datos reales) reportado
  // por el humano, 2026-10-08, al pulsar "Editar" desde el listado. Con esto,
  // esa ventana se queda en blanco (nada que mostrar todavía) en vez de
  // mostrar datos incorrectos, y el spinner solo aparece si la carga tarda
  // más de esos 200 ms.
  if (isLoading) return showPageLoader ? <PageLoader message="Cargando producto..." className="animate-fade-in" /> : null;
  if (error) return <PageError title="Error al cargar" message={error} onRetry={reloadProduct} />;

  return (
    <FormStepsProvider steps={formSteps}>
    <div className="w-full">
      {/* Elementos decorativos — solo desktop */}
      {/* Adorno: recortado en su propio contenedor para que no genere scroll horizontal. */}
      <div className="hidden lg:block pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute top-0 right-0 w-64 h-64 bg-origen-pradera/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
      </div>
      <div className="hidden lg:block fixed bottom-0 left-0 w-48 h-48 bg-origen-hoja/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />

      <PageHeader
        title="Editar producto"
        description={`Editando: ${formData.name || 'Producto sin nombre'} · ${formData.sku || 'SKU no asignado'}`}
        badgeIcon={Package}
        badgeText={isEditMode ? 'Editando producto' : 'Nuevo producto'}
        tooltip="Edición de producto"
        tooltipDetailed="Modifica la información de tu producto existente"
        showBackButton
        onBack={() => setShowCancelDialog(true)}
        actions={
          <div className="flex items-center gap-2">
            {/* El estado de autoguardado ya no se repite aquí (colisionaba con el
                título a 375px, ver historial) -- ahora vive en un aviso único,
                visible en todos los tamaños, justo debajo de la cabecera. */}
            {isEditMode && formData.sku && (
              <Badge variant="leaf" size="sm" className="hidden sm:flex items-center gap-1">
                <Package className="w-3 h-3" />
                SKU: {formData.sku}
              </Badge>
            )}
          </div>
        }
      />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Panel de pasos — en escritorio (≥lg) vive en la columna lateral,
            encima de "Consejos útiles" (ver más abajo); aquí solo para
            móvil/tablet, donde ya era correcto. */}
        <div className="lg:hidden">
          <CreateProductProgress
            currentTab={activeTab}
            completedTabs={completedTabs}
            onTabChange={handleTabChange}
          />
        </div>

        {/* Aviso de autoguardado -- visible en todos los tamaños de pantalla.
            Aclara explícitamente que cada cambio se guarda solo, sin depender
            de llegar al último paso del stepper (fuente de confusión reportada). */}
        <div className="flex items-center gap-2 text-xs text-text-subtle mt-4">
          {isAutoSaving ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              <span>Guardando cambios...</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Los cambios se guardan automáticamente en cada paso, no hace falta llegar al final
                {lastSaved && ` · último guardado ${lastSaved.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`}
              </span>
            </>
          )}
        </div>

        {/* Callouts de "borrador" (pasos pendientes / publicar ya) -- solo
            tienen sentido para un producto que nunca se ha enviado a
            revisión. formData.status colapsa PENDING_APPROVAL a 'draft'
            (ver useProductForm), así que se excluye aparte con
            isPendingApproval -- si no, un producto ya enviado y esperando
            aprobación del admin mostraba "¡Todo completado!, publícalo ya"
            (hallazgo real, petición del humano, 2026-10-09). */}
        {!isPendingApproval && (
          <ProductRejectionNotice reason={formData.rejectionReason} rejectedAt={formData.rejectedAt} className="mt-4" />
        )}
        {aiFeedback && (
          <div className="mt-4">
            <AiFeedbackNotice
              feedback={aiFeedback}
              productId={productId}
              onJumpToStep={jumpToStep}
              onPhotoRegenerated={replaceMainImage}
              onUploadPhoto={(file, url) => replaceMainImage({ key: `temp-${Date.now()}`, url, file })}
              currentAllergens={formData.nutritionalInfo?.allergens ?? []}
              onApplyAllergens={(values) =>
                handleNestedChange('nutritionalInfo', 'allergens', [
                  ...new Set([...(formData.nutritionalInfo?.allergens ?? []), ...values]),
                ])
              }
              currentTextValues={{
                'productionInfo.origin': formData.productionInfo?.origin ?? '',
                'productionInfo.productionMethod': formData.productionInfo?.productionMethod ?? '',
                netContent: formatNetContent(formData.netContent, formData.netContentUnit),
              }}
              onApplyTextFix={(field, corrected) => {
                if (field === 'netContent') {
                  const parsed = parseNetContentFix(corrected);
                  if (!parsed) throw new Error('Formato no válido');
                  handleInputChange('netContent', parsed.netContent);
                  handleInputChange('netContentUnit', parsed.netContentUnit);
                  return;
                }
                handleNestedChange('productionInfo', field.replace('productionInfo.', ''), corrected);
              }}
            />
          </div>
        )}
        {formData.status === 'draft' && !isPendingApproval && !allStepsCompleted && (() => {
          // Solo los pasos obligatorios: Producción y Certificaciones son opcionales y no impiden publicar.
          const pendingSteps = Object.entries(completedTabs)
            .filter(([id, done]) => !done && (REQUIRED_STEPS_FOR_PUBLISH as string[]).includes(id))
            .map(([id]) => FORM_STEPS.find(s => s.id === id)?.label)
            .filter(Boolean);
          return (
            <Alert variant="warning" className="mt-4">
              <AlertTitle>Borrador — este producto no se puede publicar todavía</AlertTitle>
              <AlertDescription>
                {requiredStepErrors.length > 0 ? (
                  <>
                    Para poder publicarlo te falta:
                    <ul className="mt-1 list-disc space-y-0.5 pl-5" data-testid="draft-missing-list">
                      {requiredStepErrors.map((message) => (
                        <li key={message}>{message}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    Pasos pendientes: <span className="font-medium">{pendingSteps.join(', ')}</span>.
                    Complétalos para poder publicar el producto.
                  </>
                )}
              </AlertDescription>
            </Alert>
          );
        })()}
        {formData.status === 'draft' && !isPendingApproval && allStepsCompleted && !serverBlocked && (
          <Alert variant="success" className="mt-4">
            <AlertTitle>¡Todo completado!</AlertTitle>
            <AlertDescription className="space-y-3">
              <p>
                Ya tiene todos los datos necesarios — no hace falta llegar al último paso
                para publicarlo, puedes hacerlo ya mismo desde aquí.
              </p>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Send className="w-4 h-4" />}
                onClick={handlePublish}
                disabled={isPublishing || !canPublish}
                loading={isPublishing}
                loadingText="Publicando..."
              >
                Publicar
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Lo que el servidor aún exige (p. ej. ingredientes o conservación) aunque el formulario parezca completo,
            y el resultado de un envío fallido: con enlaces directos al paso que corrige cada cosa. El error lleva
            la vista hasta aquí (ver el efecto sobre `publishStatus`). */}
        {formData.status === 'draft' && !isPendingApproval && publishStatus === 'error' && (
          <div id="publish-error" role="alert" tabIndex={-1} className="mt-4 space-y-2 rounded-2xl border border-feedback-danger/30 bg-feedback-danger-subtle p-4 text-sm text-feedback-danger-text focus:outline-none">
            <p>
              <span className="font-medium">No se ha podido enviar a revisión.</span>{' '}
              {!serverBlocked ? (publishError ?? 'Revisa los datos e inténtalo de nuevo.') : 'Te falta:'}
            </p>
            {serverBlocked && (
              <PublicationRequirementsChecklist
                publicationStatus={publicationStatus}
                clientMissing={[]}
                onJumpToStep={jumpToStep}
                explicitLinks
                title="Pendiente para publicar"
                className="bg-surface border-feedback-danger/20"
              />
            )}
          </div>
        )}
        {formData.status === 'draft' && !isPendingApproval && publishStatus !== 'error' && allStepsCompleted && serverBlocked && (
          <Alert variant="warning" className="mt-4">
            <AlertTitle>Falta información para publicar</AlertTitle>
            <AlertDescription className="space-y-2">
              <PublicationRequirementsChecklist
                publicationStatus={publicationStatus}
                clientMissing={[]}
                onJumpToStep={jumpToStep}
                explicitLinks
                title="Pendiente para publicar"
              />
            </AlertDescription>
          </Alert>
        )}

        {/* Producto ya publicado con cambios sensibles sin enviar (petición
            del humano, 2026-10-15): antes aparecía un modal bloqueante en
            cuanto se tecleaba el primer carácter de un campo sensible,
            pausando el autoguardado y obligando a confirmar/cancelar antes
            de poder seguir editando otra cosa. Mismo patrón que el aviso de
            "¡Todo completado!" de arriba -- un aviso que no bloquea, se
            puede seguir editando cualquier otro paso, y se manda a revisión
            cuando el productor quiera, sin tener que llegar al último paso.
            Solo aparece si de verdad hay cambios (sensitiveDirtyFields). */}
        {isPublishedProduct && pendingSensitiveConfirmation && sensitiveDirtyFields.length > 0 && (() => {
          const fieldLabels = sensitiveDirtyFields
            .map((field) => SENSITIVE_FIELD_LABELS[field]?.label)
            .filter(Boolean);
          return (
            <Alert variant="warning" className="mt-4">
              <AlertTitle>Tienes cambios listos para publicar</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>
                  Has modificado <span className="font-medium">{fieldLabels.join(', ')}</span>.
                  Al publicar, la IA revisa los cambios al momento: corrige faltas de ortografía,
                  valida la categoría y los textos y, si todo está bien, los publica
                  automáticamente. Mientras tanto tu producto sigue visible con sus datos
                  actuales. Si cambias la foto principal, debe tener fondo blanco y formato
                  cuadrado; si no los cumple te avisaremos y podrás pedir a la IA que la genere.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Send className="w-4 h-4" />}
                  onClick={confirmSensitiveSave}
                  disabled={isSaving}
                  loading={isSaving}
                  loadingText="Publicando..."
                >
                  Publicar cambios
                </Button>
              </AlertDescription>
            </Alert>
          );
        })()}

        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 mt-6"
        >
          {/* padding inferior móvil — reserva el alto del ActionBar fijo.
              ActionBar (showOnDesktop=false, por defecto) solo se oculta a
              partir de lg: (1024px) -- no de sm: -- así que el padding y el
              wrapper de CreateProductNavigation de abajo deben cancelarse/
              mostrarse en el MISMO breakpoint (lg:) o queda un hueco de
              640-1023px sin espacio reservado mientras la ActionBar sigue
              fija abajo, tapando el formulario. */}
          <div
            id="product-form-step"
            tabIndex={-1}
            className={`scroll-mt-24 outline-none lg:col-span-2 space-y-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 64)} lg:pb-0`}
          >
            <ProductFormSteps
              stepErrors={currentStepErrors}
              foodInfoApplies={foodInfoApplies}
              activeTab={activeTab}
              formData={formData}
              completedTabs={completedTabs}
              onInputChange={handleInputChange}
              onNestedChange={handleNestedChange}
              onImagesChange={handleImagesChange}
              skuSuggestion={skuSuggestion}
              productId={productId}
              isPublishedProduct={isPublishedProduct}
              onVariantsChange={onVariantsChange}
            />

            {/* Checklist de requisitos de publicación — móvil/tablet. Vive
                dentro de la columna con scroll normal (que ya reserva
                `appShellPaddingClass` para el ActionBar fijo) en vez de justo
                antes del ActionBar a nivel de página: puesto ahí quedaba
                tapado/cortado por la barra fija al no tener hueco reservado
                debajo (hallazgo real, petición del humano, 2026-10-26,
                captura de pantalla en móvil). */}
            {!isPublishedProduct && (
              <div className="lg:hidden">
                <PublicationRequirementsChecklist
                  publicationStatus={publicationStatus}
                  clientMissing={requiredStepErrors}
                  onJumpToStep={handleTabChange}
                />
              </div>
            )}

            {/* Navegación de pasos — sólo visible en ≥ lg; hasta ahí usa ActionBar */}
            <div className="hidden lg:block">
              <CreateProductNavigation
                currentTab={activeTab}
                onTabChange={handleTabChange}
                completedTabs={completedTabs}
                currentStepErrors={currentStepErrors}
                onSave={handleSave}
                isSaving={isSaving}
                isEditMode={isEditMode}
                isPublishedProduct={isPublishedProduct}
                isPendingApproval={isPendingApproval}
                allStepsCompleted={allStepsCompleted}
                hasCertifications={hasCertifications}
                certificationsApproved={certificationsApproved}
                hasPendingManualCerts={hasPendingManualCerts}
                onPublish={handlePublish}
                isPublishing={isPublishing}
                publishStatus={publishStatus}
                publishError={publishError}
              />
            </div>
          </div>

          {/* Columna lateral de escritorio: panel de pasos + consejos
              útiles apilados dentro de un único `sticky` (petición del
              humano, 2026-10-08) — dos `sticky` independientes nunca
              alinean bien sus offsets porque el panel de pasos cambia de
              alto al condensarse con el scroll. */}
          <div className="hidden lg:block lg:col-span-1">
            <div className="sticky top-16 space-y-4">
              <CreateProductProgress
                currentTab={activeTab}
                completedTabs={completedTabs}
                onTabChange={handleTabChange}
                embedded
              />
              <PublicationRequirementsChecklist
                publicationStatus={publicationStatus}
                clientMissing={requiredStepErrors}
                onJumpToStep={handleTabChange}
              />
              <ProductFormSidebar
                tips={tips}
                keyFact={KEY_FACTS_BY_STEP[activeTab]}
                embedded
              />
            </div>
          </div>
        </motion.div>
      </div>

      {/* ── Panel de errores móvil — aparece sobre el ActionBar ── */}
      {showMobileErrors && currentStepErrors.length > 0 && (
        <div className={`sm:hidden fixed ${appShellBottomOffsetClass(NAV_HEIGHT_MOBILE_DASHBOARD, 40)} left-0 right-0 z-50 mx-4`}>
          <Alert
            variant="error"
            className="shadow-lg"
            trailing={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowMobileErrors(false)}
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </Button>
            }
          >
            <AlertTitle>Completa los campos obligatorios</AlertTitle>
            <AlertDescription>
              <ul className="space-y-1 mt-1">
                {currentStepErrors.map((err, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-feedback-danger shrink-0" aria-hidden="true" />
                    {err}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* ── ActionBar móvil — navegación entre pasos con pulgar ── */}      {/* Oculta el BottomTabBar global mientras el ActionBar está activo */}
      <HideBottomTabBar />      <ActionBar
        primaryAction={
          // "Siguiente" sigue siendo la acción primaria para avanzar de paso
          // en paso en cualquier producto, publicado o no -- "Publicar"/
          // "Guardar cambios" solo sustituyen al primario en el ÚLTIMO paso;
          // en el resto, "Publicar" convive como botón secundario (petición
          // del humano, 2026-10-26: sin esto, en cuanto se cumplían los
          // requisitos "Siguiente" desaparecía del todo y la única forma de
          // avanzar de paso era tocando el stepper de arriba -- hallazgo
          // real, captura de pantalla en edición de producto).
          isLastStep
            ? (isPendingApproval
                ? {
                    id: 'primary',
                    label: isSaving ? 'Guardando...' : 'Guardar cambios',
                    onClick: handleSave,
                    disabled: isSaving,
                    loading: isSaving,
                    leftIcon: <Save className="w-4 h-4" />,
                  }
                : isPublishedProduct
                  // Producto ya publicado: "Publicar" solo aparece si hay cambios
                  // que la IA tenga que validar (petición del humano, 2026-11-18);
                  // sin cambios no hay nada que publicar.
                  ? sensitiveDirtyFields.length > 0
                    ? {
                        id: 'primary',
                        label: 'Publicar cambios',
                        onClick: confirmSensitiveSave,
                        disabled: isSaving,
                        loading: isSaving,
                        loadingText: 'Publicando...',
                        leftIcon: <Send className="w-4 h-4" />,
                      }
                    : {
                        id: 'primary',
                        label: 'Sin cambios por publicar',
                        onClick: handleSave,
                        disabled: true,
                      }
                  : canPublish
                  ? {
                      id: 'primary',
                      label: 'Publicar',
                      onClick: handlePublish,
                      disabled: isPublishing,
                      loading: isPublishing,
                      loadingText: 'Publicando...',
                      leftIcon: <Send className="w-4 h-4" />,
                    }
                  : {
                      id: 'primary',
                      label: 'Completa todos los requisitos',
                      onClick: handleSave,
                      disabled: true,
                    })
            : {
                id: 'primary',
                label: isMobileStepBlocked ? 'Completa este paso' : 'Siguiente',
                onClick: handleNext,
                rightIcon: <ChevronRight className="w-4 h-4" />,
              }
        }
        // Hasta 3 acciones a la vez aquí (Anterior + Publicar + Guardar, ver
        // petición del humano 2026-10-26 más abajo) -- min-w-0 + padding/gap
        // reducidos para que quepan sin desbordar en móviles estrechos (320-
        // 390px): el ActionBar de la librería las reparte con `flex-1` pero
        // sin `min-w-0` cada botón conserva su ancho mínimo de contenido y
        // la fila se sale de la pantalla con 3 (hallazgo real, captura de
        // pantalla en "Editar producto", 2026-11-09). Verificado en
        // Playwright a 320/360/375/390px, con y sin estados "...ando".
        secondaryActions={[
          {
            id: 'prev',
            label: 'Anterior',
            onClick: handlePrev,
            disabled: isFirstStep,
            variant: 'secondary' as const,
            leftIcon: <ChevronLeft className="w-4 h-4" />,
            className: 'min-w-0 px-2.5 gap-1.5',
          },
          ...(!isPublishedProduct && !isPendingApproval && canPublish && !isLastStep
            ? [{
                id: 'publish',
                label: isPublishing ? 'Publicando...' : 'Publicar',
                onClick: handlePublish,
                disabled: isPublishing,
                loading: isPublishing,
                variant: 'primary' as const,
                leftIcon: <Send className="w-4 h-4" />,
                className: 'min-w-0 px-2.5 gap-1.5',
              }]
            : []),
          {
            id: 'save',
            label: isSaving ? 'Guardando...' : 'Guardar',
            onClick: handleSave,
            disabled: isSaving,
            loading: isSaving,
            variant: 'secondary' as const,
            leftIcon: isSaving
              ? <RefreshCw className="w-4 h-4 animate-spin" />
              : <Save className="w-4 h-4" />,
            className: 'min-w-0 px-2.5 gap-1.5',
          },
        ]}
      />

      <CreateProductCancelDialog
        open={showCancelDialog}
        onOpenChange={setShowCancelDialog}
        onConfirm={handleCancel}
      />

      <SuccessPublishModal
        open={showSuccessModal}
        onOpenChange={setShowSuccessModal}
        productName={formData.name || 'Producto'}
      />

    </div>
    </FormStepsProvider>
  );
}
