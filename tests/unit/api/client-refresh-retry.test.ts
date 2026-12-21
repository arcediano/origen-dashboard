/**
 * Hallazgo de la revisión funcional (2026-12-21): tras renovar el token con éxito, si el REINTENTO de la petición
 * falla por otro motivo (400 de validación, 403, 500…), el cliente cerraba la sesión (`session:expired`) y devolvía
 * el error 401 original en vez del error real.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { gatewayClient, GatewayError } from '@/lib/api/client';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  window.lastSessionExpiredTime = 0;
});
afterEach(() => vi.restoreAllMocks());

describe('gatewayClient — reintento tras renovar el token', () => {
  it('si el reintento responde 400, devuelve ese 400 y NO cierra la sesión', async () => {
    const expired = vi.fn();
    window.addEventListener('session:expired', expired);
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(json(401, { message: 'Unauthorized' })) // petición original
        .mockResolvedValueOnce(json(200, {})) // /auth/refresh
        .mockResolvedValueOnce(json(400, { message: 'El precio no es válido' })), // reintento
    );

    await expect(gatewayClient.post('/products', { a: 1 })).rejects.toMatchObject({
      status: 400,
      message: 'El precio no es válido',
    });
    expect(expired).not.toHaveBeenCalled();
    window.removeEventListener('session:expired', expired);
  });

  it('si el refresco falla, sí cierra la sesión con el 401', async () => {
    const expired = vi.fn();
    window.addEventListener('session:expired', expired);
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(json(401, { message: 'Unauthorized' }))
        .mockResolvedValueOnce(json(401, { message: 'refresh caducado' })),
    );
    await expect(gatewayClient.get('/products')).rejects.toBeInstanceOf(GatewayError);
    expect(expired).toHaveBeenCalled();
    window.removeEventListener('session:expired', expired);
  });
});
