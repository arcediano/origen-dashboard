'use client';

import { useState } from 'react';
import { AlertCircle, CheckCircle, Clock, ExternalLink, Leaf } from 'lucide-react';
import { Button } from '@arcediano/ux-library';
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

  return (
    <li data-testid={`registration-requirement-${req.code}`} className="rounded-2xl border border-border-subtle bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 flex-1 text-base font-semibold text-origen-bosque">{req.title}</h3>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${style.tone}`}>
          <style.Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {REGISTRATION_STATUS_LABEL[state] ?? state}
        </span>
      </div>
      <p className="mt-1 text-sm text-text-subtle">{req.description}</p>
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

      {current && !editing && (
        <div className="mt-3 space-y-2">
          <p className="rounded-xl bg-surface-alt p-3 text-sm text-origen-bosque">
            <span className="font-semibold">{REGISTRATION_LABEL[current.type] ?? current.type}</span>
            {current.number ? `: ${current.number}` : ''}
          </p>
          {state === 'PENDING' && (
            <p className="text-sm text-text-subtle">El equipo de Origen lo está comprobando en el registro oficial (24-48 h laborables).</p>
          )}
          {state === 'VERIFIED' && <p className="text-sm text-text-subtle">Verificado.</p>}
          <Button type="button" variant="secondary" size="sm" className={cn(TINTED_BUTTON, 'min-h-11')} onClick={() => setEditing(true)}>
            {state === 'VERIFIED' ? 'Cambiar registro' : 'Corregir datos'}
          </Button>
        </div>
      )}

      {current?.status === 'REJECTED' && (
        <p role="alert" className="mt-3 rounded-xl bg-feedback-danger-subtle p-3 text-sm text-feedback-danger-text">
          <span className="font-semibold">No hemos podido validarlo{current.reason ? ': ' : '.'}</span>
          {current.reason} Corrige los datos y vuelve a enviarlos.
        </p>
      )}

      {editing && (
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
              <select id={`${id}-type`} className={FIELD} value={type} disabled={saving} onChange={(e) => setType(e.target.value as FoodRegistryType)}>
                {types.map((t) => (
                  <option key={t} value={t}>
                    {REGISTRATION_LABEL[t] ?? t}
                  </option>
                ))}
              </select>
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
      )}
    </li>
  );
}

/** Un bloque por cada registro que tu actividad exige (REGEPA, REGA, RGSEAA, minorista autonómico…). */
export function RegistrationsPanel({ activity, onSaved }: { activity: ActivityView; onSaved: (next: SellerVerificationView) => void }) {
  const requirements = activity.requirements.filter((r): r is RegistrationRequirementView => r.kind === 'REGISTRATION');
  return (
    <section id="food-registry" aria-labelledby="registrations-title" className="scroll-mt-24 rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Leaf className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
        <h2 id="registrations-title" className="text-lg font-semibold text-origen-bosque">
          Registros de tu actividad
        </h2>
        <span className="rounded-full bg-feedback-danger-subtle px-2.5 py-0.5 text-xs font-semibold text-feedback-danger-text">
          Obligatorio para vender
        </span>
      </div>
      <p className="mt-2 text-sm text-text-subtle">
        Estos son los registros que te corresponden según tu actividad. El equipo de Origen los comprueba en el registro oficial.{' '}
        <strong className="font-semibold text-origen-bosque">Hasta que estén verificados, tu tienda y tus productos no se mostrarán en la web.</strong>
      </p>
      <ul className="mt-4 space-y-3">
        {requirements.map((req) => (
          <RequirementCard key={req.code} req={req} activity={activity} onSaved={onSaved} />
        ))}
      </ul>
    </section>
  );
}
