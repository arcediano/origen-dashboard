import { describe, expect, it, vi } from 'vitest';
import { dataUrlToFile } from '@/lib/profile/data-url';

describe('dataUrlToFile', () => {
  it('convierte una imagen en base64 en un File con su tipo y sus bytes, sin usar fetch', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const file = dataUrlToFile('data:image/jpeg;base64,QUJD', 'cabecera-ia.jpg');
    expect(file).toBeInstanceOf(File);
    expect(file.name).toBe('cabecera-ia.jpg');
    expect(file.type).toBe('image/jpeg');
    expect(file.size).toBe(3);
    expect(await file.text()).toBe('ABC');
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('acepta parámetros extra y datos sin base64', async () => {
    expect((await dataUrlToFile('data:image/png;charset=utf-8;base64,QUJD', 'a.png').text())).toBe('ABC');
    expect(await dataUrlToFile('data:text/plain,hola%20mundo', 'a.txt').text()).toBe('hola mundo');
  });

  it('una cadena que no es data URL falla con un mensaje claro', () => {
    expect(() => dataUrlToFile('https://x/y.jpg', 'a.jpg')).toThrow('formato válido');
  });
});
