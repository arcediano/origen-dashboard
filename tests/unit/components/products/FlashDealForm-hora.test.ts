/**
 * Hallazgo de la revisión funcional (2026-12-21): las fechas de la oferta flash se mostraban y enviaban en UTC
 * (`toISOString().slice(0,16)`), 1-2 h por detrás de la hora del productor. Ahora se editan en hora local y se envían como ISO.
 */
import { describe, it, expect } from 'vitest';
import { toLocalInput, localInputToIso } from '@/app/dashboard/products/components/FlashDealForm';

describe('FlashDealForm — hora local ↔ ISO', () => {
  it('toLocalInput usa los componentes locales (no UTC)', () => {
    const d = new Date(2026, 11, 21, 20, 5); // 21-dic-2026 20:05 hora local
    expect(toLocalInput(d)).toBe('2026-12-21T20:05');
  });
  it('round-trip: local → ISO → local conserva lo que escribió el productor', () => {
    const typed = '2026-07-01T09:30';
    expect(toLocalInput(localInputToIso(typed))).toBe(typed);
  });
  it('localInputToIso devuelve un instante con zona (termina en Z) y vacío si no hay valor', () => {
    expect(localInputToIso('2026-07-01T09:30')).toMatch(/Z$/);
    expect(localInputToIso('')).toBe('');
  });
});
