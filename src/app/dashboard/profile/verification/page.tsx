// 📁 /src/app/dashboard/profile/verification/page.tsx
'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  CheckCircle,
  AlertCircle,
  Circle,
  IdCard,
  Leaf,
  Compass,
  FileText,
  CreditCard,
  ClipboardCheck,
} from 'lucide-react';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { Alert, AlertDescription, AlertTitle, PageLoader, Stepper, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD, type Step } from '@arcediano/ux-library';
import { ProfileSectionNav } from '@/app/dashboard/profile/components/ProfileSectionNav';
import { useReadiness } from '@/contexts/ReadinessContext';
import { getMyVerification, type SellerVerificationView } from '@/lib/api/onboarding';
import { ActivitySection } from './ActivitySection';
import { DeclarationSection } from './DeclarationSection';
import { RegistrationsPanel } from './RegistrationsPanel';
import { DocumentsManager } from './DocumentsManager';
import { GatewayError } from '@/lib/api/client';
import { buildVerificationSteps, getVerificationSummary, splitVerificationSteps, type StepState, type VerificationStep } from './verification-utils';

const STEP_ICONS: Record<string, typeof IdCard> = {
  fiscal: IdCard,
  activity: Compass,
  registrations: Leaf,
  censal: FileText,
  declaration: ClipboardCheck,
  payments: CreditCard,
};

const STATE_STYLE: Record<StepState, { circle: string; label: string }> = {
  done: { circle: 'bg-origen-pradera text-white', label: 'Completado' },
  waiting: { circle: 'bg-origen-pastel text-hoja-tinta ring-2 ring-origen-pradera/50', label: 'Enviado · en revisión' },
  error: { circle: 'bg-feedback-danger-subtle text-feedback-danger', label: 'Requiere acción' },
  todo: { circle: 'bg-surface text-hoja-tinta border border-border-subtle', label: 'Pendiente' },
};

function StateIcon({ state }: { state: StepState }) {
  if (state === 'done') return <CheckCircle className="h-5 w-5" aria-hidden="true" />;
  if (state === 'error') return <AlertCircle className="h-5 w-5" aria-hidden="true" />;
  if (state === 'waiting') return <Clock className="h-5 w-5" aria-hidden="true" />;
  return <Circle className="h-5 w-5" aria-hidden="true" />;
}

function StepRow({ step, onSelect }: { step: VerificationStep; onSelect: (key: VerificationStep['key']) => void }) {
  const Icon = STEP_ICONS[step.key] ?? Circle;
  const style = STATE_STYLE[step.state];
  const body = (
    <>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.circle}`}>
        <StateIcon state={step.state} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-1.5 text-sm font-semibold leading-snug text-origen-bosque">
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
          <span>{step.title}</span>
        </span>
        <span className="block text-xs leading-snug text-text-subtle">{step.state === 'error' || step.state === 'todo' ? step.description : style.label}</span>
      </span>
    </>
  );
  const local = step.action?.href.startsWith('#');
  const rowClass = 'flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera';
  const actionLabel = step.action ? <span className="shrink-0 text-xs font-semibold text-hoja-tinta underline underline-offset-2">{step.action.label}</span> : null;
  return (
    <div data-testid={`verification-step-${step.key}`}>
      {step.action && local ? (
        <button type="button" aria-label={`${step.title}: ${step.action.label}`} onClick={() => onSelect(step.key)} className={rowClass}>
          {body}
          {actionLabel}
        </button>
      ) : step.action ? (
        <Link href={step.action.href} aria-label={`${step.title}: ${step.action.label}`} className={rowClass}>
          {body}
          {actionLabel}
        </Link>
      ) : (
        <div className="flex min-h-12 items-center gap-3 px-2 py-1.5">{body}</div>
      )}
    </div>
  );
}

const HASH_TO_STEP: Record<string, VerificationStep['key']> = {
  activity: 'activity',
  registros: 'registrations',
  censal: 'censal',
  declaration: 'declaration',
};

const dateFmt = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function VerificationPage() {
  const { readiness } = useReadiness();
  const [data, setData] = useState<SellerVerificationView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Paso elegido a mano (por un enlace o por la lista); si no, se sigue el «siguiente paso» calculado. */
  const [chosen, setChosen] = useState<VerificationStep['key'] | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await getMyVerification());
    } catch (e) {
      setError(e instanceof GatewayError ? e.message : 'No se pudo cargar el estado de verificación.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Las anclas de los avisos y de la lista de pasos eligen qué paso se enseña (solo se pinta el paso actual).
  useEffect(() => {
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.replace(/^#/, ''));
      const key = HASH_TO_STEP[id];
      if (key) setChosen(key);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, []);

  // Los avisos («Hemos recibido tu certificado…») enlazan a un registro concreto (#censal, #registros…): la página y sus secciones
  // se pintan tras cargar datos, así que el ancla nativa del navegador llega tarde; se busca el elemento con unos reintentos.
  const ready = !loading && !!data;
  useEffect(() => {
    if (!ready || typeof window === 'undefined') return;
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ''));
    if (!id) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      const el = document.getElementById(id);
      tries += 1;
      if (el) {
        window.clearInterval(timer);
        if (el instanceof HTMLDetailsElement) el.open = true;
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (tries >= 15) {
        window.clearInterval(timer);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [ready]);

  if (loading) return <PageLoader message="Cargando verificación..." />;

  const steps = data ? buildVerificationSteps(data, data.activity, readiness?.payment?.status) : [];
  const hasProfile = !!data?.activity?.profile;
  // «Hecho» desde el punto de vista del productor: lo ha aportado (aunque aún lo esté revisando Origen o Stripe).
  const isSent = (st: { state: StepState }) => st.state === 'done' || st.state === 'waiting';
  // Los pasos opcionales (establecimiento autorizado, dato nuevo de un productor ya habilitado) no cuentan para el progreso.
  const required = steps.filter((st) => !st.optional);
  const doneCount = required.filter(isSent).length;
  const allSent = required.filter((st) => st.key !== 'payments').every(isSent);
  const summary = data ? getVerificationSummary(data.status, allSent) : null;
  const { next, rest, done } = splitVerificationSteps(steps);
  const mainSteps = steps.filter((st) => !st.optional);
  const focusKey = (chosen && mainSteps.some((st) => st.key === chosen) ? chosen : null) ?? next?.key ?? mainSteps[mainSteps.length - 1]?.key ?? null;
  const focusIndex = Math.max(0, mainSteps.findIndex((st) => st.key === focusKey));
  const focusStep = mainSteps[focusIndex] ?? null;
  const stepperSteps: Step[] = mainSteps.map((st, i) => ({
    id: st.key,
    title: st.title,
    description: st.state === 'waiting' ? 'En revisión' : st.state === 'done' ? 'Hecho' : st.state === 'error' ? 'Requiere acción' : i === focusIndex ? 'Ahora' : undefined,
    status: st.state === 'done' || st.state === 'waiting' ? 'completed' : st.state === 'error' ? 'error' : i === focusIndex ? 'active' : 'pending',
  }));
  const advance = () => setChosen(null);

  return (
    <div className="w-full">
      <div className={`container mx-auto space-y-4 px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
        <div>
          <PageHeader
            title="Documentación y verificación"
            description="Lo mínimo que necesitas para vender, y los sellos de confianza opcionales."
            badgeText="Perfil del productor"
            badgeIcon={ShieldCheck}
            tooltip="Documentación y verificación"
            tooltipDetailed="Para vender solo necesitas: indicar tu actividad, el registro que ella requiera, el certificado de situación censal, aceptar la declaración responsable y conectar tu cuenta de cobro. No hace falta subir tu DNI ni tu NIF. Hasta que el equipo de Origen apruebe cada requisito, tu perfil y tus productos no son visibles en el marketplace; al aprobarse todos, te habilitamos automáticamente. El seguro, la formación y los certificados de calidad son opcionales."
          />
          <ProfileSectionNav className="mt-3" />
        </div>

        {error && (
          <Alert variant="error">
            <AlertTitle>No se pudo cargar la verificación</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {data && summary && (
          <>
            <section
              aria-labelledby="verification-status"
              data-testid="verification-status-card"
              className="rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:p-6"
            >
              <div className="flex items-start gap-3 sm:gap-4">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                    summary.tone === 'success'
                      ? 'bg-origen-pradera text-white'
                      : summary.tone === 'danger'
                        ? 'bg-feedback-danger-subtle text-feedback-danger'
                        : 'bg-origen-pastel text-hoja-tinta'
                  }`}
                >
                  {summary.tone === 'danger' ? (
                    <ShieldAlert className="h-6 w-6" aria-hidden="true" />
                  ) : summary.tone === 'success' ? (
                    <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                  ) : (
                    <Clock className="h-6 w-6" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 id="verification-status" className="text-lg font-semibold text-origen-bosque sm:text-xl">
                    {summary.title}
                  </h2>
                  <p className="mt-1 text-sm text-text-subtle">{summary.description}</p>
                  {data.statusReason && summary.tone !== 'success' && (
                    <p className="mt-2 rounded-xl bg-surface p-3 text-sm text-origen-bosque">
                      <span className="font-semibold">Motivo: </span>
                      {data.statusReason}
                    </p>
                  )}
                  {data.verifiedAt && summary.tone === 'success' && (
                    <p className="mt-1 text-xs text-text-subtle">Verificado el {dateFmt.format(new Date(data.verifiedAt))}</p>
                  )}
                </div>
              </div>

            </section>

            <section aria-label="Pasos de la verificación" className="rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:p-5" data-testid="verification-stepper">
              <div className="hidden sm:block">
                <Stepper steps={stepperSteps} currentStep={focusIndex} orientation="horizontal" showDescriptions />
              </div>
              <div className="sm:hidden" data-testid="verification-stepper-mobile">
                <p className="text-sm font-semibold text-origen-bosque">
                  Paso {focusIndex + 1} de {mainSteps.length} · {focusStep?.title}
                </p>
                <div className="mt-2">
                  <Stepper steps={stepperSteps} currentStep={focusIndex} orientation="horizontal-dots" />
                </div>
              </div>
              <details className="mt-3 rounded-xl bg-surface" data-testid="verification-all-steps">
                <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-sm font-semibold text-origen-bosque">
                  <span>Ver todos los pasos</span>
                  <span className="text-xs text-text-subtle">{doneCount} de {required.length} enviados</span>
                </summary>
                <ul aria-label="Todos los pasos" className="space-y-1 px-1 pb-2">
                  {[...rest, ...done].map((step) => (
                    <li key={step.key + step.title}>
                      <StepRow step={step} onSelect={setChosen} />
                    </li>
                  ))}
                </ul>
              </details>
            </section>


            <DocumentsManager
              showCensal={focusKey === 'censal'}
              requiredBefore={
                <>
                  {focusStep && (
                    <div className="space-y-1" data-testid="verification-step-header">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        Paso {focusIndex + 1} de {mainSteps.length}
                      </p>
                      <h3 className="text-lg font-semibold text-origen-bosque">{focusStep.title}</h3>
                      {focusStep.state !== 'todo' && <p className="text-sm text-text-subtle">{focusStep.description}</p>}
                    </div>
                  )}
                  {focusKey === 'activity' && data.activity && (
                    <ActivitySection activity={data.activity} status={data.status} onSaved={(d) => { setData(d); advance(); }} />
                  )}
                  {focusKey === 'registrations' && hasProfile && data.activity && (
                    <div id="registros" className="scroll-mt-24">
                      <RegistrationsPanel activity={data.activity} onSaved={(d) => { setData(d); advance(); }} />
                    </div>
                  )}
                  {(focusKey === 'payments' || focusKey === 'fiscal') && focusStep?.action && (
                    <Link
                      href={focusStep.action.href}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-origen-bosque px-5 text-sm font-semibold text-white transition-colors hover:bg-origen-pino focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera focus-visible:ring-offset-2"
                    >
                      {focusStep.action.label}
                    </Link>
                  )}
                </>
              }
              requiredAfter={
                focusKey === 'declaration' && data.declaration ? (
                  <DeclarationSection
                    declaration={data.declaration}
                    onAccepted={(declaration) => { setData((prev) => (prev ? { ...prev, declaration } : prev)); advance(); }}
                  />
                ) : null
              }
            />
          </>
        )}
      </div>
    </div>
  );
}
