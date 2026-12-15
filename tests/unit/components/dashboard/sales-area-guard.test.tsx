import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const state = vi.hoisted(() => ({ path: '/dashboard/orders', readiness: null as unknown, isLoading: false }));
vi.mock('next/navigation', () => ({ usePathname: () => state.path }));
vi.mock('@/contexts/ReadinessContext', () => ({ useReadiness: () => ({ readiness: state.readiness, isLoading: state.isLoading }) }));
vi.mock('@/components/features/dashboard/components/SalesAreaLocked', () => ({ SalesAreaLocked: () => <div data-testid="locked" /> }));

import { SalesAreaGuard } from '@/components/features/dashboard/components/SalesAreaGuard';

const renderGuard = () => render(<SalesAreaGuard><div data-testid="page" /></SalesAreaGuard>);

describe('SalesAreaGuard', () => {
  beforeEach(() => { state.path = '/dashboard/orders'; state.isLoading = false; state.readiness = { canSubmitProducts: false, producerStatus: 'PENDING_VERIFICATION' }; });

  it('sustituye Pedidos por el aviso mientras la tienda no es visible', () => {
    renderGuard();
    expect(screen.getByTestId('locked')).toBeInTheDocument();
    expect(screen.queryByTestId('page')).not.toBeInTheDocument();
  });
  it('deja pasar las páginas que no son del área (p. ej. Productos)', () => {
    state.path = '/dashboard/products';
    renderGuard();
    expect(screen.getByTestId('page')).toBeInTheDocument();
  });
  it('deja pasar cuando la tienda es visible', () => {
    state.readiness = { canSubmitProducts: true, producerStatus: 'ACTIVE' };
    renderGuard();
    expect(screen.getByTestId('page')).toBeInTheDocument();
  });
  it('mientras se conoce el estado no pinta la página del área', () => {
    state.readiness = null; state.isLoading = true;
    renderGuard();
    expect(screen.queryByTestId('page')).not.toBeInTheDocument();
    expect(screen.queryByTestId('locked')).not.toBeInTheDocument();
  });
});
