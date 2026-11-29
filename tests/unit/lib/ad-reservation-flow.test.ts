import { describe, expect, it } from 'vitest';
import {
  addDays,
  bannerIssues,
  daysBetween,
  firstBookableDay,
  isReservable,
  lastBookableDay,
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
    expect(lastBookableDay('2026-12-01')).toBe('2027-01-29');
    expect(daysBetween('2026-12-01', '2026-12-07')).toBe(7);
  });

  it('valida la ventana: desde mañana, fin ≥ inicio y máximo 60 días', () => {
    expect(windowError('2026-12-01', '2026-12-07', NOW)).toBeNull();
    expect(windowError('2026-11-30', '2026-12-07', NOW)).toMatch(/desde mañana/);
    expect(windowError('2026-12-05', '2026-12-04', NOW)).toMatch(/anterior/);
    expect(windowError('2026-12-01', '2027-02-01', NOW)).toMatch(/60 días/);
    expect(windowError('2026-12-01', '2027-01-29', NOW)).toBeNull();
    expect(windowError('', '', NOW)).toMatch(/Elige/);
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
