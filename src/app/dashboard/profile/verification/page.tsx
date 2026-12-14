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
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { Button, PageLoader, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';
import { ProfileSectionNav } from '@/app/dashboard/profile/components/ProfileSectionNav';
import { useReadiness } from '@/contexts/ReadinessContext';
import { getMyVerification, type SellerVerificationView } from '@/lib/api/onboarding';
import { ActivitySection } from './ActivitySection';
import { DeclarationSection } from './DeclarationSection';
import { RegistrationsPanel } from './RegistrationsPanel';
import { DocumentsManager } from './DocumentsManager';
import { GatewayError } from '@/lib/api/client';
import { buildVerificationSteps, getVerificationSummary, type StepState } from './verification-utils';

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

const dateFmt = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function VerificationPage() {
  const { readiness } = useReadiness();
  const [data, setData] = useState<SellerVerificationView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
  const doneCount = steps.filter(isSent).length;
  const allSent = steps.filter((st) => st.key !== 'payments').every(isSent);
  const summary = data ? getVerificationSummary(data.status, allSent) : null;
  const progressPct = steps.length > 0 ? Math.round((doneCount / steps.length) * 100) : 0;

  return (
    <div className="w-full">
      <div className={`container mx-auto space-y-4 px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
        <div>
          <PageHeader
            title="Documentación y verificación"
            description="Lo mínimo que necesitas para vender, y los sellos de confianza opcionales."
            badgeText="Perfil comercial"
            badgeIcon={ShieldCheck}
            tooltip="Documentación y verificación"
            tooltipDetailed="Para vender solo necesitas: indicar tu actividad, el registro que ella requiera, el certificado de situación censal, aceptar la declaración responsable y conectar tu cuenta de cobro. No hace falta subir tu DNI ni tu NIF. Hasta que el equipo de Origen lo verifique, tu perfil y tus productos no son visibles en el marketplace. El seguro, la formación y los certificados de calidad son opcionales."
          />
          <ProfileSectionNav className="mt-3" />
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-feedback-danger/30 border-l-4 border-l-feedback-danger bg-surface-alt p-4 shadow-subtle"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-feedback-danger" aria-hidden="true" />
            <p className="text-sm text-origen-bosque">{error}</p>
          </div>
        )}

        {data && summary && (
          <>
            <section
              aria-labelledby="verification-status"
              data-testid="verification-status-card"
              className="rounded-[28px] border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:p-6"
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

              <div className="mt-4" data-testid="verification-progress">
                <div className="flex items-center justify-between text-xs font-semibold text-origen-bosque">
                  <span>
                    {doneCount} de {steps.length} pasos completados
                  </span>
                  <span className="text-text-subtle">{progressPct}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Progreso de la verificación"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressPct}
                  className="mt-1.5 h-2 overflow-hidden rounded-full bg-origen-pastel"
                >
                  <div className="h-full rounded-full bg-origen-pradera transition-all" style={{ width: `${progressPct}%` }} />
                </div>
              </div>

              <ol aria-label="Pasos para vender" className="mt-4 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                {steps.map((step) => {
                  const Icon = STEP_ICONS[step.key] ?? Circle;
                  const style = STATE_STYLE[step.state];
                  const body = (
                    <>
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.circle}`}>
                        <StateIcon state={step.state} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-origen-bosque">
                          <Icon className="h-4 w-4 shrink-0 text-hoja-tinta" aria-hidden="true" />
                          <span className="truncate">{step.title}</span>
                        </span>
                        <span className="block truncate text-xs text-text-subtle">{step.state === 'error' || step.state === 'todo' ? step.description : style.label}</span>
                      </span>
                    </>
                  );
                  return (
                    <li key={step.key} data-testid={`verification-step-${step.key}`}>
                      {step.action ? (
                        <Link
                          href={step.action.href}
                          aria-label={`${step.title}: ${step.action.label}`}
                          className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
                        >
                          {body}
                          <span className="shrink-0 text-xs font-semibold text-hoja-tinta underline underline-offset-2">{step.action.label}</span>
                        </Link>
                      ) : (
                        <div className="flex min-h-12 items-center gap-3 px-2 py-1.5">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>

            <nav aria-label="Ir a una sección" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
              {[
                ['#documentos-obligatorios', 'Para vender'],
                ['#opcionales', 'Opcional'],
                ['#historial', 'Historial'],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  className={`${TINTED_BUTTON} inline-flex min-h-11 shrink-0 items-center px-4 text-sm font-semibold sm:min-h-9`}
                >
                  {label}
                </a>
              ))}
            </nav>

            <DocumentsManager
              requiredBefore={
                <>
                  {data.activity && <ActivitySection activity={data.activity} status={data.status} onSaved={setData} />}
                  {hasProfile && data.activity && (
                    <div id="registros" className="scroll-mt-24">
                      <RegistrationsPanel activity={data.activity} onSaved={setData} />
                    </div>
                  )}
                </>
              }
              requiredAfter={
                data.declaration ? (
                  <DeclarationSection
                    declaration={data.declaration}
                    onAccepted={(declaration) => setData((prev) => (prev ? { ...prev, declaration } : prev))}
                  />
                ) : null
              }
            />

            <details id="historial" className="scroll-mt-24 rounded-2xl border border-border-subtle bg-surface-alt shadow-subtle">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 py-3 text-base font-semibold text-origen-bosque sm:px-5">
                <span>Historial</span>
                <span className="text-xs font-medium text-text-subtle">{data.timeline.length} movimientos</span>
              </summary>
              {data.timeline.length === 0 ? (
                <p className="border-t border-border-subtle p-4 text-sm text-text-subtle">Todavía no hay movimientos.</p>
              ) : (
                <ul className="divide-y divide-border-subtle border-t border-border-subtle">
                  {data.timeline.map((e) => (
                    <li key={e.id} className="px-4 py-3 sm:px-5">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm font-medium text-origen-bosque">{e.label}</p>
                        <time className="text-xs text-text-subtle" dateTime={e.createdAt}>
                          {dateFmt.format(new Date(e.createdAt))}
                        </time>
                      </div>
                      {e.reason && <p className="mt-0.5 text-sm text-text-subtle">{e.reason}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </details>
          </>
        )}
      </div>
    </div>
  );
}
