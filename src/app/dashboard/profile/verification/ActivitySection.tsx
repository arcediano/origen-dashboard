'use client';

import { useState } from 'react';
import { Compass, Pencil, Info } from 'lucide-react';
import { Badge, Button } from '@arcediano/ux-library';
import { saveActivity, type ActivityKind, type ActivityPremises, type LivestockProducts, type BeekeepingPackaging, type ActivityView, type SellerVerificationStatus, type SellerVerificationView } from '@/lib/api/onboarding';
import { GatewayError } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { TINTED_BUTTON } from '@/lib/ui/tinted-button';
import { DocList, DocRow } from './DocRow';
import { ACTIVITY_OPTIONS, ANIMAL_ORIGIN_OPTIONS, BEEKEEPING_OPTIONS, LIVESTOCK_OPTIONS, PREMISES_OPTIONS, describeActivity, validateActivity } from './activity-utils';

interface Props {
  activity: ActivityView;
  status: SellerVerificationStatus;
  onSaved: (next: SellerVerificationView) => void;
}

const OPTION_BASE =
  'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-origen-pradera';

/**
 * «Tu actividad»: qué haces y dónde elaboras. De ello se deducen los registros y documentos que necesitas, para no pedirte
 * lo que no te corresponde. Cambiarla puede pedirte registros nuevos (y retirar la verificación hasta comprobarlos).
 */
export function ActivitySection({ activity, status, onSaved }: Props) {
  const profile = activity.profile;
  const [editing, setEditing] = useState(!profile);
  const [activities, setActivities] = useState<ActivityKind[]>(profile?.activities ?? []);
  const [premises, setPremises] = useState<ActivityPremises | null>(profile?.premises ?? null);
  const [livestock, setLivestock] = useState<LivestockProducts | null>(profile?.livestockProducts ?? null);
  const [packaging, setPackaging] = useState<BeekeepingPackaging | null>(profile?.beekeepingPackaging ?? null);
  const [animalOrigin, setAnimalOrigin] = useState<boolean | null>(profile?.usesAnimalOrigin ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const elaborates = activities.includes('ELABORACION');
  const breeds = activities.includes('GANADERIA');
  const bees = activities.includes('APICULTURA') && !elaborates;
  const validation = validateActivity({ activities, premises: elaborates ? premises : null, livestockProducts: breeds ? livestock : null, beekeepingPackaging: bees ? packaging : null, usesAnimalOrigin: elaborates ? animalOrigin : null });
  const wasVerified = status === 'VERIFIED';

  function toggle(a: ActivityKind) {
    setActivities((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (validation) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await saveActivity({ activities, premises: elaborates ? premises : null, livestockProducts: breeds ? livestock : null, beekeepingPackaging: bees ? packaging : null, usesAnimalOrigin: elaborates ? animalOrigin : null }));
      setEditing(false);
    } catch (err) {
      setError(err instanceof GatewayError ? err.message : 'No se pudo guardar tu actividad. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  if (profile && !editing) {
    return (
      <section id="activity" aria-label="Tu actividad" data-testid="activity-section" className="scroll-mt-24">
        <DocList>
          <DocRow
            icon={Compass}
            title="Tu actividad"
            subtitle={<span data-testid="activity-summary">{describeActivity(profile)}</span>}
            actions={
              <Button type="button" variant="secondary" size="sm" className={cn(TINTED_BUTTON, 'min-h-11 sm:min-h-0')} onClick={() => setEditing(true)}>
                <Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Cambiar actividad
              </Button>
            }
            notes={
              activity.notices.length > 0 ? (
                <ul className="space-y-1.5" aria-label="Avisos sobre tu actividad">
                  {activity.notices.map((n) => (
                    <li key={n} className="flex gap-2 text-xs text-feedback-warning-text">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>
              ) : undefined
            }
          />
        </DocList>
      </section>
    );
  }

  return (
    <section
      id="activity"
      aria-labelledby="activity-title"
      data-testid="activity-section"
      className="scroll-mt-24 rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Compass className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
        <h2 id="activity-title" className="text-lg font-semibold text-origen-bosque">
          Tu actividad
        </h2>
        {!profile && (
          <Badge variant="danger" size="sm">
            Hace falta para saber qué necesitas
          </Badge>
        )}
      </div>
      <p className="mt-2 text-sm text-text-subtle">
        No todos los productores necesitan lo mismo: cultivar, criar animales, tener colmenas, elaborar alimentos o fabricar cosmética se registran de
        forma distinta. En Origen vendes lo que cultivas, crías o elaboras tú, a consumidores finales. Cuéntanos qué haces y te pediremos <strong className="font-semibold text-origen-bosque">solo lo que te corresponde</strong>.
      </p>

      {editing && (
        <form onSubmit={submit} noValidate className="mt-4 space-y-5">
          {profile && (
            <p role="note" className="rounded-xl bg-feedback-warning-subtle p-3 text-sm text-feedback-warning-text">
              <span className="font-semibold">Ojo:</span> si cambias tu actividad, comprobaremos que tus registros encajan y es posible
              que te pidamos alguno más. Hasta entonces podrías dejar de poder vender.
            </p>
          )}
          {!profile && wasVerified && (
            <p role="note" className="rounded-xl bg-feedback-warning-subtle p-3 text-sm text-feedback-warning-text">
              <span className="font-semibold">Ojo:</span> ya estás verificado. Al indicar tu actividad revisaremos que tus registros
              encajan con ella y puede que te pidamos alguno más (y también el certificado de situación censal).
            </p>
          )}

          <fieldset disabled={saving} className="space-y-2">
            <legend className="mb-2 text-sm font-semibold text-origen-bosque">
              ¿Qué haces? <span className="font-normal text-text-subtle">(puedes marcar varias)</span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {ACTIVITY_OPTIONS.map((o) => {
                const checked = activities.includes(o.value);
                return (
                  <label key={o.value} className={cn(OPTION_BASE, checked ? 'border-origen-pradera bg-origen-pastel/40' : 'border-border-subtle bg-surface-alt hover:bg-surface')}>
                    <input type="checkbox" checked={checked} onChange={() => toggle(o.value)} className="mt-1 h-4 w-4 shrink-0 accent-origen-bosque" />
                    <span className="min-w-0">
                      <span className="block font-semibold text-origen-bosque">{o.label}</span>
                      <span className="block text-xs text-text-subtle">{o.help}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {breeds && (
            <fieldset disabled={saving} className="space-y-2">
              <legend className="mb-2 text-sm font-semibold text-origen-bosque">¿Qué vendes de tu ganadería?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {LIVESTOCK_OPTIONS.map((o) => {
                  const checked = livestock === o.value;
                  return (
                    <label key={o.value} className={cn(OPTION_BASE, checked ? 'border-origen-pradera bg-origen-pastel/40' : 'border-border-subtle bg-surface-alt hover:bg-surface')}>
                      <input type="radio" name="livestock" checked={checked} onChange={() => setLivestock(o.value)} className="mt-1 h-4 w-4 shrink-0 accent-origen-bosque" />
                      <span className="min-w-0">
                        <span className="block font-semibold text-origen-bosque">{o.label}</span>
                        <span className="block text-xs text-text-subtle">{o.help}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {bees && (
            <fieldset disabled={saving} className="space-y-2">
              <legend className="mb-2 text-sm font-semibold text-origen-bosque">¿Dónde envasas la miel?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {BEEKEEPING_OPTIONS.map((o) => {
                  const checked = packaging === o.value;
                  return (
                    <label key={o.value} className={cn(OPTION_BASE, checked ? 'border-origen-pradera bg-origen-pastel/40' : 'border-border-subtle bg-surface-alt hover:bg-surface')}>
                      <input type="radio" name="packaging" checked={checked} onChange={() => setPackaging(o.value)} className="mt-1 h-4 w-4 shrink-0 accent-origen-bosque" />
                      <span className="min-w-0">
                        <span className="block font-semibold text-origen-bosque">{o.label}</span>
                        <span className="block text-xs text-text-subtle">{o.help}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {elaborates && (
            <fieldset disabled={saving} className="space-y-2">
              <legend className="mb-2 text-sm font-semibold text-origen-bosque">¿Elaboras con carne, lácteos o huevos?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {ANIMAL_ORIGIN_OPTIONS.map((o) => {
                  const checked = animalOrigin === o.value;
                  return (
                    <label key={String(o.value)} className={cn(OPTION_BASE, checked ? 'border-origen-pradera bg-origen-pastel/40' : 'border-border-subtle bg-surface-alt hover:bg-surface')}>
                      <input type="radio" name="animal-origin" checked={checked} onChange={() => setAnimalOrigin(o.value)} className="mt-1 h-4 w-4 shrink-0 accent-origen-bosque" />
                      <span className="min-w-0">
                        <span className="block font-semibold text-origen-bosque">{o.label}</span>
                        <span className="block text-xs text-text-subtle">{o.help}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {elaborates && (
            <fieldset disabled={saving} className="space-y-2">
              <legend className="mb-2 text-sm font-semibold text-origen-bosque">¿Dónde elaboras?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {PREMISES_OPTIONS.map((o) => {
                  const checked = premises === o.value;
                  return (
                    <label key={o.value} className={cn(OPTION_BASE, checked ? 'border-origen-pradera bg-origen-pastel/40' : 'border-border-subtle bg-surface-alt hover:bg-surface')}>
                      <input type="radio" name="premises" checked={checked} onChange={() => setPremises(o.value)} className="mt-1 h-4 w-4 shrink-0 accent-origen-bosque" />
                      <span className="min-w-0">
                        <span className="block font-semibold text-origen-bosque">{o.label}</span>
                        <span className="block text-xs text-text-subtle">{o.help}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {touched && validation && (
            <p role="alert" className="text-sm font-medium text-feedback-danger-text">
              {validation}
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-feedback-danger-subtle p-3 text-sm text-feedback-danger-text">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" disabled={saving} className="min-h-11 w-full sm:w-auto">
              {saving ? 'Guardando...' : profile ? 'Guardar cambios' : 'Guardar actividad'}
            </Button>
            {profile && (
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
