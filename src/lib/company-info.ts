/**
 * Datos de identificación de Origen (razón social, CIF, dirección, email),
 * tal como se registran en origen-admin → Configuración → Datos fiscales.
 * Solo servidor: alimentan las pantallas legales (/aviso-legal, /terminos,
 * /privacidad, /cookies). Fuente única: nunca se duplican a mano en el código.
 */

export interface CompanyInfo {
  businessName: string;
  /** INDIVIDUAL (autónomo) | COMPANY (sociedad); vacío si no llega (se deduce del formato del NIF/CIF). */
  entityType?: string;
  taxId: string;
  address: string;
  email: string;
}

const TIMEOUT_MS = 3000;
/** Segundos de caché: un cambio en el admin llega a las pantallas legales en ≤ 5 min. */
export const COMPANY_INFO_REVALIDATE = 300;

const asText = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

export function parseCompanyInfo(raw: unknown): CompanyInfo | null {
  const data = (raw as { data?: unknown } | null)?.data;
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  const info: CompanyInfo = {
    businessName: asText(d.businessName),
    entityType: asText(d.entityType),
    taxId: asText(d.taxId),
    address: asText(d.address),
    email: asText(d.email),
  };
  // Sin razón social no hay identificación utilizable.
  return info.businessName ? info : null;
}

/**
 * GET /api/v1/orders/public/company-info. Ante cualquier fallo (red, timeout,
 * 4xx/5xx, cuerpo inesperado) devuelve null y las pantallas legales se
 * muestran igualmente, sin datos de identificación inventados.
 */
export async function fetchCompanyInfo(): Promise<CompanyInfo | null> {
  const base = process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:3000';
  try {
    const res = await fetch(`${base}/api/v1/orders/public/company-info`, {
      next: { revalidate: COMPANY_INFO_REVALIDATE },
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return parseCompanyInfo(await res.json());
  } catch {
    return null;
  }
}

/** Persona física (DNI, NIE, K/L/M): un autónomo se identifica con NIF y como «Titular», no con «CIF» ni «Denominación social». */
export function isNaturalPersonTaxId(taxId: string): boolean {
  const id = (taxId ?? '').trim().toUpperCase().replace(/[\s-]/g, '');
  return /^\d{8}[A-Z]$/.test(id) || /^[XYZKLM]\d{7}[A-Z]$/.test(id);
}

/** Nombre comercial con el que opera el titular (la marca): se muestra junto al nombre legal, nunca en su lugar. */
export const TRADE_NAME = 'Origen Marketplace';

/** Líneas de identificación del titular (art. 10 LSSI): persona física → «Titular / NIF», persona jurídica → «Denominación social / CIF». */
export function companyIdentityItems(company: CompanyInfo | null): string[] {
  if (!company) return [];
  const natural = company.entityType ? company.entityType === 'INDIVIDUAL' : isNaturalPersonTaxId(company.taxId);
  return [
    natural ? `Titular: ${company.businessName} (empresario individual)` : `Denominación social: ${company.businessName}`,
    natural && `Nombre comercial: ${TRADE_NAME}`,
    company.taxId && `${natural ? 'NIF' : 'CIF'}: ${company.taxId}`,
    company.address && `Domicilio: ${company.address}`,
    company.email && `Email: ${company.email}`,
  ].filter((line): line is string => Boolean(line));
}

/** Bloque de contacto de las secciones; `undefined` si no hay email ni dirección. */
export function companyContact(
  company: CompanyInfo | null,
): { email: string; address: string } | undefined {
  if (!company || (!company.email && !company.address)) return undefined;
  return { email: company.email, address: company.address };
}
