'use client';

import { useState } from 'react';
import { Leaf } from 'lucide-react';
import { Button } from '@arcediano/ux-library';
import {
  declareFoodRegistry,
  type FoodRegistryType,
  type SellerVerificationView,
} from '@/lib/api/onboarding';
import { GatewayError } from '@/lib/api/client';

const OPTIONS: { value: FoodRegistryType; label: string; help: string }[] = [
  { value: 'RGSEAA', label: 'RGSEAA', help: 'Registro General Sanitario de Empresas Alimentarias y Alimentos' },
  { value: 'REGA', label: 'REGA', help: 'Registro de Explotaciones Ganaderas' },
  { value: 'REGISTRO_AUTONOMICO', label: 'Registro autonómico', help: 'Registro sanitario de tu comunidad autónoma' },
  { value: 'EXEMPT', label: 'Estoy exento', help: 'Explica por qué tu actividad no requiere registro' },
];

const FIELD =
  'w-full rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-sm text-origen-bosque focus:outline-none focus:ring-2 focus:ring-origen-pradera/50';

interface Props {
  current: SellerVerificationView['foodRegistry'];
  onSaved: (next: SellerVerificationView) => void;
}

export function FoodRegistryForm({ current, onSaved }: Props) {
  const [type, setType] = useState<FoodRegistryType>(current.type ?? 'RGSEAA');
  const [number, setNumber] = useState(current.number ?? '');
  const [note, setNote] = useState(current.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exempt = type === 'EXEMPT';
  const locked = current.status === 'PENDING' || current.status === 'VERIFIED';
  const valid = exempt ? note.trim().length >= 10 : number.trim().length >= 4;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await declareFoodRegistry(exempt ? { type, note: note.trim() } : { type, number: number.trim() }));
    } catch (err) {
      setError(err instanceof GatewayError ? err.message : 'No se pudo guardar el registro sanitario.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      id="food-registry"
      aria-labelledby="food-registry-title"
      className="scroll-mt-24 rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:p-6"
    >
      <div className="flex items-center gap-2">
        <Leaf className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
        <h2 id="food-registry-title" className="text-lg font-semibold text-origen-bosque">
          Registro sanitario alimentario
        </h2>
      </div>
      <p className="mt-1 text-sm text-text-subtle">
        Los productores de alimentos deben estar inscritos en el registro sanitario que les corresponda. El equipo de Origen
        lo contrasta con el registro oficial antes de aprobar tu cuenta.
      </p>

      <form onSubmit={submit} className="mt-4 space-y-4">
        <fieldset disabled={locked || saving} className="space-y-4">
          <div>
            <label htmlFor="food-type" className="mb-1 block text-sm font-medium text-origen-bosque">
              Tipo de registro
            </label>
            <select id="food-type" className={FIELD} value={type} onChange={(e) => setType(e.target.value as FoodRegistryType)}>
              {OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-text-subtle">{OPTIONS.find((o) => o.value === type)?.help}</p>
          </div>

          {exempt ? (
            <div>
              <label htmlFor="food-note" className="mb-1 block text-sm font-medium text-origen-bosque">
                Motivo de la exención
              </label>
              <textarea id="food-note" rows={3} maxLength={500} className={FIELD} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          ) : (
            <div>
              <label htmlFor="food-number" className="mb-1 block text-sm font-medium text-origen-bosque">
                Número de registro
              </label>
              <input id="food-number" type="text" maxLength={30} autoComplete="off" className={FIELD} value={number} onChange={(e) => setNumber(e.target.value)} />
            </div>
          )}
        </fieldset>

        {error && (
          <p role="alert" className="text-sm text-feedback-danger">
            {error}
          </p>
        )}

        {current.status === 'VERIFIED' ? (
          <p className="text-sm text-text-subtle">Registro verificado. Si necesitas cambiarlo, contacta con el equipo de Origen.</p>
        ) : current.status === 'PENDING' ? (
          <p className="text-sm text-text-subtle">En revisión. Te avisaremos cuando esté contrastado.</p>
        ) : (
          <Button type="submit" disabled={!valid || saving} className="w-full sm:w-auto">
            {saving ? 'Guardando...' : current.status === 'REJECTED' ? 'Reenviar registro' : 'Enviar registro'}
          </Button>
        )}
      </form>
    </section>
  );
}
