'use client';

import Link from 'next/link';
import { CheckCircle2, Circle } from 'lucide-react';
import { Stepper, type Step } from '@arcediano/ux-library';
import { useAuth } from '@/contexts/AuthContext';
import { useReadiness } from '@/contexts/ReadinessContext';

export type ProfileStepKey = 'personal' | 'negocio' | 'direcciones' | 'tienda' | 'documentacion';

interface ProfileStepDef {
  key: ProfileStepKey;
  title: string;
  description: string;
  href: string;
}

/** Los cinco pasos del perfil, en el orden en que se rellenan. Cada uno es una pantalla con un solo asunto. */
export const PROFILE_STEPS: readonly ProfileStepDef[] = [
  { key: 'personal', title: 'Tú', description: 'Tus datos de contacto como productor.', href: '/dashboard/profile/personal' },
  { key: 'negocio', title: 'Tu negocio', description: 'Lo que aparece en tus facturas y en tu tienda.', href: '/dashboard/profile/business?tab=datos' },
  { key: 'direcciones', title: 'Dónde estás', description: 'Dónde produces, facturas y recibes devoluciones.', href: '/dashboard/profile/business?tab=direcciones' },
  { key: 'tienda', title: 'Tu tienda', description: 'Lo que ve el cliente: logo, cabecera, historia y fotos.', href: '/dashboard/profile/business?tab=tienda' },
  { key: 'documentacion', title: 'Documentación', description: 'Lo necesario para empezar a vender.', href: '/dashboard/profile/verification' },
];

export function profileStepIndex(key: ProfileStepKey): number {
  return PROFILE_STEPS.findIndex((step) => step.key === key);
}

/** Paso anterior y siguiente (o null en los extremos), para «Atrás» y «Guardar y continuar». */
export function neighbourSteps(key: ProfileStepKey): { prev: ProfileStepDef | null; next: ProfileStepDef | null } {
  const index = profileStepIndex(key);
  return { prev: PROFILE_STEPS[index - 1] ?? null, next: PROFILE_STEPS[index + 1] ?? null };
}

/** Qué pasos están completos, con los mismos datos que usa el resto del portal para decidir si se puede vender. */
export function useProfileDone(): { done: Record<ProfileStepKey, boolean>; isLoading: boolean } {
  const { user } = useAuth();
  const { readiness, isLoading } = useReadiness();
  const checks = readiness?.profileChecks;
  const passed = (...keys: Array<keyof NonNullable<typeof checks>>) =>
    Boolean(checks) && keys.every((key) => checks?.[key]?.passed !== false);
  const docsPending = (readiness?.blockers ?? []).some(
    (b) => b.startsWith('VERIFICATION_NOT_COMPLETE') || b.startsWith('DOCUMENT_'),
  );
  return {
    isLoading,
    done: {
      personal: Boolean(user?.firstName && user?.lastName && user?.phone),
      negocio: passed('businessName', 'taxId', 'entityType'),
      direcciones: passed('location'),
      tienda: passed('categories', 'logo', 'tagline'),
      documentacion: !docsPending,
    },
  };
}

/** Progreso del perfil: cinco pasos, el actual resaltado y la lista completa plegada. */
export function ProfileStepper({ current, compact = false }: { current: ProfileStepKey; compact?: boolean }) {
  const { done } = useProfileDone();
  return <ProfileStepperView current={current} done={done} compact={compact} />;
}

export function ProfileStepperView({
  current,
  done,
  compact = false,
}: {
  current: ProfileStepKey;
  done: Record<ProfileStepKey, boolean>;
  compact?: boolean;
}) {
  const index = profileStepIndex(current);
  const total = PROFILE_STEPS.length;
  const active = PROFILE_STEPS[index];

  // Versión compacta: una sola línea con barra de cinco tramos, para pantallas que ya traen su propio paso a paso.
  if (compact) {
    const previous = PROFILE_STEPS[index - 1];
    return (
      <nav aria-label="Progreso de tu perfil" data-testid="profile-stepper-compact" className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-origen-bosque">
            Perfil · Paso {index + 1} de {total} · {active.title}
          </p>
          {previous ? (
            <Link
              href={previous.href}
              className="flex min-h-11 items-center text-sm font-semibold text-origen-pino hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
            >
              ‹ {previous.title}
            </Link>
          ) : null}
        </div>
        <ol className="flex gap-1.5" aria-hidden="true">
          {PROFILE_STEPS.map((step) => (
            <li
              key={step.key}
              className={`h-1.5 flex-1 rounded-full ${
                step.key === current ? 'bg-origen-bosque' : done[step.key] ? 'bg-origen-pradera' : 'bg-border-subtle'
              }`}
            />
          ))}
        </ol>
      </nav>
    );
  }

  const steps: Step[] = PROFILE_STEPS.map((step) => ({
    id: step.key,
    title: step.title,
    description: step.key === current ? 'Ahora' : done[step.key] ? 'Hecho' : undefined,
    status: step.key === current ? 'active' : done[step.key] ? 'completed' : 'pending',
  }));
  const doneCount = PROFILE_STEPS.filter((step) => done[step.key]).length;

  return (
    <div data-testid="profile-stepper" className="space-y-4">
      <section
        aria-label="Progreso de tu perfil"
        className="rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:p-5"
      >
        <div className="hidden sm:block">
          <Stepper steps={steps} currentStep={index} orientation="horizontal" showDescriptions />
        </div>
        <div className="sm:hidden">
          <p className="text-sm font-semibold text-origen-bosque">
            Paso {index + 1} de {total} · {active.title}
          </p>
          <div className="mt-2">
            <Stepper steps={steps} currentStep={index} orientation="horizontal-dots" />
          </div>
        </div>
        <details className="group mt-3 rounded-xl bg-surface" data-testid="profile-all-steps">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 text-sm font-semibold text-origen-bosque [&::-webkit-details-marker]:hidden">
            <span>Ver todos los pasos</span>
            <span className="text-xs font-medium text-text-subtle">
              {doneCount} de {total} completos
            </span>
          </summary>
          <ul className="divide-y divide-border-subtle border-t border-border-subtle">
            {PROFILE_STEPS.map((step) => (
              <li key={step.key}>
                <Link
                  href={step.href}
                  aria-current={step.key === current ? 'step' : undefined}
                  className="flex min-h-12 items-center gap-3 px-3 py-2 text-sm hover:bg-origen-pastel/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
                >
                  {done[step.key] ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-feedback-success" aria-hidden="true" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-text-subtle" aria-hidden="true" />
                  )}
                  <span className="flex-1 font-medium text-origen-bosque">{step.title}</span>
                  <span className="text-xs text-text-subtle">{done[step.key] ? 'Completo' : 'Pendiente'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <div className="space-y-1" data-testid="profile-step-header">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-text-subtle">
          Paso {index + 1} de {total}
        </p>
        <h2 className="text-lg font-semibold text-origen-bosque sm:text-xl">{active.title}</h2>
        <p className="text-sm text-text-subtle">{active.description}</p>
      </div>
    </div>
  );
}

/** Barra fija inferior con «Atrás» y la acción principal de cada paso. */
export function ProfileStepBar({
  onBack,
  onNext,
  nextLabel,
  isSaving,
  disabled,
  status,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel: string;
  isSaving?: boolean;
  disabled?: boolean;
  status?: string | null;
}) {
  return (
    <div className="mx-auto max-w-[680px] rounded-2xl border border-border-subtle bg-surface-alt/95 p-3 shadow-lg backdrop-blur-md">
      {status ? (
        <p role="status" className="px-1 pb-2 text-xs font-medium text-origen-bosque">
          {status}
        </p>
      ) : null}
      <div className="flex gap-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-11 flex-1 rounded-xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-origen-bosque hover:bg-origen-pastel/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
          >
            Atrás
          </button>
        ) : null}
        <button
          type="button"
          onClick={onNext}
          disabled={disabled || isSaving}
          className="min-h-11 flex-[2] rounded-xl bg-origen-bosque px-4 text-sm font-semibold text-white hover:bg-origen-pino focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera disabled:opacity-60"
        >
          {isSaving ? 'Guardando…' : nextLabel}
        </button>
      </div>
    </div>
  );
}
