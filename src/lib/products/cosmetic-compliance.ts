/**
 * Cosmética (Reglamento CE 1223/2009): para enviar a revisión un cosmético hacen falta el nº de notificación CPNP,
 * la persona responsable y la confirmación de que existe el informe de seguridad (CPSR). Mismo criterio que el backend.
 */
export interface CosmeticFields {
  cosmeticCpnp?: string | null;
  cosmeticResponsible?: string | null;
  cosmeticSafetyReportConfirmed?: boolean | null;
}

/** Lo que falta (mensajes cortos) para completar los datos de cosmética. */
export function cosmeticDataMissing(p: CosmeticFields): string[] {
  const missing: string[] = [];
  if (!p.cosmeticCpnp?.trim()) missing.push('Nº de notificación CPNP');
  if (!p.cosmeticResponsible?.trim()) missing.push('Persona responsable');
  if (!p.cosmeticSafetyReportConfirmed) missing.push('Confirmación del informe de seguridad (CPSR)');
  return missing;
}
