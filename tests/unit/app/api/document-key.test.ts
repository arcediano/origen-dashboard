// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';

vi.mock('next/server', () => ({ NextRequest: class {}, NextResponse: { json: vi.fn() } }));
vi.mock('next/headers', () => ({ cookies: vi.fn() }));

import { isSafeDocumentKey } from '@/app/api/document-download/route';

describe('isSafeDocumentKey', () => {
  it('acepta claves reales del media-service y las antiguas', () => {
    expect(isSafeDocumentKey('producers/15/documents/cif/2c1c4270-af0a-41be-846f-b2077a96ae10.pdf')).toBe(true);
    expect(isSafeDocumentKey('producers/P-12216920/documents/seguro_rc/a.pdf')).toBe(true);
    expect(isSafeDocumentKey('documents/legacy/a.pdf')).toBe(true);
  });
  it('rechaza traversal y rutas ajenas', () => {
    for (const bad of ['documents/../../etc/passwd', 'producers/1/documents/../../x', 'documents/./a.pdf', 'documents//a.pdf', 'producers/1/other/a.pdf', '../documents/a.pdf', 'documents/a b.pdf']) {
      expect(isSafeDocumentKey(bad)).toBe(false);
    }
  });
});
