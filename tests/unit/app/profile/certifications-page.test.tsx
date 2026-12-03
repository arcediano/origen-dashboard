import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const api = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/dashboard/profile/certifications' }));
vi.mock('@/lib/api/onboarding', () => ({ loadOnboardingData: api.load, updateProducerDocument: vi.fn(), updateProducerCertification: vi.fn() }));
vi.mock('@/lib/api/media', () => ({ uploadFile: vi.fn() }));
vi.mock('@/app/dashboard/profile/components/ProfileSectionNav', () => ({ ProfileSectionNav: () => <nav data-testid="profile-nav" /> }));
vi.mock('@/app/dashboard/components/PageHeader', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

import CertificationsPage from '@/app/dashboard/profile/certifications/page';

const doc = (type: string, over: Record<string, unknown> = {}) => ({
  type, status: 'VERIFIED', documentKey: `producers/P-1/documents/${type.toLowerCase()}/a.pdf`, documentUrl: null,
  documentKeyBack: null, documentUrlBack: null, verifiedAt: '2026-12-03T10:00:00.000Z', expiresAt: '2027-08-19T00:00:00.000Z',
  rejectedReason: null, pendingDocumentKey: null, pendingExpiresAt: null, ...over,
});

describe('Certificaciones del productor', () => {
  beforeEach(() => {
    api.load.mockReset();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ downloadUrl: 'https://s/x' }) })));
  });

  it('separa lo obligatorio (CIF) de lo recomendado y muestra la navegación del perfil', async () => {
    api.load.mockResolvedValue({ data: { documents: [doc('CIF')], certifications: [] } });
    render(<CertificationsPage />);
    const summary = await screen.findByTestId('cert-summary');
    expect(summary).toHaveTextContent('Obligatorio');
    expect(summary).toHaveTextContent('CIF / NIF');
    expect(summary).toHaveTextContent('0 de 2 verificados');
    expect(summary).toHaveTextContent('Ninguno declarado');
    expect(summary).toHaveTextContent('Tu documentación obligatoria está en orden.');
    expect(screen.getByTestId('profile-nav')).toBeInTheDocument();
  });

  it('enseña el motivo con el que el equipo rechazó un documento y una certificación', async () => {
    api.load.mockResolvedValue({
      data: {
        documents: [doc('CIF'), doc('SEGURO_RC', { status: 'REJECTED', rejectedReason: 'La póliza está caducada' })],
        certifications: [{
          certificationId: 'ecologico', name: 'Ecológico', issuingBody: 'CAE', status: 'REJECTED', documentKey: 'producers/P-1/documents/cert/a.pdf',
          documentUrl: null, verifiedAt: null, expiresAt: null, rejectedReason: 'Falta el número de operador', pendingDocumentKey: null, pendingExpiresAt: null,
        }],
      },
    });
    render(<CertificationsPage />);
    expect(await screen.findByText('La póliza está caducada')).toBeInTheDocument();
    expect(screen.getByText('Falta el número de operador')).toBeInTheDocument();
  });
});

import { getDashboardBreadcrumbs } from '@/constants/sidebar';
describe('Migas del perfil', () => {
  it('Verificación aparece en español', () => {
    expect(getDashboardBreadcrumbs('/dashboard/profile/verification').map((c) => c.label)).toContain('Verificación');
  });
});
