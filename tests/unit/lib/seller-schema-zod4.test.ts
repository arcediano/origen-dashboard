import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { initialRegistrationSchema } from '@/lib/validations/seller';

const valid = {
  contactName: 'Ana',
  contactSurname: 'García',
  email: 'ANA@Ejemplo.COM',
  phone: '612345678',
  password: 'Abcdefg1',
  confirmPassword: 'Abcdefg1',
  businessName: 'Huerta Ana',
  businessType: 'individual',
  street: 'Calle Mayor',
  streetNumber: '1',
  municipio: 'Madrid',
  postalCode: '28001',
  province: 'Madrid',
  producerCategory: 'agricola',
  whyOrigin: 'Quiero vender mis productos de huerta directamente a consumidores que valoren la cercanía.',
};

describe('initialRegistrationSchema (zod 4)', () => {
  it('acepta un alta válida y normaliza el email a minúsculas', () => {
    const r = initialRegistrationSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe('ana@ejemplo.com');
  });

  it('rechaza contraseñas distintas con el mensaje en confirmPassword', () => {
    const r = initialRegistrationSchema.safeParse({ ...valid, confirmPassword: 'otra' });
    expect(r.success).toBe(false);
    if (!r.success) {
      const issue = r.error.issues.find((i) => i.path[0] === 'confirmPassword');
      expect(issue?.message).toBe('Las contraseñas no coinciden');
    }
  });

  it('rechaza teléfono, código postal y categoría no válidos', () => {
    const r = initialRegistrationSchema.safeParse({ ...valid, phone: '123', postalCode: '1', producerCategory: 'x' });
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path[0]);
      expect(paths).toEqual(expect.arrayContaining(['phone', 'postalCode', 'producerCategory']));
    }
  });

  it('un ZodError expone issues con el mensaje (lo que leen los formularios de producto)', () => {
    try {
      z.string().min(3, 'Muy corto').parse('a');
    } catch (e) {
      expect(e).toBeInstanceOf(z.ZodError);
      expect((e as z.ZodError).issues[0]?.message).toBe('Muy corto');
    }
  });
});
