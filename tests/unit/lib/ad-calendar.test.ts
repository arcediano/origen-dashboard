import { describe, expect, it } from 'vitest';
import { buildMonth, dayState, inRange, isSelectable, monthLabel, packSelection, toDayMap } from '@/lib/ad-calendar';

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

describe('packSelection', () => {
  const empty = { start: '', end: '' };
  const LAST = '2027-05-31';

  it('un clic ocupa el pack de días seguidos desde ese día', () => {
    expect(packSelection(empty, '2026-12-05', 1, map, FIRST, LAST)).toEqual({ start: '2026-12-05', end: '2026-12-05' });
    expect(packSelection(empty, '2026-12-05', 3, map, FIRST, LAST)).toEqual({ start: '2026-12-05', end: '2026-12-07' });
    expect(packSelection(empty, '2026-12-05', 5, map, FIRST, LAST)).toEqual({ start: '2026-12-05', end: '2026-12-09' });
  });

  it('no deja elegir días completos ni anteriores al primer contratable', () => {
    expect(packSelection(empty, '2026-12-03', 1, map, FIRST, LAST).notice).toMatch(/no está disponible/);
    expect(packSelection(empty, '2026-11-30', 1, map, FIRST, LAST).notice).toMatch(/no está disponible/);
  });

  it('un pack que cruza un día completo se rechaza y conserva la selección previa', () => {
    const prev = { start: '2026-12-08', end: '2026-12-08' };
    const r = packSelection(prev, '2026-12-02', 3, map, FIRST, LAST);
    expect(r.notice).toMatch(/días ocupados/);
    expect(r).toMatchObject(prev);
  });

  it('un pack que se sale del calendario se rechaza', () => {
    expect(packSelection(empty, '2027-05-30', 3, map, FIRST, LAST).notice).toMatch(/más allá del calendario/);
  });

  it('con cupo mayor que 1, los días con huecos sí se cruzan', () => {
    expect(packSelection(empty, '2026-12-09', 3, map, FIRST, LAST)).toEqual({ start: '2026-12-09', end: '2026-12-11' });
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
