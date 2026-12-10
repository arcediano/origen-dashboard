import { describe, expect, it } from 'vitest';
import { buildVisibilityChecklist } from '@/lib/profile/visibility';
import type { ProducerProfileData } from '@/lib/api/producers';

const full = {
  fiscal: null,
  location: { foundedYear: 1990 },
  story: { tagline: 'Queso de cabra desde 1990', description: 'Somos una familia de pastores que elabora queso con leche cruda de nuestras cabras, siguiendo la receta de mi abuelo.', values: ['Artesanal', 'Familiar', 'Km 0'] },
  visual: { bannerUrl: 'https://x/b.jpg', logoUrl: 'https://x/l.png' },
} as unknown as ProducerProfileData;

describe('buildVisibilityChecklist', () => {
  it('sin perfil: nada hecho y no puede salir en «Historias»', () => {
    const c = buildVisibilityChecklist(null);
    expect(c.doneCount).toBe(0);
    expect(c.storiesReady).toBe(false);
    expect(c.missingForStories.map((i) => i.id)).toEqual(['banner', 'tagline']);
  });
  it('cabecera + frase bastan para poder salir en «Historias»', () => {
    const c = buildVisibilityChecklist({ visual: { bannerUrl: 'https://x/b.jpg' }, story: { tagline: 'Frase' } } as unknown as ProducerProfileData);
    expect(c.storiesReady).toBe(true);
    expect(c.items.find((i) => i.id === 'values')?.done).toBe(false);
  });
  it('perfil completo: todo hecho', () => {
    const c = buildVisibilityChecklist(full);
    expect(c.storiesReady).toBe(true);
    expect(c.doneCount).toBe(c.items.length);
  });
  it('valores: hacen falta 3 para darse por completos; se ignoran los vacíos', () => {
    const two = buildVisibilityChecklist({ ...full, story: { ...full.story, values: ['A', ' ', 'B'] } } as ProducerProfileData);
    expect(two.items.find((i) => i.id === 'values')?.done).toBe(false);
  });
  it('historia corta no cuenta', () => {
    const c = buildVisibilityChecklist({ ...full, story: { ...full.story, description: 'Hola' } } as ProducerProfileData);
    expect(c.items.find((i) => i.id === 'story')?.done).toBe(false);
  });
});
