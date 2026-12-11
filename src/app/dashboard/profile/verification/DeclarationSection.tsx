'use client';

import { useState } from 'react';
import { CheckCircle2, ScrollText } from 'lucide-react';
import { Button } from '@arcediano/ux-library';
import { acceptDeclaration, type DeclarationView } from '@/lib/api/onboarding';
import { GatewayError } from '@/lib/api/client';
import { DocList, DocRow } from './DocRow';

interface Props {
  declaration: DeclarationView;
  onAccepted: (next: DeclarationView) => void;
}

const OPTION =
  'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border-subtle bg-surface p-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-origen-pradera';

/**
 * «Declaración responsable»: compromisos del vendedor con la veracidad de sus datos y el cumplimiento de la normativa
 * alimentaria (DSA, art. 30). Es versionada: se guarda qué versión aceptaste y cuándo.
 */
export function DeclarationSection({ declaration, onAccepted }: Props) {
  const [checked, setChecked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allChecked = checked.length === declaration.items.length;

  function toggle(code: string) {
    setChecked((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!allChecked) return;
    setSaving(true);
    setError(null);
    try {
      onAccepted(await acceptDeclaration(checked));
    } catch (err) {
      setError(err instanceof GatewayError ? err.message : 'No se pudo guardar la declaración. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  if (declaration.accepted) {
    return (
      <section id="declaration" aria-label="Declaración responsable" data-testid="declaration-section" className="scroll-mt-24">
        <DocList>
          <DocRow
            icon={ScrollText}
            title="Declaración responsable"
            subtitle={
              <span data-testid="declaration-accepted">
                Aceptada{declaration.acceptedAt ? ` el ${new Date(declaration.acceptedAt).toLocaleDateString('es-ES')}` : ''} (versión {declaration.version}).
              </span>
            }
            status={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-feedback-success-subtle px-2.5 py-1 text-xs font-semibold text-feedback-success-text">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Aceptada
              </span>
            }
          />
        </DocList>
      </section>
    );
  }

  return (
    <section
      id="declaration"
      aria-labelledby="declaration-title"
      data-testid="declaration-section"
      className="scroll-mt-24 rounded-2xl border border-border-subtle bg-surface-alt p-4 shadow-subtle sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <ScrollText className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
        <h2 id="declaration-title" className="text-lg font-semibold text-origen-bosque">
          Declaración responsable
        </h2>
        {!declaration.accepted && (
          <span className="rounded-full bg-feedback-danger-subtle px-2.5 py-0.5 text-xs font-semibold text-feedback-danger-text">
            Pendiente
          </span>
        )}
      </div>

      {(
        <form onSubmit={submit} className="mt-3 space-y-3">
          <p className="text-sm text-text-subtle">
            Para poder aprobarte como vendedor necesitamos que confirmes lo siguiente. Quedará registrado con la fecha y la versión del texto.
          </p>
          <ul className="space-y-2">
            {declaration.items.map((item) => (
              <li key={item.code}>
                <label className={OPTION}>
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0"
                    checked={checked.includes(item.code)}
                    onChange={() => toggle(item.code)}
                  />
                  <span className="text-origen-bosque">{item.text}</span>
                </label>
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="text-sm text-feedback-danger-text">
              {error}
            </p>
          )}
          <Button type="submit" disabled={!allChecked || saving} className="min-h-11">
            {saving ? 'Guardando…' : 'Aceptar la declaración'}
          </Button>
        </form>
      )}
    </section>
  );
}
