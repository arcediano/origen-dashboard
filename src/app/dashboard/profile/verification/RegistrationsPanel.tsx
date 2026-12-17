'use client';

import { useState } from 'react';
import { AlertCircle, CheckCircle, Clock, ExternalLink, Leaf, RefreshCw } from 'lucide-react';
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@arcediano/ux-library';
import {
  declareRegistration,
  type ActivityView,
  type FoodRegistryType,
  type RegistrationRequirementView,
  type SellerVerificationView,
} from '@/lib/api/onboarding';
import { GatewayError } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { DocList, DocRow } from './DocRow';
import { REGISTRATION_LABEL, REGISTRATION_STATUS_LABEL, registrationsFor, selectableTypes } from './activity-utils';

const FIELD =
  'w-full rounded-xl border border-border-subtle bg-surface-alt px-3 py-3 text-base text-origen-bosque placeholder:text-text-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera aria-[invalid=true]:border-feedback-danger';

const STATUS_STYLE: Record<string, { tone: string; Icon: typeof Clock }> = {
  VERIFIED: { tone: 'bg-feedback-success-subtle text-feedback-success-text', Icon: CheckCircle },
  PENDING: { tone: 'bg-feedback-warning-subtle text-feedback-warning-text', Icon: Clock },
  REJECTED: { tone: 'bg-feedback-danger-subtle text-feedback-danger-text', Icon: AlertCircle },
  MISSING: { tone: 'bg-surface text-text-subtle border border-border-subtle', Icon: Clock },
};

export const MIN_REGISTRATION_NUMBER = 4;

function RequirementCard({
  req,
  activity,
  onSaved,
}: {
  req: RegistrationRequirementView;
  activity: ActivityView;
  onSaved: (next: SellerVerificationView) => void;
}) {
  const mine = registrationsFor(req, activity.registrations);
  const types = selectableTypes(req, mine);
  const current = mine.find((r) => r.status !== 'REJECTED') ?? mine[0] ?? null;
  const [editing, setEditing] = useState(!current || current.status === 'REJECTED');
  const [type, setType] = useState<FoodRegistryType>(current?.type ?? types[0] ?? req.acceptedTypes[0]);
  const [number, setNumber] = useState(current?.number ?? '');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const state = String(req.status);
  const style = STATUS_STYLE[state] ?? STATUS_STYLE.MISSING;
  const valid = number.trim().length >= MIN_REGISTRATION_NUMBER;
  const id = `reg-${req.code}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await declareRegistration({ type, number: number.trim() }));
      setEditing(false);
    } catch (err) {
      setError(err instanceof GatewayError ? err.message : 'No se pudo guardar el registro. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  const statusBadge = (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${style.tone}`}>
      <style.Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {REGISTRATION_STATUS_LABEL[state] ?? state}
    </span>
  );

  const summary = current ? `${REGISTRATION_LABEL[current.type] ?? current.type}${current.number ? `: ${current.number}` : ''}` : req.description;

  return (
    <DocRow
      testId={`registration-requirement-${req.code}`}
      icon={Leaf}
      title={req.title}
      subtitle={summary}
      status={statusBadge}
      actions={
        current && !editing ? (
          <Button type="button" variant="outline" size="sm" className={cn(TINTED_BUTTON, 'min-h-11 sm:min-h-0')} leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />} onClick={() => setEditing(true)}>
            Actualizar
          </Button>
        ) : undefined
      }
      notes={
        <>
          {current && !editing && state === 'PENDING' && (
            <p className="text-xs text-text-subtle">El equipo de Origen lo está comprobando en el registro oficial (24-48 h laborables).</p>
          )}
          {current?.status === 'REJECTED' && (
            <p role="alert" className="text-xs text-feedback-danger-text">
              <span className="font-semibold">No hemos podido validarlo{current.reason ? ': ' : '.'}</span>
              {current.reason} Corrige los datos y vuelve a enviarlos.
            </p>
          )}
        </>
      }
      expanded={editing}
    >
      <p className="text-sm text-text-subtle">{req.description}</p>
      {req.whereToGet.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Dónde conseguirlo">
          {req.whereToGet.map((l) => (
            <li key={l.url}>
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-hoja-tinta underline underline-offset-2">
                {l.label}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-text-subtle">Base legal: {req.legalBasis}</p>

      <form onSubmit={submit} noValidate className="mt-3 space-y-3">
        {current?.status === 'VERIFIED' && (
          <p role="note" className="rounded-xl bg-feedback-warning-subtle p-3 text-sm text-feedback-warning-text">
            <span className="font-semibold">Ojo:</span> si lo cambias, dejarás de poder vender hasta que lo volvamos a verificar.
          </p>
        )}
        {types.length > 1 && (
          <div>
            <label htmlFor={`${id}-type`} className="mb-1 block text-sm font-semibold text-origen-bosque">
              Tipo de registro
            </label>
            <Select value={type} disabled={saving} onValueChange={(v) => setType(v as FoodRegistryType)}>
              <SelectTrigger id={`${id}-type`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {types.map((t) => (
                  <SelectItem key={t} value={t}>
                    {REGISTRATION_LABEL[t] ?? t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div>
          <label htmlFor={`${id}-number`} className="mb-1 block text-sm font-semibold text-origen-bosque">
            Número de registro <span aria-hidden="true" className="text-feedback-danger-text">*</span>
            <span className="sr-only">(obligatorio)</span>
          </label>
          <input
            id={`${id}-number`}
            type="text"
            maxLength={30}
            autoComplete="off"
            className={FIELD}
            value={number}
            disabled={saving}
            aria-required="true"
            aria-invalid={touched && !valid}
            aria-describedby={`${id}-hint`}
            onChange={(e) => setNumber(e.target.value)}
            onBlur={() => setTouched(true)}
          />
          <p id={`${id}-hint`} className="mt-1 text-xs text-text-subtle">
            Lo encontrarás en tu resolución o justificante de inscripción. Mínimo {MIN_REGISTRATION_NUMBER} caracteres.
          </p>
          {touched && !valid && (
            <p role="alert" className="mt-1 text-sm font-medium text-feedback-danger-text">
              Escribe el número de registro.
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-feedback-danger-subtle p-3 text-sm text-feedback-danger-text">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="submit" disabled={saving} className="min-h-11 w-full sm:w-auto">
            {saving ? 'Guardando...' : current ? 'Guardar cambios' : 'Enviar registro'}
          </Button>
          {current && (
            <Button type="button" variant="secondary" disabled={saving} className={cn(TINTED_BUTTON, 'min-h-11 w-full sm:w-auto')} onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          )}
        </div>
      </form>
    </DocRow>
  );
}

/** Un bloque por cada registro que tu actividad exige (REGEPA, REGA, RGSEAA, minorista autonómico…). */
export function RegistrationsPanel({ activity, onSaved }: { activity: ActivityView; onSaved: (next: SellerVerificationView) => void }) {
  const requirements = activity.requirements.filter((r): r is RegistrationRequirementView => r.kind === 'REGISTRATION');
  return (
    <section id="food-registry" aria-labelledby="registrations-title" className="scroll-mt-24">
      <h3 id="registrations-title" className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold text-origen-bosque">
        <Leaf className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
        Registros de tu actividad
        <span className="text-xs font-normal text-text-subtle">· los comprueba el equipo de Origen en el registro oficial</span>
      </h3>
      <DocList label="Registros de tu actividad">
        {requirements.map((req) => (
          <RequirementCard key={req.code} req={req} activity={activity} onSaved={onSaved} />
        ))}
      </DocList>
    </section>
  );
}
