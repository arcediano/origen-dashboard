import { describe, expect, it } from 'vitest';
import type { ProducerProfileData } from '@/lib/api/producers';
import {
  EMPTY_FORM,
  buildProfilePayload,
  calculateSectionCompleteness,
  clearableText,
  isFormDirty,
  mapProfileToForm,
  mapTeamSizeFromApi,
  resolveVisualUrl,
  summarizeCompleteness,
  hasReturnAddress,
  validateBusinessForm,
  type BusinessFormState,
} from '@/lib/profile/business-form';

const form = (over: Partial<BusinessFormState> = {}): BusinessFormState => ({ ...EMPTY_FORM, ...over });

const profile = (over: Partial<ProducerProfileData> = {}): ProducerProfileData => ({
  fiscal: { businessName: 'Quesos', legalName: 'Quesos SL', taxId: 'B1', categories: ['lacteos'], entityType: 'sl', businessPhone: '600', billingAddress: null },
  location: { street: 'Calle', streetNumber: '1', city: 'Santillana', province: 'Cantabria', postalCode: '39330', foundedYear: 1998, teamSize: '3-5' },
  story: { businessName: 'Quesos del Valle', tagline: 'Queso artesano', description: null, values: ['calidad'] },
  visual: { logoUrl: null, bannerUrl: null, logoKey: null, bannerKey: null },
  ...over,
});

describe('mapProfileToForm', () => {
  it('prefiere el nombre de la tienda al fiscal y normaliza el tamaño del equipo', () => {
    const f = mapProfileToForm(profile());
    expect(f.businessName).toBe('Quesos del Valle');
    expect(f.teamSize).toBe('THREE_FIVE');
    expect(f.foundedYear).toBe('1998');
    expect(f.billingAddressSameAsProduction).toBe(true);
  });

  it('parte de la web e Instagram de la solicitud de alta si aún no tiene propios', () => {
    const f = mapProfileToForm(profile({ registration: { website: 'https://q.es', instagram: '@quesos' } }));
    expect(f.website).toBe('https://q.es');
    expect(f.instagram).toBe('quesos');
  });

  it('con dirección de facturación propia desmarca «misma que la productiva»', () => {
    const f = mapProfileToForm(profile({ fiscal: { billingAddress: { street: 'Otra', streetNumber: '2', city: 'X', province: 'Y', postalCode: '1' } } as ProducerProfileData['fiscal'] }));
    expect(f.billingAddressSameAsProduction).toBe(false);
    expect(f.billingStreet).toBe('Otra');
  });

  it('tolera un perfil casi vacío sin fallar', () => {
    const f = mapProfileToForm({ fiscal: null, location: null, story: null, visual: null });
    expect(f).toMatchObject({ businessName: '', categories: [], values: [], logo: null });
  });
});

describe('mapTeamSizeFromApi / resolveVisualUrl', () => {
  it('acepta ambos formatos del backend y descarta lo desconocido', () => {
    expect(mapTeamSizeFromApi('1-2')).toBe('ONE_TWO');
    expect(mapTeamSizeFromApi('ELEVEN_PLUS')).toBe('ELEVEN_PLUS');
    expect(mapTeamSizeFromApi('11+')).toBe('ELEVEN_PLUS');
    expect(mapTeamSizeFromApi('raro')).toBe('');
    expect(mapTeamSizeFromApi(null)).toBe('');
  });

  it('respeta URLs absolutas y, sin CDN, devuelve la url tal cual', () => {
    expect(resolveVisualUrl('https://cdn.x/a.png', 'a')).toBe('https://cdn.x/a.png');
    expect(resolveVisualUrl(null, 'https://cdn.x/k.png')).toBe('https://cdn.x/k.png');
    expect(resolveVisualUrl('/rel.png', null)).toBe('/rel.png');
  });
});

describe('clearableText', () => {
  it('envía el texto; vacío con valor previo envía «» para borrarlo; vacío sin previo no envía nada', () => {
    expect(clearableText(' hola ', '')).toBe('hola');
    expect(clearableText('  ', 'antes')).toBe('');
    expect(clearableText('', '')).toBeUndefined();
  });
});

describe('isFormDirty', () => {
  it('detecta cambios en campos y no los confunde con el mismo contenido', () => {
    const a = form({ businessName: 'A' });
    expect(isFormDirty(a, form({ businessName: 'A' }))).toBe(false);
    expect(isFormDirty(a, form({ businessName: 'B' }))).toBe(true);
  });
});

describe('validateBusinessForm', () => {
  const ok = form({ businessName: 'Quesos del Valle', tagline: 'Queso de cabra artesano' });

  it('un formulario mínimo válido no da errores', () => {
    expect(validateBusinessForm(ok, ok)).toEqual({});
  });

  it('exige nombre de al menos 3 caracteres, URL con protocolo y descripción de 50+ si se escribe', () => {
    const errors = validateBusinessForm(form({ businessName: 'ab', website: 'quesos.es', description: 'corta' }), EMPTY_FORM);
    expect(Object.keys(errors).sort()).toEqual(['businessName', 'description', 'tagline', 'website']);
    expect(errors.description).toContain('descripción');
  });

  it('el eslogan es obligatorio: vacío, solo espacios o de menos de 5 caracteres se rechazan', () => {
    for (const tagline of ['', '    ', 'ab', 'Miel']) {
      expect(validateBusinessForm({ ...ok, tagline }, ok).tagline).toContain('eslogan');
    }
    expect(validateBusinessForm({ ...ok, tagline: 'Miel!' }, ok).tagline).toBeUndefined();
  });

  it('el vídeo solo se valida si ha cambiado (un valor antiguo no bloquea otros cambios)', () => {
    const initial = { ...ok, introVideoUrl: 'https://raro.example/v' };
    expect(validateBusinessForm({ ...initial }, initial).introVideoUrl).toBeUndefined();
    expect(validateBusinessForm({ ...initial, introVideoUrl: 'https://otro.example/v' }, initial).introVideoUrl).toBeDefined();
    expect(validateBusinessForm({ ...ok, introVideoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }, ok).introVideoUrl).toBeUndefined();
  });
});

describe('buildProfilePayload', () => {
  it('recorta, omite vacíos y no envía dirección de facturación si es la misma', () => {
    const p = buildProfilePayload(form({ businessName: ' Quesos ', taxId: ' ', street: 'Calle', categories: ['lacteos'] }), EMPTY_FORM);
    expect(p.businessName).toBe('Quesos');
    expect(p.taxId).toBeUndefined();
    expect(p.billingAddress).toBeUndefined();
    expect(p.billingAddressSameAsProduction).toBe(true);
    expect(p.categories).toEqual(['lacteos']);
  });

  it('con facturación propia envía la dirección completa', () => {
    const p = buildProfilePayload(
      form({ billingAddressSameAsProduction: false, billingStreet: ' Gran Vía ', billingCity: 'Madrid', billingProvince: 'Madrid', billingPostalCode: '28001', billingStreetNumber: '1' }),
      EMPTY_FORM,
    );
    expect(p.billingAddress).toMatchObject({ street: 'Gran Vía', city: 'Madrid', postalCode: '28001' });
  });

  it('vaciar un campo que tenía contenido envía «» para borrarlo; los valores se vacían igual', () => {
    const initial = form({ tagline: 'antes', values: ['calidad'] });
    const p = buildProfilePayload(form({ tagline: '', values: [] }), initial);
    expect(p.tagline).toBe('');
    expect(p.values).toEqual([]);
  });

  it('solo envía las claves de logo y banner si existen', () => {
    expect('logoKey' in buildProfilePayload(form(), EMPTY_FORM)).toBe(false);
    expect(buildProfilePayload(form({ logoKey: 'k' }), EMPTY_FORM).logoKey).toBe('k');
  });
});

describe('completitud', () => {
  it('un formulario vacío: 0 % y ninguna sección completa', () => {
    const s = calculateSectionCompleteness(EMPTY_FORM);
    expect(summarizeCompleteness(s)).toEqual({ totalPercent: 0, completedSections: 0, totalSections: 6 });
  });

  it('calcula el porcentaje de cada sección y marca completas las que lo están', () => {
    const s = calculateSectionCompleteness(form({ businessName: 'A', legalName: 'B', taxId: 'C', entityType: 'sl', phone: '600', categories: ['x'] }));
    expect(s.identity).toMatchObject({ isComplete: true, percent: 100 });
    expect(s.contact).toMatchObject({ isComplete: true, filledFields: 1, percent: 33 });
    expect(s.categories.isComplete).toBe(true);
    expect(s.location).toMatchObject({ isComplete: false, percent: 0 });
  });

  it('el resumen promedia los porcentajes sin tocar los datos de entrada', () => {
    const s = calculateSectionCompleteness(form({ logo: 'l', banner: 'b', categories: ['x'] }));
    const before = JSON.stringify(s);
    const r = summarizeCompleteness(s);
    expect(JSON.stringify(s)).toBe(before);
    expect(r.completedSections).toBe(2);
    expect(r.totalPercent).toBe(Math.round((100 + 100) / 6));
  });
});

describe('dirección de devoluciones', () => {
  const ret = {
    street: 'Calle Mayor',
    streetNumber: '1',
    streetComplement: 'Nave 3',
    city: 'Sevilla',
    province: 'Sevilla',
    postalCode: '41001',
    contactName: 'María Pérez',
    phone: '600123123',
    notes: 'L-V 9-14 h',
  };

  it('se carga del perfil', () => {
    const withAddress = mapProfileToForm(profile({ location: { ...profile().location!, returnAddress: ret } }));
    expect(hasReturnAddress(withAddress)).toBe(true);
    expect(withAddress.returnContactName).toBe('María Pérez');
    expect(withAddress.returnStreetComplement).toBe('Nave 3');
    expect(hasReturnAddress(mapProfileToForm(profile()))).toBe(false);
  });

  it('con datos se envía entera (y limpia); vacía no se envía nada', () => {
    const initial = mapProfileToForm(profile());
    const on = form({
      returnContactName: ' María Pérez ',
      returnStreet: 'Calle Mayor',
      returnStreetNumber: '1',
      returnCity: 'Sevilla',
      returnProvince: 'Sevilla',
      returnPostalCode: '41001',
    });
    const payload = buildProfilePayload(on, initial);
    expect(payload.returnAddress).toMatchObject({ contactName: 'María Pérez', postalCode: '41001', phone: undefined, notes: undefined });
    expect('returnAddress' in buildProfilePayload(form(), initial)).toBe(false);
  });

  it('es obligatoria: vaciarla cuando ya existía no la borra (no se envía null) y se exige completa', () => {
    const initial = mapProfileToForm(profile({ location: { ...profile().location!, returnAddress: ret } }));
    const emptied = { ...initial, returnContactName: '', returnStreet: '', returnStreetNumber: '', returnCity: '', returnProvince: '', returnPostalCode: '' };
    expect(buildProfilePayload(emptied, initial).returnAddress).not.toBeNull();
    expect(Object.keys(validateBusinessForm({ ...emptied, businessName: 'Quesos' }, initial))).toEqual(
      expect.arrayContaining(['returnContactName', 'returnStreet', 'returnCity', 'returnPostalCode']),
    );
  });

  it('no bloquea otros cambios a quien aún no la tiene, pero si empieza a rellenarla la exige completa', () => {
    expect(validateBusinessForm(form({ businessName: 'Quesos' }), EMPTY_FORM)).not.toHaveProperty('returnStreet');
    const errors = validateBusinessForm(form({ businessName: 'Quesos', returnPostalCode: '123' }), EMPTY_FORM);
    expect(Object.keys(errors)).toEqual(
      expect.arrayContaining(['returnContactName', 'returnStreet', 'returnStreetNumber', 'returnCity', 'returnProvince', 'returnPostalCode']),
    );
  });
});

