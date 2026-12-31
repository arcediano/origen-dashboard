import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/onboarding', () => ({ getMyVerification: api.get }));
vi.mock('@/contexts/ReadinessContext', () => ({ useReadiness: () => ({ readiness: null }) }));
vi.mock('@/app/dashboard/components/PageHeader', () => ({ PageHeader: () => <div /> }));
vi.mock('@/app/dashboard/profile/components/ProfileSectionNav', () => ({ ProfileSectionNav: () => <div /> }));
vi.mock('@/app/dashboard/profile/verification/ActivitySection', () => ({ ActivitySection: () => <div data-testid="sec-activity" /> }));
vi.mock('@/app/dashboard/profile/verification/DeclarationSection', () => ({ DeclarationSection: () => <div data-testid="sec-declaration" /> }));
vi.mock('@/app/dashboard/profile/verification/RegistrationsPanel', () => ({ RegistrationsPanel: () => <div data-testid="sec-registros" /> }));
vi.mock('@/app/dashboard/profile/verification/DocumentsManager', () => ({
  DocumentsManager: ({ requiredBefore, requiredAfter, showCensal }: any) => (
    <div>
      {requiredBefore}
      {showCensal && <div data-testid="sec-censal" />}
      {requiredAfter}
    </div>
  ),
}));
vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));

import VerificationPage from '@/app/dashboard/profile/verification/page';

const base = {
  status: 'IDENTITY_PENDING', taxIdStatus: 'NIF_VALID', statusReason: null, verifiedAt: null,
  foodRegistry: { status: 'NOT_PROVIDED', type: null, number: null, note: null, reason: null }, timeline: [],
  declaration: { accepted: false },
};

describe('Documentación y verificación — un paso cada vez', () => {
  beforeEach(() => {
    window.location.hash = '';
    api.get.mockReset();
  });

  it('sin actividad declarada solo se ve el paso de actividad y los demás quedan fuera', async () => {
    api.get.mockResolvedValue({ ...base, activity: { profile: null, requirements: [], notices: [], localDeliveryOnly: false, missingRegistrations: [], registrations: [] } });
    render(<VerificationPage />);
    expect(await screen.findByTestId('sec-activity')).toBeInTheDocument();
    expect(screen.queryByTestId('sec-censal')).not.toBeInTheDocument();
    expect(screen.queryByTestId('sec-declaration')).not.toBeInTheDocument();
    expect(screen.getByTestId('verification-step-header')).toHaveTextContent(/Paso 1 de/);
  });

  it('elegir un paso en «Ver todos los pasos» cambia el paso que se enseña', async () => {
    api.get.mockResolvedValue({ ...base, activity: { profile: null, requirements: [], notices: [], localDeliveryOnly: false, missingRegistrations: [], registrations: [] } });
    render(<VerificationPage />);
    await screen.findByTestId('sec-activity');
    fireEvent.click(screen.getByRole('button', { name: /Declaración responsable: Aceptar/ }));
    expect(await screen.findByTestId('sec-declaration')).toBeInTheDocument();
    expect(screen.queryByTestId('sec-activity')).not.toBeInTheDocument();
  });
});
