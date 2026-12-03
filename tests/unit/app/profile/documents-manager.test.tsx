import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

const api = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/dashboard/profile/verification', redirect: vi.fn() }));
vi.mock('@/lib/api/onboarding', () => ({ loadOnboardingData: api.load, updateProducerDocument: vi.fn(), updateProducerCertification: vi.fn() }));
vi.mock('@/lib/api/media', () => ({ uploadFile: vi.fn() }));

import { DocumentsManager } from '@/app/dashboard/profile/verification/DocumentsManager';
import { getDashboardBreadcrumbs } from '@/constants/sidebar';

const doc = (type: string, over: Record<string, unknown> = {}) => ({
  type, status: 'VERIFIED', documentKey: `producers/P-1/documents/${type.toLowerCase()}/a.pdf`, documentUrl: null,
  documentKeyBack: null, documentUrlBack: null, verifiedAt: '2026-12-03T10:00:00.000Z', expiresAt: '2027-08-19T00:00:00.000Z',
  rejectedReason: null, pendingDocumentKey: null, pendingExpiresAt: null, ...over,
});

describe('Documentación del productor (dentro de «Documentación y verificación»)', () => {
  beforeEach(() => {
    api.load.mockReset();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ downloadUrl: 'https://s/x' }) })));
  });

  it('separa «Para poder vender» (CIF/NIF + el contenido extra) de lo opcional', async () => {
    api.load.mockResolvedValue({ data: { documents: [doc('CIF')], certifications: [] } });
    render(<DocumentsManager requiredSlot={<div data-testid="slot-registro">registro sanitario</div>} />);
    const required = await screen.findByRole('region', { name: /Para poder vender/ });
    expect(within(required).getByText('Obligatorio')).toBeInTheDocument();
    expect(within(required).getByText('CIF / NIF')).toBeInTheDocument();
    expect(within(required).getByTestId('slot-registro')).toBeInTheDocument();
    expect(within(required).queryByText('Seguro de Responsabilidad Civil')).not.toBeInTheDocument();

    const optional = screen.getByRole('region', { name: /Seguro y formación/ });
    expect(within(optional).getByText('Opcional')).toBeInTheDocument();
    expect(within(optional).getByText('Seguro de Responsabilidad Civil')).toBeInTheDocument();
    expect(within(optional).getByText('Formación en manipulación de alimentos')).toBeInTheDocument();
    expect(within(optional).queryByText('CIF / NIF')).not.toBeInTheDocument();
    expect(required).toHaveAttribute('id', 'documentos-obligatorios');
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
    render(<DocumentsManager />);
    expect(await screen.findByText('La póliza está caducada')).toBeInTheDocument();
    expect(screen.getByText('Falta el número de operador')).toBeInTheDocument();
  });

  it('sin CIF avisa de que sin él la tienda no es visible', async () => {
    api.load.mockResolvedValue({ data: { documents: [], certifications: [] } });
    render(<DocumentsManager />);
    expect(await screen.findByText('CIF/NIF obligatorio')).toBeInTheDocument();
    expect(screen.getByText(/no son visibles para los compradores/)).toBeInTheDocument();
  });
});

describe('Navegación', () => {
  it('la miga de Documentación y verificación sale en español', () => {
    expect(getDashboardBreadcrumbs('/dashboard/profile/verification').map((c) => c.label)).toContain('Documentación');
  });
});
