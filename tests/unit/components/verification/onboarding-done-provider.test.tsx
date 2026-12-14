import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// Sin mockear ReadinessContext: la pantalla final vive en /onboarding, fuera del layout del panel.
const api = vi.hoisted(() => ({ verification: vi.fn(), readiness: vi.fn() }));
vi.mock('@/lib/api/onboarding', () => ({ getMyVerification: api.verification, getMyReadiness: api.readiness }));
vi.mock('@/lib/api/producers', () => ({ getProducerProfile: vi.fn().mockResolvedValue({ data: null }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { role: 'PRODUCER' } }) }));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));

import { OnboardingDone } from '@/components/features/onboarding/components/OnboardingDone';

describe('OnboardingDone sin proveedor externo', () => {
  it('se renderiza (sin error de contexto) y deja ir al panel', async () => {
    api.verification.mockResolvedValue({
      status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID', statusReason: null, verifiedAt: null,
      foodRegistry: { status: 'NOT_PROVIDED', type: null, number: null, note: null, reason: null }, timeline: [],
      activity: { profile: null, requirements: [], notices: [], localDeliveryOnly: false, missingRegistrations: [], registrations: [] },
      declaration: { accepted: false },
    });
    api.readiness.mockResolvedValue({ canSubmitProducts: false, blockers: [], payment: { status: 'NOT_CONNECTED', requirementsDue: [], deadline: null } });
    render(<OnboardingDone businessName="Huerta" />);
    expect(await screen.findByTestId('sell-checklist')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a mi panel' })).toHaveAttribute('href', '/dashboard');
  });
});
