'use client';

/**
 * Formulario de contacto de la landing territorial: recoge solo datos básicos de contacto y lo que produce el
 * productor para que le contactemos. NO crea cuenta ni lleva al alta: lo único que hace es enviar el contacto.
 * Incluye un campo señuelo («website») que las personas no ven, para descartar bots, y el consentimiento RGPD.
 */

import { useState } from 'react';
import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { gatewayClient, GatewayError } from '@/lib/api/client';
import type { TerritoryLandingConfig } from './config';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@arcediano/ux-library';

const PHONE_RE = /^\+?[0-9][0-9 .-]{7,18}[0-9]$/;

interface Values {
  name: string;
  phone: string;
  email: string;
  municipality: string;
  /** Nombre del pueblo cuando se elige «Otro pueblo». */
  otherMunicipality: string;
  produces: string;
  consent: boolean;
  website: string;
}

const EMPTY: Values = { name: '', phone: '', email: '', municipality: '', otherMunicipality: '', produces: '', consent: false, website: '' };

type Errors = Partial<Record<keyof Values, string>>;

/** Errores por campo; vacío si todo es válido. */
export function validateLead(v: Values, otherError = 'Escribe el nombre de tu pueblo', OTHER = 'Otro pueblo'): Errors {
  const e: Errors = {};
  if (v.name.trim().length < 2) e.name = 'Dinos tu nombre';
  if (!PHONE_RE.test(v.phone.trim())) e.phone = 'Indica un teléfono válido para poder llamarte';
  if (v.email.trim() && !/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = 'Revisa el correo (es opcional)';
  if (v.municipality === OTHER && v.otherMunicipality.trim().length < 2) e.otherMunicipality = otherError;
  if (v.produces.trim().length < 3) e.produces = 'Cuéntame qué produces';
  if (!v.consent) e.consent = 'Necesito tu permiso para contactarte';
  return e;
}

const FIELD =
  'mt-1.5 block min-h-12 w-full rounded-xl border border-border bg-surface-alt px-4 py-3 text-base text-origen-bosque placeholder:text-text-subtle/70 focus:outline-none focus-visible:ring-4 focus-visible:ring-origen-pradera/60';

function Field({ id, label, optional, error, children }: { id: string; label: string; optional?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div className="text-left">
      <label htmlFor={id} className="text-sm font-semibold text-origen-bosque">
        {label}
        {optional && <span className="font-normal text-text-subtle"> (opcional)</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-feedback-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TerritoryLeadForm({ config: c }: { config: TerritoryLandingConfig }) {
  const OTHER = c.formOtherLabel;
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState('');

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((prev) => ({ ...prev, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = validateLead(values, c.formOtherError, OTHER);
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length > 0) return;
    setSending(true);
    try {
      await gatewayClient.post('/producers/leads', {
        name: values.name.trim(),
        phone: values.phone.trim(),
        email: values.email.trim() || undefined,
        municipality: (values.municipality === OTHER ? values.otherMunicipality.trim() : values.municipality) || undefined,
        produces: values.produces.trim(),
        source: c.leadSource,
        consent: values.consent,
        website: values.website,
      });
      setSent(true);
    } catch (error) {
      setServerError(
        error instanceof GatewayError && error.status === 429
          ? 'Has enviado varios mensajes seguidos. Espera un minuto e inténtalo de nuevo, o escríbeme por WhatsApp.'
          : 'No hemos podido enviar tus datos. Inténtalo de nuevo o escríbeme por WhatsApp.',
      );
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div role="status" data-testid="lead-sent" className="rounded-3xl bg-surface-alt p-8 text-center text-origen-bosque shadow-2xl">
        <CheckCircle2 className="mx-auto h-10 w-10 text-origen-hoja" aria-hidden="true" />
        <h3 className="mt-3 text-2xl font-extrabold">¡Gracias! Ya tengo tus datos</h3>
        <p className="mt-2 text-text-subtle">Te contacto yo, personalmente, en 1-2 días laborables para contarte cómo podemos mostrar tus productos.</p>
      </div>
    );
  }

  const invalid = (k: keyof Values) => (errors[k] ? true : undefined);

  return (
    <form
      onSubmit={submit}
      noValidate
      data-testid="lead-form"
      aria-label="Déjame tus datos y te contacto"
      className="space-y-4 rounded-3xl bg-surface-alt p-5 text-left shadow-2xl sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="lead-name" label="Tu nombre" error={errors.name}>
          <input id="lead-name" name="name" autoComplete="name" className={FIELD} value={values.name} onChange={(e) => set('name', e.target.value)} aria-invalid={invalid('name')} aria-describedby={errors.name ? 'lead-name-error' : undefined} maxLength={100} />
        </Field>
        <Field id="lead-phone" label="Teléfono" error={errors.phone}>
          <input id="lead-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" className={FIELD} value={values.phone} onChange={(e) => set('phone', e.target.value)} aria-invalid={invalid('phone')} aria-describedby={errors.phone ? 'lead-phone-error' : undefined} maxLength={20} />
        </Field>
        <Field id="lead-email" label="Correo electrónico" optional error={errors.email}>
          <input id="lead-email" name="email" type="email" autoComplete="email" className={FIELD} value={values.email} onChange={(e) => set('email', e.target.value)} aria-invalid={invalid('email')} aria-describedby={errors.email ? 'lead-email-error' : undefined} maxLength={160} />
        </Field>
        <Field id="lead-municipality" label={c.formAreaLabel} optional>
          <Select value={values.municipality} onValueChange={(v) => set('municipality', v)} placeholder={c.formAreaPlaceholder}>
            <SelectTrigger id="lead-municipality">
              <SelectValue placeholder={c.formAreaPlaceholder} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">{c.formAreaPlaceholder}</SelectItem>
              {[...c.formAreas, OTHER].map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {values.municipality === OTHER && (
          <Field id="lead-other-municipality" label={c.formOtherQuestion} error={errors.otherMunicipality}>
            <input
              id="lead-other-municipality"
              name="otherMunicipality"
              autoComplete="address-level2"
              className={FIELD}
              value={values.otherMunicipality}
              onChange={(e) => set('otherMunicipality', e.target.value)}
              aria-invalid={invalid('otherMunicipality')}
              aria-describedby={errors.otherMunicipality ? 'lead-other-municipality-error' : undefined}
              maxLength={80}
            />
          </Field>
        )}
      </div>

      <Field id="lead-produces" label="¿Qué produces?" error={errors.produces}>
        <textarea id="lead-produces" name="produces" rows={3} className={FIELD} placeholder={c.producesPlaceholder} value={values.produces} onChange={(e) => set('produces', e.target.value)} aria-invalid={invalid('produces')} aria-describedby={errors.produces ? 'lead-produces-error' : undefined} maxLength={500} />
      </Field>

      {/* Señuelo anti-bots: fuera de pantalla y fuera del orden de tabulación. */}
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="lead-website">No rellenes este campo</label>
        <input id="lead-website" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => set('website', e.target.value)} />
      </div>

      <div className="text-left">
        <label className="flex cursor-pointer items-start gap-3 text-sm text-text-subtle">
          <input
            type="checkbox"
            name="consent"
            checked={values.consent}
            onChange={(e) => set('consent', e.target.checked)}
            aria-invalid={invalid('consent')}
            aria-describedby={errors.consent ? 'lead-consent-error' : undefined}
            className="mt-0.5 h-5 w-5 shrink-0 accent-origen-hoja"
          />
          <span>
            Acepto que me contactéis por teléfono o correo para hablar de vender mis productos en Origen. Solo usaré estos datos para eso (
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-origen-bosque underline underline-offset-2">
              política de privacidad
            </a>
            ).
          </span>
        </label>
        {errors.consent && (
          <p id="lead-consent-error" role="alert" className="mt-1 text-sm text-feedback-danger">
            {errors.consent}
          </p>
        )}
      </div>

      {serverError && (
        <p role="alert" data-testid="lead-error" className="rounded-xl bg-feedback-danger/10 px-4 py-3 text-sm text-feedback-danger">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={sending}
        data-testid="lead-submit"
        className="inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-origen-bosque px-8 text-base font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-origen-pino focus:outline-none focus-visible:ring-4 focus-visible:ring-origen-sol disabled:cursor-not-allowed disabled:opacity-70"
      >
        {sending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
        {sending ? 'Enviando…' : 'Quiero que me contactéis'}
      </button>
    </form>
  );
}
