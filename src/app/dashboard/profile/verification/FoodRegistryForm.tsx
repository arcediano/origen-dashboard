'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle, Clock, Leaf, Pencil } from 'lucide-react';
import { Button } from '@arcediano/ux-library';
import {
  declareFoodRegistry,
  type FoodRegistryStatus,
  type FoodRegistryType,
  type SellerVerificationView,
} from '@/lib/api/onboarding';
import { GatewayError } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';

const OPTIONS: { value: FoodRegistryType; label: string; help: string }[] = [
  { value: 'RGSEAA', label: 'RGSEAA', help: 'Registro General Sanitario de Empresas Alimentarias y Alimentos. Es el más habitual en elaboradores y envasadores.' },
  { value: 'REGA', label: 'REGA', help: 'Registro de Explotaciones Ganaderas. Para productores con ganado (huevos, leche, miel, carne…).' },
  { value: 'REGISTRO_AUTONOMICO', label: 'Registro autonómico', help: 'Registro sanitario de tu comunidad autónoma.' },
  { value: 'EXEMPT', label: 'Estoy exento', help: 'Si tu actividad no requiere registro, cuéntanos por qué.' },
];

export const MIN_NUMBER_LENGTH = 4;
export const MIN_NOTE_LENGTH = 10;

const STATUS_VIEW: Record<Exclude<FoodRegistryStatus, 'NOT_PROVIDED'>, { label: string; tone: string; Icon: typeof Clock }> = {
  PENDING: { label: 'En revisión', tone: 'bg-feedback-warning-subtle text-feedback-warning-text', Icon: Clock },
  VERIFIED: { label: 'Verificado', tone: 'bg-feedback-success-subtle text-feedback-success-text', Icon: CheckCircle },
  REJECTED: { label: 'Rechazado', tone: 'bg-feedback-danger-subtle text-feedback-danger-text', Icon: AlertCircle },
};

const FIELD =
  'w-full rounded-xl border border-border-subtle bg-surface-alt px-3 py-3 text-base text-origen-bosque placeholder:text-text-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera aria-[invalid=true]:border-feedback-danger';

const dateFmt = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });

type Foodstate = SellerVerificationView['foodRegistry'];
type Timeline = SellerVerificationView['timeline'];

interface Props {
  current: Foodstate;
  /** Historial de verificación: de aquí sale la fecha del último envío. */
  timeline?: Timeline;
  onSaved: (next: SellerVerificationView) => void;
}

/** Fecha del último envío del registro (el evento más reciente «Declarado …»). */
export function lastSubmissionDate(timeline: Timeline | undefined): string | null {
  const event = (timeline ?? [])
    .filter((e) => e.label === 'Registro sanitario' && (e.reason ?? '').startsWith('Declarado'))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0];
  return event?.createdAt ?? null;
}

export function describeSubmission(current: Foodstate): { typeLabel: string; detailLabel: string; detail: string } {
  const option = OPTIONS.find((o) => o.value === current.type);
  const exempt = current.type === 'EXEMPT';
  return {
    typeLabel: option?.label ?? '—',
    detailLabel: exempt ? 'Motivo de la exención' : 'Número de registro',
    detail: (exempt ? current.note : current.number) ?? '—',
  };
}

export function FoodRegistryForm({ current, timeline, onSaved }: Props) {
  const declared = current.status !== 'NOT_PROVIDED';
  const [editing, setEditing] = useState(!declared);
  const [type, setType] = useState<FoodRegistryType>(current.type ?? 'RGSEAA');
  const [number, setNumber] = useState(current.number ?? '');
  const [note, setNote] = useState(current.note ?? '');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  const exempt = type === 'EXEMPT';
  const value = exempt ? note.trim() : number.trim();
  const minLength = exempt ? MIN_NOTE_LENGTH : MIN_NUMBER_LENGTH;
  const valid = value.length >= minLength;
  const showFieldError = touched && !valid;

  // Tras guardar, el foco pasa al resumen de lo enviado para que lo lea el lector de pantalla.
  useEffect(() => {
    if (justSaved) summaryRef.current?.focus();
  }, [justSaved]);

  function startEditing() {
    setType(current.type ?? 'RGSEAA');
    setNumber(current.number ?? '');
    setNote(current.note ?? '');
    setTouched(false);
    setError(null);
    setJustSaved(false);
    setEditing(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) {
      fieldRef.current?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      onSaved(await declareFoodRegistry(exempt ? { type, note: note.trim() } : { type, number: number.trim() }));
      setEditing(false);
      setJustSaved(true);
    } catch (err) {
      setError(err instanceof GatewayError ? err.message : 'No se pudo guardar el registro sanitario. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  const view = declared ? STATUS_VIEW[current.status as keyof typeof STATUS_VIEW] : null;
  const summary = describeSubmission(current);
  const sentAt = lastSubmissionDate(timeline);
  const changingVerified = editing && current.status === 'VERIFIED';

  return (
    <section
      id="food-registry"
      aria-labelledby="food-registry-title"
      className="scroll-mt-24 rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Leaf className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
        <h2 id="food-registry-title" className="text-lg font-semibold text-origen-bosque">
          Registro sanitario alimentario
        </h2>
        <span className="rounded-full bg-feedback-danger-subtle px-2.5 py-0.5 text-xs font-semibold text-feedback-danger-text">
          Obligatorio para vender
        </span>
      </div>
      <p className="mt-2 text-sm text-text-subtle">
        Los productores de alimentos deben estar inscritos en el registro sanitario que les corresponda. El equipo de Origen
        lo contrasta con el registro oficial.{' '}
        <strong className="font-semibold text-origen-bosque">
          Hasta que esté verificado, tu tienda y tus productos no se mostrarán en la web.
        </strong>
      </p>

      <p role="status" aria-live="polite" className="sr-only">
        {justSaved ? 'Registro sanitario enviado. Queda en revisión.' : ''}
      </p>

      {declared && !editing && view && (
        <div
          ref={summaryRef}
          tabIndex={-1}
          data-testid="food-registry-summary"
          className="mt-4 rounded-2xl border border-border-subtle bg-surface p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-origen-bosque">Lo que has enviado</h3>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${view.tone}`}>
              <view.Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {view.label}
            </span>
          </div>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-text-subtle">Tipo de registro</dt>
              <dd className="mt-0.5 text-origen-bosque">{summary.typeLabel}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-semibold uppercase tracking-wide text-text-subtle">{summary.detailLabel}</dt>
              <dd className="mt-0.5 break-words text-origen-bosque">{summary.detail}</dd>
            </div>
            {sentAt && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-text-subtle">Enviado el</dt>
                <dd className="mt-0.5 text-origen-bosque">{dateFmt.format(new Date(sentAt))}</dd>
              </div>
            )}
          </dl>

          {current.status === 'REJECTED' && (
            <p role="alert" className="mt-3 rounded-xl bg-feedback-danger-subtle p-3 text-sm text-feedback-danger-text">
              <span className="font-semibold">No hemos podido validarlo{current.reason ? ': ' : '.'}</span>
              {current.reason}
              {' '}Corrige los datos y vuelve a enviarlos.
            </p>
          )}
          {current.status === 'PENDING' && (
            <p className="mt-3 text-sm text-text-subtle">
              El equipo de Origen lo está contrastando (24-48 h laborables). Te avisaremos. Si te has equivocado, puedes corregirlo
              ahora.
            </p>
          )}
          {current.status === 'VERIFIED' && (
            <p className="mt-3 text-sm text-text-subtle">Registro verificado. Puedes vender con él.</p>
          )}

          <Button type="button" variant="secondary" size="sm" className={cn(TINTED_BUTTON, 'mt-3 min-h-11')} onClick={startEditing}>
            <Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {current.status === 'VERIFIED' ? 'Cambiar registro' : current.status === 'REJECTED' ? 'Corregir y reenviar' : 'Corregir datos'}
          </Button>
        </div>
      )}

      {editing && (
        <form onSubmit={submit} noValidate className="mt-4 space-y-5" aria-describedby={error ? 'food-error' : undefined}>
          {changingVerified && (
            <p role="note" className="rounded-xl bg-feedback-warning-subtle p-3 text-sm text-feedback-warning-text">
              <span className="font-semibold">Ojo:</span> si cambias tu registro, dejarás de poder vender hasta que el equipo de
              Origen lo vuelva a verificar.
            </p>
          )}

          <fieldset disabled={saving} className="space-y-4">
            <legend className="mb-2 text-sm font-semibold text-origen-bosque">
              Tipo de registro <span aria-hidden="true" className="text-feedback-danger-text">*</span>
              <span className="sr-only">(obligatorio)</span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {OPTIONS.map((o) => {
                const checked = type === o.value;
                return (
                  <label
                    key={o.value}
                    className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-origen-pradera ${
                      checked ? 'border-origen-pradera bg-origen-pastel/40' : 'border-border-subtle bg-surface-alt hover:bg-surface'
                    }`}
                  >
                    <input
                      type="radio"
                      name="food-type"
                      value={o.value}
                      checked={checked}
                      onChange={() => setType(o.value)}
                      className="mt-1 h-4 w-4 shrink-0 accent-origen-bosque"
                    />
                    <span className="min-w-0">
                      <span className="block font-semibold text-origen-bosque">{o.label}</span>
                      <span className="block text-xs text-text-subtle">{o.help}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="food-field" className="mb-1 block text-sm font-semibold text-origen-bosque">
              {exempt ? 'Motivo de la exención' : 'Número de registro'}{' '}
              <span aria-hidden="true" className="text-feedback-danger-text">*</span>
              <span className="sr-only">(obligatorio)</span>
            </label>
            {exempt ? (
              <textarea
                id="food-field"
                ref={fieldRef}
                rows={3}
                maxLength={500}
                className={FIELD}
                value={note}
                disabled={saving}
                aria-required="true"
                aria-invalid={showFieldError}
                aria-describedby={`food-hint${showFieldError ? ' food-field-error' : ''}`}
                onChange={(e) => setNote(e.target.value)}
                onBlur={() => setTouched(true)}
              />
            ) : (
              <input
                id="food-field"
                ref={fieldRef}
                type="text"
                maxLength={30}
                autoComplete="off"
                className={FIELD}
                value={number}
                disabled={saving}
                aria-required="true"
                aria-invalid={showFieldError}
                aria-describedby={`food-hint${showFieldError ? ' food-field-error' : ''}`}
                onChange={(e) => setNumber(e.target.value)}
                onBlur={() => setTouched(true)}
              />
            )}
            <p id="food-hint" className="mt-1 text-xs text-text-subtle">
              {exempt
                ? `Explica en una frase por qué no te corresponde (mínimo ${MIN_NOTE_LENGTH} caracteres). Ejemplo: «Vendo fruta fresca sin transformar».`
                : `Aparece en tu resolución de inscripción. Mínimo ${MIN_NUMBER_LENGTH} caracteres. Ejemplo: «12.012345/B».`}
            </p>
            {showFieldError && (
              <p id="food-field-error" role="alert" className="mt-1 text-sm font-medium text-feedback-danger-text">
                {exempt ? `Escribe al menos ${MIN_NOTE_LENGTH} caracteres para explicar la exención.` : `Escribe al menos ${MIN_NUMBER_LENGTH} caracteres del número de registro.`}
              </p>
            )}
          </div>

          {error && (
            <p id="food-error" role="alert" className="rounded-xl bg-feedback-danger-subtle p-3 text-sm text-feedback-danger-text">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" disabled={saving} className="min-h-11 w-full sm:w-auto">
              {saving ? 'Guardando...' : changingVerified ? 'Guardar y volver a verificar' : declared ? 'Guardar cambios' : 'Enviar registro'}
            </Button>
            {declared && (
              <Button type="button" variant="secondary" disabled={saving} className={cn(TINTED_BUTTON, 'min-h-11 w-full sm:w-auto')} onClick={() => setEditing(false)}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
