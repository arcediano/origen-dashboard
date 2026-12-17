/**
 * @file products-nutritional-exemption.api.test.ts
 * @description Regresión: la exención nutricional («Este producto es agua») debe viajar al backend
 * (PUT y POST) y volver mapeada en la respuesta. Antes ni se enviaba ni se mapeaba: el productor
 * marcaba la casilla pero el backend seguía pidiendo ingredientes y bloqueaba el envío a revisión.
 */
import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { updateProduct } from '@/lib/api/products';
import { mapApiProductToProduct } from '@/lib/api/products-mapper';
import { buildProduct } from '../../factories/product.factory';
import { TEST_API_BASE } from '../../mocks/api-base';

describe('exención nutricional en la API de productos', () => {
  it('PUT envía nutritionalExemption (WATER y null para desmarcar)', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.put(`${TEST_API_BASE}/products/:id`, async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ success: true, data: buildProduct({ id: 1 }) });
      }),
    );
    await updateProduct('1', { nutritionalExemption: 'WATER' });
    await updateProduct('1', { nutritionalExemption: null });
    expect(bodies[0].nutritionalExemption).toBe('WATER');
    expect(bodies[1].nutritionalExemption).toBeNull();
  });

  it('el mapeador devuelve la exención del backend (y null si no viene)', () => {
    const base = { id: 'p1', name: 'Agua' } as Parameters<typeof mapApiProductToProduct>[0];
    expect(mapApiProductToProduct({ ...base, nutritionalExemption: 'WATER' }).nutritionalExemption).toBe('WATER');
    expect(mapApiProductToProduct(base).nutritionalExemption).toBeNull();
  });
});
