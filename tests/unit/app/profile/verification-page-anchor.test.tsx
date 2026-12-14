import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/onboarding', () => ({ getMyVerification: api.get }));
vi.mock('@/contexts/ReadinessContext', () => ({ useReadiness: () => ({ readiness: null }) }));
vi.mock('@/app/dashboard/components/PageHeader', () => ({ PageHeader: () => <div /> }));
vi.mock('@/app/dashboard/profile/components/ProfileSectionNav', () => ({ ProfileSectionNav: () => <div /> }));
vi.mock('@/app/dashboard/profile/verification/ActivitySection', () => ({ ActivitySection: () => <div /> }));
vi.mock('@/app/dashboard/profile/verification/DeclarationSection', () => ({ DeclarationSection: () => <div /> }));
vi.mock('@/app/dashboard/profile/verification/RegistrationsPanel', () => ({ RegistrationsPanel: () => <div /> }));
vi.mock('@/app/dashboard/profile/verification/DocumentsManager', () => ({ DocumentsManager: () => <div id="censal" /> }));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));

import VerificationPage from '@/app/dashboard/profile/verification/page';

describe('Documentación y verificación — ancla de los avisos', () => {
  beforeEach(() => {
    window.location.hash = '#censal';
    Element.prototype.scrollIntoView = vi.fn();
    api.get.mockResolvedValue({
      status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID', statusReason: null, verifiedAt: null,
      foodRegistry: { status: 'NOT_PROVIDED', type: null, number: null, note: null, reason: null }, timeline: [],
      activity: { profile: null, requirements: [], notices: [], localDeliveryOnly: false, missingRegistrations: [], registrations: [] },
      declaration: { accepted: false },
    });
  });

  it('desplaza a la sección indicada en la URL cuando termina de cargar', async () => {
    render(<VerificationPage />);
    await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled(), { timeout: 3000 });
  });
});
