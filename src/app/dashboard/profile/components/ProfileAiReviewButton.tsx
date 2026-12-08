/**
 * @component ProfileAiReviewButton
 * @description Asistente de IA de "Mi negocio": «Crear el perfil completo» (asistente de pasos) y «Generar solo la
 * cabecera». La opción «Mejorar lo que ya tienes» (revisión de textos y fotos ya escritos) se retiró por petición
 * del humano (2026-12-08). La IA solo propone: nada se guarda hasta que el productor lo acepta.
 *
 * Muestra los créditos restantes siempre a la vista (misma bolsa que crear un producto con el asistente).
 */

'use client';

import { useEffect, useState } from 'react';
import { Image as ImageIcon, ShieldCheck, Sparkles } from 'lucide-react';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@arcediano/ux-library';
import { getAiAssistQuota } from '@/lib/api/ai-assist';
import { BannerAiGenerator } from './BannerAiGenerator';
import { DialogHeaderWithClose } from '@/components/shared/DialogHeaderWithClose';
import { ProfilePackageWizard, type ProfilePackageToSave } from './ProfilePackageWizard';
import type { AiAssistQuota } from '@/lib/ai-assist/label-proposal';
import type { ProfileReviewFields } from '@/lib/ai-assist/profile-review';
import { AI_CREDIT_COST, creditsLabel } from '@/lib/ai-assist/credit-costs';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';

interface ProfileAiReviewButtonProps {
  /** Textos actuales del perfil: solo sirven para saber si el perfil ya tiene contenido (y ocultar los pasos de ayuda). */
  fields: ProfileReviewFields;
  /** Guarda en el perfil el paquete «Crear mi perfil con IA» (foto de cabecera + textos), sin pasar por «Editar». */
  onSavePackage: (pkg: ProfilePackageToSave) => Promise<void>;
  disabled?: boolean;
  /** Nombre del negocio, para generar la cabecera. */
  businessName?: string;
}

export function ProfileAiReviewButton({ fields, onSavePackage, disabled, businessName }: ProfileAiReviewButtonProps) {
  const [wizardOpen, setWizardOpen] = useState(false);
  const [headerDirty, setHeaderDirty] = useState(false);
  const [headerLeaveSignal, setHeaderLeaveSignal] = useState(0);
  const [headerOpen, setHeaderOpen] = useState(false);
  const [quota, setQuota] = useState<AiAssistQuota | null>(null);

  // Cerrar el diálogo de la cabecera: con una imagen ya pagada sin usar no se cierra a la primera, el generador pide confirmación.
  const requestCloseHeader = () => {
    if (headerDirty) setHeaderLeaveSignal((n) => n + 1);
    else setHeaderOpen(false);
  };

  const hasContent = Object.values(fields).some((v) => v?.trim());

  // Los créditos restantes se muestran siempre, no solo al abrir un diálogo.
  useEffect(() => {
    let cancelled = false;
    getAiAssistQuota()
      .then((q) => {
        if (!cancelled) setQuota(q);
      })
      .catch(() => {
        // Degradación silenciosa: se muestra el CTA sin la cifra de créditos.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /** «Crear mi perfil con IA»: el asistente de pasos comprueba él mismo los créditos. */
  function handleCreate() {
    setWizardOpen(true);
  }

  const remaining = quota ? Math.max(0, quota.total - quota.used) : null;

  return (
    <>
      <section
        data-testid="profile-ai-review-banner"
        aria-labelledby="profile-ai-review-banner-title"
        className="rounded-[28px] border border-origen-pradera/30 bg-surface-alt p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-origen-pradera/15">
              <Sparkles className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="profile-ai-review-banner-title" className="text-lg font-semibold text-origen-bosque sm:text-xl">
                Asistente de IA para tu perfil
              </h2>
              <p className="text-sm text-text-subtle">Elige qué quieres que haga. Tú decides qué aceptar y nada se publica sin tu confirmación.</p>
            </div>
          </div>
          <p className="shrink-0 text-sm text-text-subtle sm:text-right" data-testid="profile-ai-review-banner-credits">
            {remaining !== null ? (
              <>
                Te {remaining === 1 ? 'queda' : 'quedan'}{' '}
                <strong className="text-origen-bosque">{creditsLabel(remaining)}</strong>
              </>
            ) : null}
          </p>
        </div>

        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          <article className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-origen-bosque">
                <Sparkles className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                Crear el perfil completo
              </h3>
              <Badge variant="leaf" size="xs">{creditsLabel(AI_CREDIT_COST.PROFILE_REVIEW)}</Badge>
            </div>
            <p className="text-sm text-text-subtle">Foto de cabecera, eslogan, historia y producción a partir de lo que tú cuentas.</p>
            {!hasContent && (
              <ol className="space-y-1.5 text-sm text-text-subtle" data-testid="profile-ai-draft-steps">
                <li>1 · Cuéntale tu negocio.</li>
                <li>2 · Sube una foto horizontal (obligatoria; si no lo es, la ajusta él).</li>
                <li>3 · Revisa y guarda, sin pulsar «Editar».</li>
              </ol>
            )}
            <Button
              type="button"
              variant="primary"
              className="mt-auto"
              disabled={disabled}
              leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
              onClick={handleCreate}
              data-testid={hasContent ? 'profile-ai-draft-secondary' : 'profile-ai-create-primary'}
            >
              Crear mi perfil con IA
            </Button>
          </article>

          <article className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-origen-bosque">
                <ImageIcon className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                Generar solo la cabecera
              </h3>
              <Badge variant="leaf" size="xs">{creditsLabel(AI_CREDIT_COST.PHOTO)}</Badge>
            </div>
            <p className="text-sm text-text-subtle">
              Una foto panorámica creada con IA a partir de lo que haces. Se marca como «creada con IA» y no lleva texto ni logos.
            </p>
            <Button
              type="button"
              variant="ghost"
              className={cn(TINTED_BUTTON, 'mt-auto')}
              disabled={disabled}
              leftIcon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setHeaderOpen(true)}
              data-testid="profile-ai-header-open"
            >
              Crear cabecera con IA
            </Button>
          </article>
        </div>

        <p className="mt-4 flex items-start gap-2 text-xs text-text-subtle">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
          <span>
            ¿Prefieres hacerlo tú? Usa «Editar información del negocio» más abajo. La IA nunca inventa datos y solo se
            gastan créditos si te entrega algo.
          </span>
        </p>
      </section>

      <ProfilePackageWizard open={wizardOpen} onOpenChange={setWizardOpen} onSave={onSavePackage} />

      <Dialog
        open={headerOpen}
        onOpenChange={(next) => {
          if (next) setHeaderOpen(true);
          else requestCloseHeader();
        }}
      >
        <DialogContent className="sm:max-w-2xl" showCloseButton={false} data-testid="profile-ai-header-dialog">
          <DialogHeaderWithClose onClose={requestCloseHeader}>
            <DialogTitle>Crear la cabecera con IA</DialogTitle>
            <DialogDescription>Se guarda como cabecera de tu tienda solo cuando la aceptas.</DialogDescription>
          </DialogHeaderWithClose>
          <div className="px-6 py-5">
            {headerOpen && (
              <BannerAiGenerator
                embedded
                initialOpen
                businessName={businessName}
                onClose={() => setHeaderOpen(false)}
                onDirtyChange={setHeaderDirty}
                leaveSignal={headerLeaveSignal}
                onAccept={(file) => onSavePackage({ fields: {}, banner: file })}
              />
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={requestCloseHeader}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
