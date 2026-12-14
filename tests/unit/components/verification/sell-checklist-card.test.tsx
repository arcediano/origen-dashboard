import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

const api = vi.hoisted(() => ({ verification: vi.fn(), readiness: { current: null as unknown } }));
vi.mock('@/lib/api/onboarding', () => ({ getMyVerification: api.verification }));
vi.mock('@/lib/api/producers', () => ({ getProducerProfile: vi.fn().mockResolvedValue({ data: null }) }));
vi.mock('@/contexts/ReadinessContext', () => ({ useReadiness: () => ({ readiness: api.readiness.current, isLoading: false, refetch: vi.fn() }), ReadinessProvider: ({ children }: any) => <>{children}</> }));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));

import { SellChecklistCard } from '@/components/features/verification/SellChecklistCard';
import { OnboardingDone } from '@/components/features/onboarding/components/OnboardingDone';

const verification = (over: Record<string, unknown> = {}) => ({
  status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID', statusReason: null, verifiedAt: null,
  foodRegistry: { status: 'NOT_PROVIDED', type: null, number: null, note: null, reason: null }, timeline: [],
  activity: { profile: null, requirements: [], notices: [], localDeliveryOnly: false, missingRegistrations: [], registrations: [] },
  declaration: { accepted: false },
  ...over,
});
const readiness = (over: Record<string, unknown> = {}) => ({
  canSubmitProducts: false, blockers: [], payment: { status: 'NOT_CONNECTED', requirementsDue: [], deadline: null }, ...over,
});

describe('«Qué te falta para vender»', () => {
  beforeEach(() => {
    api.verification.mockReset();
    api.readiness.current = readiness();
  });

  it('lista solo lo obligatorio, con enlace directo a cada paso, y nunca pide DNI/NIF', async () => {
    api.verification.mockResolvedValue(verification());
    render(<SellChecklistCard />);
    const card = await screen.findByTestId('sell-checklist');
    expect(within(card).getByText('Cuéntanos qué vendes')).toBeInTheDocument();
    expect(within(card).getByText('Certificado de situación censal')).toBeInTheDocument();
    expect(within(card).getByText('Declaración responsable')).toBeInTheDocument();
    expect(within(card).getByText('Cuenta de cobro (Stripe)')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /Cuéntanos qué vendes: Indicar/ })).toHaveAttribute('href', '/dashboard/profile/verification#activity');
    expect(within(card).getByRole('link', { name: /cobro \(Stripe\): Conectar/ })).toHaveAttribute('href', '/dashboard/account/cobro');
    expect(card.innerHTML).toContain('no hace falta subir tu DNI ni tu NIF');
    expect(within(card).queryByText(/Documento CIF/i)).not.toBeInTheDocument();
  });

  it('con todo enviado dice que solo falta la revisión de Origen', async () => {
    api.readiness.current = readiness({ payment: { status: 'OK', requirementsDue: [], deadline: null } });
    api.verification.mockResolvedValue(verification({
      declaration: { accepted: true },
      activity: {
        profile: { activities: ['CULTIVO'], premises: null, sellsToBusinesses: false, declaredAt: '2026-12-13' },
        requirements: [{ kind: 'DOCUMENT', code: 'DOC_CENSAL', documentType: 'CENSAL_AEAT', status: 'PENDING' }],
        notices: [], localDeliveryOnly: false, missingRegistrations: [], registrations: [],
      },
    }));
    render(<SellChecklistCard />);
    const card = await screen.findByTestId('sell-checklist');
    expect(card.innerHTML).toMatch(/Todo enviado/);
    expect(card).toHaveTextContent(/24-48 h laborables/);
  });

  it('en la home se oculta cuando la tienda ya es visible', async () => {
    api.readiness.current = readiness({ canSubmitProducts: true });
    api.verification.mockResolvedValue(verification());
    const { container } = render(<SellChecklistCard hideWhenVisible />);
    await new Promise((r) => setTimeout(r, 0));
    expect(container.querySelector('[data-testid="sell-checklist"]')).toBeNull();
  });

  it('la pantalla final del alta enseña la lista y dice que los documentos se piden en el panel', async () => {
    api.verification.mockResolvedValue(verification());
    render(<OnboardingDone businessName="Huerta" />);
    expect(await screen.findByText('¡Bien hecho, Huerta!')).toBeInTheDocument();
    expect(await screen.findByTestId('sell-checklist')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a mi panel' })).toHaveAttribute('href', '/dashboard');
  });
});
