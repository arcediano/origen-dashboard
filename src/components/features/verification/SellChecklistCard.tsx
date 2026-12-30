"use client";

/**
 * «Qué te falta para vender»: los pasos OBLIGATORIOS (y solo esos) hasta que la tienda es visible, con acceso directo a cada uno.
 * Se usa en la pantalla final del alta y en la home del panel; la documentación se pide aquí, no en el onboarding.
 */

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
} from "lucide-react";
import { Card, CardIconHeader } from "@arcediano/ux-library";
import { ListChecks } from "lucide-react";
import { useReadiness } from "@/contexts/ReadinessContext";
import {
  getMyVerification,
  type SellerVerificationView,
} from "@/lib/api/onboarding";
import { buildPublishChecklist } from "@/lib/onboarding/publish-checklist";
import {
  buildVerificationSteps,
  type StepState,
  type VerificationStep,
} from "@/app/dashboard/profile/verification/verification-utils";
import { cn } from "@/lib/utils";
import { TINTED_BUTTON } from "@/lib/ui/tinted-button";

const VERIFICATION_PAGE = "/dashboard/profile/verification";

const STATE_ICON: Record<
  StepState,
  { Icon: typeof Circle; tone: string; label: string }
> = {
  done: {
    Icon: CheckCircle2,
    tone: "text-feedback-success-text",
    label: "Hecho",
  },
  waiting: {
    Icon: Clock,
    tone: "text-feedback-warning-text",
    label: "En revisión",
  },
  error: {
    Icon: AlertCircle,
    tone: "text-feedback-danger-text",
    label: "Requiere acción",
  },
  todo: { Icon: Circle, tone: "text-text-subtle", label: "Pendiente" },
};

/** Otros bloqueos de visibilidad que no son de documentación (logo, eslogan, envío…): se añaden como pasos pendientes. */
function extraSteps(blockers: string[]): VerificationStep[] {
  return buildPublishChecklist(blockers)
    .filter(
      (i) =>
        !i.code.startsWith("VERIFICATION_NOT_COMPLETE") &&
        i.code !== "STRIPE_NOT_CONNECTED" &&
        !i.code.startsWith("DOCUMENT_"),
    )
    .map((i) => ({
      key: "fiscal" as const,
      title: i.text,
      description: i.text,
      state: "todo" as const,
      action: { label: i.cta, href: i.href },
    }));
}

const hrefOf = (href: string) =>
  href.startsWith("#") ? `${VERIFICATION_PAGE}${href}` : href;

interface SellChecklistCardProps {
  /** En la home solo se muestra mientras la tienda no sea visible; en la pantalla final se muestra siempre. */
  hideWhenVisible?: boolean;
  className?: string;
}

export function SellChecklistCard({
  hideWhenVisible = false,
  className,
}: SellChecklistCardProps) {
  const { readiness } = useReadiness();
  const [verification, setVerification] = React.useState<
    SellerVerificationView | null | undefined
  >(undefined);

  React.useEffect(() => {
    let active = true;
    getMyVerification()
      .then((v) => active && setVerification(v))
      .catch(() => active && setVerification(null));
    return () => {
      active = false;
    };
  }, []);

  if (verification === undefined) {
    return (
      <div
        className={cn(
          "h-40 animate-pulse rounded-2xl bg-origen-pastel/60",
          className,
        )}
        role="status"
        aria-label="Comprobando qué te falta para vender"
      />
    );
  }
  if (verification === null) return null;
  if (hideWhenVisible && readiness?.canSubmitProducts) return null;

  const steps = [
    ...buildVerificationSteps(
      verification,
      verification.activity,
      readiness?.payment?.status,
    ),
    ...extraSteps(readiness?.blockers ?? []),
  ];
  const sent = (s: VerificationStep) =>
    s.state === "done" || s.state === "waiting";
  const required = steps.filter((s) => !s.optional);
  const doneCount = required.filter(sent).length;
  const pct = Math.round((doneCount / required.length) * 100);
  const everythingSent = required.every(sent);
  const reviewing =
    required.filter((s) => s.key !== "payments").every(sent) &&
    !readiness?.canSubmitProducts;

  return (
    <div data-testid="sell-checklist" className={className}>
      <Card variant="section" padding="md" className="rounded-2xl">
        <CardIconHeader
          icon={<ListChecks className="h-5 w-5" />}
          title="Qué te falta para vender"
          description={
            everythingSent
              ? "Todo enviado: en cuanto el equipo de Origen lo revise, tu tienda será visible."
              : `${doneCount} de ${required.length} pasos. Solo lo imprescindible: no hace falta subir tu DNI ni tu NIF.`
          }
        />
        <div
          role="progressbar"
          aria-label="Pasos para vender completados"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="mb-3 h-2 overflow-hidden rounded-full bg-origen-pastel"
        >
          <div
            className="h-full rounded-full bg-origen-pradera transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <ul className="divide-y divide-border-subtle">
          {steps.map((step, i) => {
            const { Icon, tone, label } = STATE_ICON[step.state];
            return (
              <li
                key={`${step.key}-${i}`}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <Icon
                    className={cn("mt-0.5 h-5 w-5 shrink-0", tone)}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-origen-bosque">
                      {step.title}
                    </p>
                    <p className="text-xs text-text-subtle">
                      {step.state === "done" || step.state === "waiting"
                        ? label
                        : step.description}
                    </p>
                  </div>
                </div>
                {step.action && (
                  <Link
                    href={hrefOf(step.action.href)}
                    aria-label={`${step.title}: ${step.action.label}`}
                    className={cn(
                      TINTED_BUTTON,
                      "inline-flex min-h-11 shrink-0 items-center justify-center gap-1 self-start px-4 text-sm font-semibold sm:min-h-9 sm:self-auto",
                    )}
                  >
                    {step.action.label}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        {reviewing && (
          <p className="mt-3 rounded-xl bg-origen-pastel/60 p-3 text-sm text-origen-bosque">
            El equipo de Origen está revisando lo que has enviado (24-48 h
            laborables). Te avisaremos cuando esté listo.
          </p>
        )}
      </Card>
    </div>
  );
}

export default SellChecklistCard;
