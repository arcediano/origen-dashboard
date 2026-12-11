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
  FileBadge,
  IdCard,
  BadgeCheck,
  Leaf,
  Compass,
  FileText,
} from 'lucide-react';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { Button, PageLoader, appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';
import { ProfileSectionNav } from '@/app/dashboard/profile/components/ProfileSectionNav';
import { useReadiness } from '@/contexts/ReadinessContext';
import { getMyVerification, type SellerVerificationView } from '@/lib/api/onboarding';
import { FoodRegistryForm } from './FoodRegistryForm';
import { ActivitySection } from './ActivitySection';
import { DeclarationSection } from './DeclarationSection';
import { RegistrationsPanel } from './RegistrationsPanel';
import { DocumentsManager } from './DocumentsManager';
import { GatewayError } from '@/lib/api/client';
import { buildVerificationSteps, getVerificationSummary, type StepState } from './verification-utils';

const STEP_ICONS: Record<string, typeof IdCard> = {
  fiscal: IdCard,
  activity: Compass,
  document: FileBadge,
  censal: FileText,
  food: Leaf,
  review: BadgeCheck,
};

const STATE_STYLE: Record<StepState, { circle: string; label: string }> = {
  done: { circle: 'bg-origen-pradera text-white', label: 'Completado' },
  current: { circle: 'bg-origen-pastel text-hoja-tinta ring-2 ring-origen-pradera/50', label: 'En curso' },
  error: { circle: 'bg-feedback-danger-subtle text-feedback-danger', label: 'Requiere acción' },
  todo: { circle: 'bg-surface text-hoja-tinta border border-border-subtle', label: 'Pendiente' },
};

function StateIcon({ state }: { state: StepState }) {
  if (state === 'done') return <CheckCircle className="h-5 w-5" aria-hidden="true" />;
  if (state === 'error') return <AlertCircle className="h-5 w-5" aria-hidden="true" />;
  if (state === 'current') return <Clock className="h-5 w-5" aria-hidden="true" />;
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

  if (loading) return <PageLoader message="Cargando verificación..." />;

  const summary = data ? getVerificationSummary(data.status) : null;
  const steps = data ? buildVerificationSteps(data, readiness?.documentChecks?.CIF, data.activity) : [];
  const hasProfile = !!data?.activity?.profile;

  return (
    <div className="w-full">
      <div className={`container mx-auto space-y-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
        <div>
          <PageHeader
            title="Documentación y verificación"
            description="Lo que necesitas para vender y los sellos de confianza opcionales de tu tienda."
            badgeText="Perfil comercial"
            badgeIcon={ShieldCheck}
            tooltip="Documentación y verificación"
            tooltipDetailed="Solo son obligatorios los datos fiscales, el CIF/NIF, el certificado de situación censal y los registros que correspondan a tu actividad. Hasta que el equipo de Origen los verifique, tu perfil y tus productos no son visibles en el marketplace. El seguro, la formación y los certificados de calidad son opcionales."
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
              className="rounded-[28px] border border-border-subtle bg-surface-alt p-5 shadow-subtle sm:p-7"
            >
              <div className="flex items-start gap-4">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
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
                  <p className="mt-1 text-sm text-text-subtle sm:text-base">{summary.description}</p>
                  {data.statusReason && summary.tone !== 'success' && (
                    <p className="mt-3 rounded-xl bg-surface p-3 text-sm text-origen-bosque">
                      <span className="font-semibold">Motivo: </span>
                      {data.statusReason}
                    </p>
                  )}
                  {data.verifiedAt && summary.tone === 'success' && (
                    <p className="mt-2 text-xs text-text-subtle">Verificado el {dateFmt.format(new Date(data.verifiedAt))}</p>
                  )}
                </div>
              </div>
            </section>

            <section aria-labelledby="verification-steps" className="space-y-3">
              <h2 id="verification-steps" className="text-lg font-semibold text-origen-bosque">
                Qué falta para vender
              </h2>
              <p className="text-sm text-text-subtle">
                Para que tu tienda y tus productos se vean en la web necesitas todos los pasos completados.
              </p>
              <ol className="space-y-3">
                {steps.map((step) => {
                  const Icon = STEP_ICONS[step.key] ?? Circle;
                  const style = STATE_STYLE[step.state];
                  return (
                    <li
                      key={step.key}
                      data-testid={`verification-step-${step.key}`}
                      className="flex w-full items-start gap-3 rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:gap-4 sm:p-5"
                    >
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${style.circle}`}>
                        <StateIcon state={step.state} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Icon className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                          <h3 className="font-semibold text-origen-bosque">{step.title}</h3>
                          <span className="text-xs font-medium text-text-subtle">{style.label}</span>
                        </div>
                        <p className="mt-1 text-sm text-text-subtle">{step.description}</p>
                        {step.action && (
                          <Link href={step.action.href} className="mt-3 inline-block">
                            <Button
                              variant={step.state === 'error' ? 'primary' : 'secondary'}
                              size="sm"
                              className={step.state === 'error' ? undefined : TINTED_BUTTON}
                            >
                              {step.action.label}
                            </Button>
                          </Link>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            {data.activity && <ActivitySection activity={data.activity} status={data.status} onSaved={setData} />}

            <DocumentsManager
              censalRequired={hasProfile}
              requiredSlot={
                hasProfile && data.activity ? (
                  <RegistrationsPanel activity={data.activity} onSaved={setData} />
                ) : (
                  <FoodRegistryForm current={data.foodRegistry} timeline={data.timeline} onSaved={setData} />
                )
              }
            />

            {hasProfile && data.declaration && (
              <DeclarationSection
                declaration={data.declaration}
                onAccepted={(declaration) => setData((prev) => (prev ? { ...prev, declaration } : prev))}
              />
            )}

            <section aria-labelledby="verification-history" className="space-y-3">
              <h2 id="verification-history" className="text-lg font-semibold text-origen-bosque">
                Historial
              </h2>
              {data.timeline.length === 0 ? (
                <p className="rounded-2xl border border-border-subtle bg-surface-alt p-4 text-sm text-text-subtle shadow-subtle">
                  Todavía no hay movimientos.
                </p>
              ) : (
                <ul className="space-y-3">
                  {data.timeline.map((e) => (
                    <li key={e.id} className="w-full rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <p className="font-medium text-origen-bosque">{e.label}</p>
                        <time className="text-xs text-text-subtle" dateTime={e.createdAt}>
                          {dateFmt.format(new Date(e.createdAt))}
                        </time>
                      </div>
                      {e.reason && <p className="mt-1 text-sm text-text-subtle">{e.reason}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
