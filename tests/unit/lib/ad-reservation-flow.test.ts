import { describe, expect, it } from 'vitest';
import {
  addDays,
  bannerIssues,
  daysBetween,
  firstBookableDay,
  isReservable,
  OBJECTIVE_INFO,
  CPD_TERMS,
  placementsForObjective,
  PACK_DAYS,
  packTotalCents,
  madridToday,
  targetsOf,
  windowError,
} from '@/lib/ad-reservation-flow';
import type { AdPlacement } from '@/lib/api/ad-reservations';

const placement = (over: Partial<AdPlacement> = {}): AdPlacement => ({
  key: 'catalog-hero-banner',
  label: 'Cabecera del catálogo',
  description: '',
  format: 'WIDE',
  surface: 'BOTH',
  scope: 'GLOBAL',
  allowsProduct: true,
  allowsProducer: true,
  capacity: 1,
  dailyRate: 15,
  isActive: true,
  sortOrder: 1,
  ...over,
});

// 2026-11-29 23:30 UTC ya es 30 de noviembre en Madrid (UTC+1).
const NOW = new Date('2026-11-29T23:30:00Z');

describe('fechas de una reserva', () => {
  it('usa el día de Madrid, no el de UTC', () => {
    expect(madridToday(NOW)).toBe('2026-11-30');
    expect(firstBookableDay(NOW)).toBe('2026-12-01');
  });

  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-01', '2026-12-07')).toBe(7);
  });

  it('valida la ventana: desde mañana, fin ≥ inicio y solo packs de 1, 3 o 5 días seguidos', () => {
    expect(windowError('2026-12-01', '2026-12-01', NOW)).toBeNull();
    expect(windowError('2026-12-01', '2026-12-03', NOW)).toBeNull();
    expect(windowError('2026-12-01', '2026-12-05', NOW)).toBeNull();
    expect(windowError('2026-12-01', '2026-12-07', NOW)).toMatch(/1, 3 o 5 días/);
    expect(windowError('2026-12-01', '2026-12-02', NOW)).toMatch(/1, 3 o 5 días/);
    expect(windowError('2026-11-30', '2026-12-02', NOW)).toMatch(/desde mañana/);
    expect(windowError('2026-12-05', '2026-12-04', NOW)).toMatch(/anterior/);
    expect(windowError('', '', NOW)).toMatch(/Elige/);
  });

  it('cuantos más días, mejor precio por día (igual que en el servidor)', () => {
    expect(PACK_DAYS).toEqual([1, 3, 5]);
    expect(packTotalCents(15, 1)).toBe(1500);
    expect(packTotalCents(15, 3)).toBe(4050);
    expect(packTotalCents(15, 5)).toBe(6000);
    expect(packTotalCents(15, 5) / 5).toBeLessThan(packTotalCents(15, 3) / 3);
  });
});

describe('objetivo comercial', () => {
  it('filtra los puntos por el destino que admiten', () => {
    const both = placement({ key: 'a', allowsProduct: true, allowsProducer: true });
    const onlyProduct = placement({ key: 'b', allowsProduct: true, allowsProducer: false });
    const onlyProducer = placement({ key: 'c', allowsProduct: false, allowsProducer: true });
    const all = [both, onlyProduct, onlyProducer];
    expect(placementsForObjective(all, 'STORE').map((p) => p.key)).toEqual(['a', 'c']);
    expect(placementsForObjective(all, 'PRODUCT').map((p) => p.key)).toEqual(['a', 'b']);
  });

  it('cada objetivo fija el tipo de destino', () => {
    expect(OBJECTIVE_INFO.STORE.target).toBe('PRODUCER');
    expect(OBJECTIVE_INFO.PRODUCT.target).toBe('PRODUCT');
  });

  it('el texto de cobro no promete impresiones ni clics', () => {
    expect(CPD_TERMS).toContain('no garantizamos');
  });
});

describe('puntos reservables', () => {
  it('excluye inactivos y los que no admiten nada; los de zona o categoría sí (piden elegirla)', () => {
    expect(isReservable(placement())).toBe(true);
    expect(isReservable(placement({ isActive: false }))).toBe(false);
    expect(isReservable(placement({ scope: 'TERRITORY' }))).toBe(true);
    expect(isReservable(placement({ scope: 'CATEGORY' }))).toBe(true);
    expect(isReservable(placement({ allowsProduct: false, allowsProducer: false }))).toBe(false);
  });

  it('lista a quién se puede promocionar', () => {
    expect(targetsOf(placement())).toEqual(['PRODUCT', 'PRODUCER']);
    expect(targetsOf(placement({ allowsProducer: false }))).toEqual(['PRODUCT']);
  });
});

describe('bannerIssues', () => {
  const ok = { headline: 'Queso curado', tagline: 'Madurado en cueva', ctaText: 'Descubrir', imageUrl: 'https://cdn/x.jpg' };

  it('un banner completo no tiene incidencias', () => {
    expect(bannerIssues(ok)).toEqual([]);
  });

  it('pide imagen, titular y botón, y respeta los límites', () => {
    expect(bannerIssues({ ...ok, imageUrl: null })).toEqual(['Añade una imagen para el banner.']);
    expect(bannerIssues({ ...ok, headline: '  ' })).toEqual(['Escribe un titular.']);
    expect(bannerIssues({ ...ok, ctaText: '' })).toEqual(['Escribe el texto del botón.']);
    expect(bannerIssues({ ...ok, headline: 'x'.repeat(51) })[0]).toMatch(/50/);
    expect(bannerIssues({ ...ok, tagline: 'x'.repeat(101) })[0]).toMatch(/100/);
    expect(bannerIssues({ ...ok, ctaText: 'x'.repeat(25) })[0]).toMatch(/24/);
  });
});
