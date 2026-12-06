import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

/**
 * Contrato de los diálogos: `DialogHeader` de la librería es fijo y opaco y tapa el botón de cerrar de `DialogContent`, así que
 * un diálogo con esa cabecera se quedaba sin «×» visible. Todos usan `DialogHeaderWithClose` y desactivan el botón tapado.
 */
const ROOT = join(__dirname, '..', '..', '..', 'src');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : full.endsWith('.tsx') ? [full] : [];
  });
}

const files = walk(ROOT).filter((f) => !f.endsWith('DialogHeaderWithClose.tsx'));

describe('diálogos con «×» visible', () => {
  it('ningún diálogo usa el DialogHeader de la librería directamente', () => {
    const offenders = files.filter((f) => /<DialogHeader[\s>]/.test(readFileSync(f, 'utf8')));
    expect(offenders.map((f) => f.replace(ROOT, 'src'))).toEqual([]);
  });

  it('todo DialogContent que lleva DialogHeaderWithClose desactiva el botón de la librería (no queda uno oculto duplicado)', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      if (!source.includes('<DialogHeaderWithClose')) continue;
      const opens = source.match(/<DialogContent[\s>][^>]*?>/gs) ?? [];
      for (const tag of opens) if (!tag.includes('showCloseButton={false}')) offenders.push(`${file.replace(ROOT, 'src')}: ${tag.slice(0, 60)}`);
    }
    expect(offenders).toEqual([]);
  });
});
