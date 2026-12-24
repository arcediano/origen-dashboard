import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Un Server Component no puede pasar funciones ni componentes (`linkComponent`, `onClick`, `formatDate`, `icon={Foo}`…)
 * a un Client Component: Next lo rechaza al serializar y la pantalla responde 500 («Functions cannot be passed directly
 * to Client Components»; incidente de la web 2026-12-23). Estas props deben vivir en un envoltorio con `'use client'`.
 */
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.isDirectory()) return walk(full);
    return /\.tsx$/.test(e.name) && !/\.test\.tsx$/.test(e.name) ? [full] : [];
  });
}

const isClient = (src: string) => /^\s*(\/\*[\s\S]*?\*\/\s*|\/\/.*\n\s*)*['"]use client['"]/.test(src);

describe('Server Components sin funciones hacia componentes de cliente', () => {
  const files = walk(join(process.cwd(), 'src'));

  it('todo archivo que usa linkComponent={…} es un Client Component', () => {
    const offenders = files.filter((f) => {
      const src = readFileSync(f, 'utf8');
      return /linkComponent=\{/.test(src) && !isClient(src);
    });
    expect(offenders).toEqual([]);
  });

  it('las páginas y layouts de servidor no pasan funciones ni componentes como props', () => {
    const FN_PROP = /\b(on[A-Z]\w*|render\w*|format\w*|accessor|icon|Icon|badgeIcon|component)=\{\s*(\(|async\b|function\b|[A-Za-z_.]+\s*\})/;
    const offenders = files
      .filter((f) => /[\\/](page|layout|template|not-found|error)\.tsx$/.test(f))
      .filter((f) => !isClient(readFileSync(f, 'utf8')))
      .filter((f) => readFileSync(f, 'utf8').split('\n').some((l) => !/^\s*(\/\/|\*)/.test(l) && FN_PROP.test(l)));
    expect(offenders).toEqual([]);
  });
});
