'use client';

import { Alert, AlertDescription, AlertTitle, CheckboxWithLabel, Input } from '@arcediano/ux-library';
import { cosmeticDataMissing, type CosmeticFields } from '@/lib/products/cosmetic-compliance';

interface Props {
  values: CosmeticFields;
  onChange: (field: 'cosmeticCpnp' | 'cosmeticResponsible' | 'cosmeticSafetyReportConfirmed', value: string | boolean) => void;
}

/** Datos obligatorios de un cosmético (Reglamento CE 1223/2009) para poder enviarlo a revisión. */
export function CosmeticComplianceCard({ values, onChange }: Props) {
  const missing = cosmeticDataMissing(values);
  return (
    <section aria-labelledby="cosmetic-compliance-title" data-testid="cosmetic-compliance" className="mt-6 space-y-4 rounded-2xl border border-border-subtle bg-surface-alt p-4 sm:p-6">
      <div>
        <h3 id="cosmetic-compliance-title" className="text-base font-semibold text-origen-bosque">
          Datos legales del cosmético
        </h3>
        <p className="mt-1 text-sm text-text-subtle">
          Para vender un cosmético necesitamos estos tres datos. Los revisa el equipo de Origen antes de publicarlo.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="cosmetic-cpnp"
          label="Nº de notificación CPNP"
          value={values.cosmeticCpnp ?? ''}
          onChange={(e) => onChange('cosmeticCpnp', e.target.value)}
          maxLength={60}
          placeholder="Ej. 1234567"
          helperText="Lo obtienes al notificar el producto en el portal europeo CPNP."
        />
        <Input
          id="cosmetic-responsible"
          label="Persona responsable"
          value={values.cosmeticResponsible ?? ''}
          onChange={(e) => onChange('cosmeticResponsible', e.target.value)}
          maxLength={160}
          placeholder="Nombre o razón social"
          helperText="Quien responde del producto en la UE (normalmente tú como fabricante)."
        />
      </div>
      <CheckboxWithLabel
        id="cosmetic-cpsr"
        checked={!!values.cosmeticSafetyReportConfirmed}
        onCheckedChange={(v) => onChange('cosmeticSafetyReportConfirmed', v === true)}
        label="Confirmo que existe el informe de seguridad (CPSR) firmado por un técnico competente"
        className="min-h-11"
      />
      {missing.length > 0 && (
        <Alert variant="warning" data-testid="cosmetic-missing">
          <AlertTitle>Para poder publicarlo falta</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-5">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </section>
  );
}
