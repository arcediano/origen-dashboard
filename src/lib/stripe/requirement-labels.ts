/**
 * Traduce los requisitos que Stripe pide para activar una cuenta de cobro (códigos como
 * `individual.verification.document` o `external_account`) a frases que un productor entiende.
 * Varios códigos pueden dar la misma frase; el resultado va sin duplicados y en orden de aparición.
 */
const RULES: Array<{ test: RegExp; text: string }> = [
  { test: /external_account/, text: 'La cuenta bancaria (IBAN) donde quieres recibir tus cobros' },
  { test: /verification\.(document|additional_document)|identity_document/, text: 'Una foto del documento de identidad (DNI o pasaporte) del titular' },
  { test: /tos_acceptance/, text: 'Aceptar las condiciones de servicio de Stripe' },
  { test: /(dob|birth)/, text: 'La fecha de nacimiento del titular' },
  { test: /(address|postal_code|city)/, text: 'La dirección del titular o del negocio' },
  { test: /(id_number|ssn|tax_id|vat_id)/, text: 'El NIF/DNI o CIF del titular o del negocio' },
  { test: /(first_name|last_name|full_name|name)/, text: 'El nombre y apellidos (o razón social) del titular' },
  { test: /(phone)/, text: 'Un teléfono de contacto' },
  { test: /(email)/, text: 'Un correo electrónico de contacto' },
  { test: /(business_profile|url|mcc|product_description)/, text: 'Datos de tu negocio (web o descripción de lo que vendes)' },
  { test: /(representative|director|owner|executive)/, text: 'Datos de la persona que representa al negocio' },
];

export function describeStripeRequirements(codes: string[]): string[] {
  const out: string[] = [];
  for (const code of codes) {
    const hit = RULES.find((r) => r.test.test(code));
    const text = hit?.text ?? 'Datos adicionales que pide Stripe';
    if (!out.includes(text)) out.push(text);
  }
  return out;
}
