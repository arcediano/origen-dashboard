import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

import DashboardHomePage from '@/app/dashboard/page';

const state = vi.hoisted(() => ({
  readiness: null as unknown,
  onboardingCompleted: true,
  activeCampaigns: 0,
}));

vi.mock('@/lib/api/campaigns', () => ({
  fetchMyCampaigns: async () => ({ status: 200, data: { data: [], total: state.activeCampaigns } }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { firstName: 'Alberto', role: 'PRODUCER', onboardingCompleted: state.onboardingCompleted } }),
}));
vi.mock('@/contexts/ReadinessContext', () => ({
  useReadiness: () => ({ readiness: state.readiness, isLoading: false, refetch: vi.fn() }),
}));
vi.mock('@/app/dashboard/components/footer/DashboardFooter', () => ({ DashboardFooter: () => <footer /> }));
vi.mock('@/components/features/dashboard/hooks', () => ({
  useDashboardStats: () => ({ stats: [], isLoading: false, pendingOrders: 0, totalRevenue: 0 }),
  useRecentOrders: () => ({ orders: [], isLoading: false }),
  useTopProducts: () => ({ products: [], isLoading: false }),
  useProducerProfile: () => ({ producer: { profileCompletenessPercent: 10 }, isLoading: false, error: null }),
}));
vi.mock('@/components/features/dashboard', () => ({
  AlertList: ({ alerts }: { alerts: { id: string; title: string; description: string; action?: { href: string } }[] }) => (
    <section data-testid="alerts-section">
      {alerts.map((a) => (
        <article key={a.id} data-testid={`alert-${a.id}`}>
          <h2>{a.title}</h2>
          <p>{a.description}</p>
          {a.action && <a href={a.action.href}>acción</a>}
        </article>
      ))}
    </section>
  ),
  DashboardShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
  StatsGrid: () => <section />,
  SalesChart: () => <section />,
  VisitsChart: () => <section />,
  OrdersSummary: () => <section />,
  TopProducts: () => <section />,
  WelcomeHeader: () => <h1>Hola</h1>,
}));

const report = (over: Record<string, unknown>) => ({
  canSubmitProducts: false,
  producerStatus: 'ACTIVE',
  payment: { status: 'NOT_STARTED', requirementsDue: [] },
  blockers: [],
  ...over,
});

describe('Home del dashboard: visibilidad del perfil', () => {
  beforeEach(() => {
    state.readiness = null;
    state.onboardingCompleted = true;
    state.activeCampaigns = 0;
  });

  it('si hay campañas activas, la alerta avisa de que la publicidad tampoco se muestra', async () => {
    state.activeCampaigns = 2;
    state.readiness = report({ blockers: ['DOCUMENT_MISSING:CIF'] });
    render(<DashboardHomePage />);
    await waitFor(() =>
      expect(screen.getByTestId('alert-profile-not-visible')).toHaveTextContent('Tus 2 campañas de publicidad activas tampoco se muestran'),
    );
    expect(screen.getByTestId('alert-profile-not-visible').querySelector('a')).toHaveAttribute('href', '/dashboard/profile/certifications');
  });

  it('si el perfil no es visible, muestra la alerta con los motivos y el enlace para resolverlo', async () => {
    state.readiness = report({ blockers: ['MISSING_LOGO'] });
    render(<DashboardHomePage />);
    const alert = await screen.findByTestId('alert-profile-not-visible');
    expect(alert).toHaveTextContent('Tu perfil no es visible para los compradores');
    expect(alert).toHaveTextContent('Sube el logo de tu negocio');
    expect(alert.querySelector('a')).toHaveAttribute('href', '/dashboard/profile/business');
  });

  it('si el perfil es visible, no hay alerta de visibilidad', async () => {
    state.readiness = report({ canSubmitProducts: true });
    render(<DashboardHomePage />);
    await waitFor(() => expect(screen.getByText('Hola')).toBeTruthy());
    expect(screen.queryByTestId('alert-profile-not-visible')).toBeNull();
  });

  it('la home ya no ofrece completar el perfil con IA', async () => {
    state.readiness = report({ blockers: ['MISSING_LOGO'] });
    render(<DashboardHomePage />);
    await screen.findByTestId('alert-profile-not-visible');
    expect(screen.queryByText(/Mejorar con IA|Redactar mi perfil con IA|perfil comercial está al/)).toBeNull();
  });

  it('durante el alta (onboarding sin completar) no se duplica el aviso: ya hay un banner de progreso', async () => {
    state.onboardingCompleted = false;
    state.readiness = report({ blockers: ['MISSING_LOGO'] });
    render(<DashboardHomePage />);
    await waitFor(() => expect(screen.getByText('Hola')).toBeTruthy());
    expect(screen.queryByTestId('alert-profile-not-visible')).toBeNull();
  });
});
