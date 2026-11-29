import { describe, expect, it } from 'vitest';
import { buildMonth, dayState, inRange, isSelectable, monthLabel, nextSelection, toDayMap } from '@/lib/ad-calendar';

const FIRST = '2026-12-01';
const map = toDayMap([
  { date: '2026-12-03', taken: 1, free: 0 }, // completo (cupo 1)
  { date: '2026-12-10', taken: 1, free: 1 }, // con huecos (cupo 2)
  { date: '2026-12-11', taken: 0, free: 2 },
]);

describe('dayState', () => {
  it('antes del primer día contratable no se puede elegir, aunque conste libre', () => {
    expect(dayState('2026-11-30', map, FIRST)).toBe('past');
  });
  it('completo, con huecos y libre (un día sin datos es libre)', () => {
    expect(dayState('2026-12-03', map, FIRST)).toBe('full');
    expect(dayState('2026-12-10', map, FIRST)).toBe('partial');
    expect(dayState('2026-12-11', map, FIRST)).toBe('free');
    expect(dayState('2026-12-20', map, FIRST)).toBe('free');
  });
  it('solo libre y con huecos se pueden elegir', () => {
    expect(isSelectable('free') && isSelectable('partial')).toBe(true);
    expect(isSelectable('full') || isSelectable('past')).toBe(false);
  });
});

describe('buildMonth', () => {
  it('diciembre de 2026 empieza en martes: la semana arranca el lunes 30 de noviembre', () => {
    const weeks = buildMonth(2026, 11);
    expect(weeks[0][0]).toEqual({ date: '2026-11-30', day: 30, inMonth: false });
    expect(weeks[0][1]).toEqual({ date: '2026-12-01', day: 1, inMonth: true });
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter((c) => c.inMonth)).toHaveLength(31);
  });
  it('febrero de 2027 (28 días, empieza en lunes) ocupa exactamente 4 semanas', () => {
    expect(buildMonth(2027, 1)).toHaveLength(4);
  });
  it('etiqueta del mes en español con mayúscula', () => {
    expect(monthLabel(2026, 11)).toBe('Diciembre de 2026');
  });
});

describe('nextSelection', () => {
  const empty = { start: '', end: '' };

  it('el primer clic abre el rango y el segundo lo cierra', () => {
    const a = nextSelection(empty, '2026-12-05', map, FIRST);
    expect(a).toEqual({ start: '2026-12-05', end: '' });
    expect(nextSelection(a, '2026-12-08', map, FIRST)).toEqual({ start: '2026-12-05', end: '2026-12-08' });
  });

  it('un día suelto es un rango de un día (clic dos veces en el mismo día)', () => {
    const a = nextSelection(empty, '2026-12-05', map, FIRST);
    expect(nextSelection(a, '2026-12-05', map, FIRST)).toEqual({ start: '2026-12-05', end: '2026-12-05' });
  });

  it('no deja elegir días completos ni anteriores al primer contratable', () => {
    expect(nextSelection(empty, '2026-12-03', map, FIRST).notice).toMatch(/no está disponible/);
    expect(nextSelection(empty, '2026-11-30', map, FIRST).notice).toMatch(/no está disponible/);
  });

  it('un rango que cruza un día completo se rechaza y conserva el inicio', () => {
    const a = nextSelection(empty, '2026-12-02', map, FIRST);
    const r = nextSelection(a, '2026-12-05', map, FIRST);
    expect(r).toMatchObject({ start: '2026-12-02', end: '' });
    expect(r.notice).toMatch(/ocupados entre esas fechas/);
  });

  it('un clic anterior al inicio, o con el rango ya cerrado, empieza uno nuevo', () => {
    expect(nextSelection({ start: '2026-12-08', end: '' }, '2026-12-05', map, FIRST)).toEqual({ start: '2026-12-05', end: '' });
    expect(nextSelection({ start: '2026-12-05', end: '2026-12-08' }, '2026-12-12', map, FIRST)).toEqual({ start: '2026-12-12', end: '' });
  });

  it('máximo 60 días seguidos', () => {
    const r = nextSelection({ start: '2026-12-05', end: '' }, '2027-03-05', map, FIRST);
    expect(r.notice).toMatch(/60 días/);
    expect(r).toMatchObject({ start: '2026-12-05', end: '' });
  });

  it('con cupo mayor que 1, los días con huecos sí se cruzan', () => {
    const a = nextSelection(empty, '2026-12-09', map, FIRST);
    expect(nextSelection(a, '2026-12-11', map, FIRST)).toEqual({ start: '2026-12-09', end: '2026-12-11' });
  });
});

describe('inRange', () => {
  it('incluye los extremos y trata un inicio sin fin como un solo día', () => {
    expect(inRange('2026-12-05', { start: '2026-12-05', end: '2026-12-08' })).toBe(true);
    expect(inRange('2026-12-09', { start: '2026-12-05', end: '2026-12-08' })).toBe(false);
    expect(inRange('2026-12-05', { start: '2026-12-05', end: '' })).toBe(true);
    expect(inRange('2026-12-06', { start: '2026-12-05', end: '' })).toBe(false);
    expect(inRange('2026-12-06', { start: '', end: '' })).toBe(false);
  });
});
