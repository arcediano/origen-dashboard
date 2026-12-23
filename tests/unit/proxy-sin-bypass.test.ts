import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

describe('src/proxy.ts — sin atajos de pruebas', () => {
  it('no contiene ningún bypass de autenticación por variable de entorno (arnés de pruebas)', () => {
    const src = readFileSync(join(process.cwd(), 'src/proxy.ts'), 'utf8');
    expect(src).not.toMatch(/HARNESS_NOAUTH/);
  });
});
