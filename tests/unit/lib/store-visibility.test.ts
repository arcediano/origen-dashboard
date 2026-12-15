import { describe, it, expect } from 'vitest';
import { isSalesAreaLocked, isSalesAreaPath, SALES_AREA_SECTION_IDS } from '@/lib/store-visibility';
import { DASHBOARD_NAV_SECTIONS } from '@/constants/sidebar';

const r = (canSubmitProducts: boolean, producerStatus: string) => ({ canSubmitProducts, producerStatus });

describe('área de ventas bloqueada hasta que la tienda es visible', () => {
  it('bloquea mientras el productor está en el alta o en verificación y la tienda no es visible', () => {
    for (const st of ['APPROVED_ACCESS', 'ONBOARDING_IN_PROGRESS', 'PENDING_VERIFICATION']) expect(isSalesAreaLocked(r(false, st))).toBe(true);
  });
  it('se abre cuando la tienda es visible', () => {
    expect(isSalesAreaLocked(r(true, 'ACTIVE'))).toBe(false);
  });
  it('un productor ya activado (o suspendido) conserva el acceso aunque su tienda se oculte: tiene pedidos y cobros', () => {
    expect(isSalesAreaLocked(r(false, 'ACTIVE'))).toBe(false);
    expect(isSalesAreaLocked(r(false, 'SUSPENDED'))).toBe(false);
  });
  it('sin informe cargado no bloquea (evita parpadeos con datos desconocidos)', () => {
    expect(isSalesAreaLocked(null)).toBe(false);
  });
  it('las rutas de pedidos, disputas, reseñas, descuentos, publicidad y finanzas son del área; el resto no', () => {
    for (const p of ['/dashboard/orders', '/dashboard/orders/123', '/dashboard/disputes', '/dashboard/reviews', '/dashboard/flash-deals', '/dashboard/quantity-offers', '/dashboard/account/advertising/book', '/dashboard/finances', '/dashboard/finances/credits', '/dashboard/finances/billing?tab=sales']) expect(isSalesAreaPath(p)).toBe(true);
    for (const p of ['/dashboard', '/dashboard/products', '/dashboard/profile/verification', '/dashboard/settings/payout-account', '/dashboard/settings/shipping']) expect(isSalesAreaPath(p)).toBe(false);
  });
  it('las secciones ocultas existen en el menú (Ventas, Marketing, Finanzas)', () => {
    for (const id of SALES_AREA_SECTION_IDS) expect(DASHBOARD_NAV_SECTIONS.some((s) => s.id === id)).toBe(true);
  });
});
