import { describe, it, expect } from 'vitest';
import { safeHttpsUrl } from '@/lib/safe-url';

describe('safeHttpsUrl', () => {
  it('acepta https y devuelve la URL normalizada', () => {
    expect(safeHttpsUrl('https://cdn.origen.delivery/a/foto.jpg')).toBe('https://cdn.origen.delivery/a/foto.jpg');
  });
  it.each(['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<script>', 'http://x.com/a.jpg', 'ftp://x.com', '//x.com/a', 'no es url', '', null, undefined])(
    'rechaza %s',
    (v) => {
      expect(safeHttpsUrl(v as never)).toBeNull();
    },
  );
});
