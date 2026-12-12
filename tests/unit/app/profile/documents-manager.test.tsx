import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ load: vi.fn(), csv: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/dashboard/profile/verification', redirect: vi.fn() }));
vi.mock('@/lib/api/onboarding', () => ({ loadOnboardingData: api.load, updateProducerDocument: vi.fn(), updateProducerCertification: vi.fn(), submitCensalByCsv: api.csv }));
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

describe('Documentación con perfil de actividad (alta nueva): menos documentos', () => {
  beforeEach(() => {
    api.load.mockReset();
    api.csv.mockReset();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ downloadUrl: 'https://s/x' }) })));
  });

  it('el NIF/CIF ya no es obligatorio: no sale el aviso rojo y pasa a lo opcional; lo obligatorio es el certificado censal', async () => {
    api.load.mockResolvedValue({ data: { documents: [], certifications: [] } });
    render(<DocumentsManager censalRequired />);
    const required = await screen.findByRole('region', { name: /Para poder vender/ });
    expect(screen.queryByText('CIF/NIF obligatorio')).not.toBeInTheDocument();
    expect(within(required).getByText('Certificado de situación censal')).toBeInTheDocument();
    expect(within(required).queryByText('CIF / NIF')).not.toBeInTheDocument();
    const optional = screen.getByRole('region', { name: /Seguro y formación/ });
    expect(within(optional).getByText('CIF / NIF')).toBeInTheDocument();
    expect(within(optional).getByText(/Opcional · ya no hace falta subirlo/)).toBeInTheDocument();
  });

  it('el certificado censal se puede presentar solo con su código CSV y la fecha de emisión', async () => {
    api.load.mockResolvedValue({ data: { documents: [], certifications: [] } });
    api.csv.mockResolvedValue({ success: true });
    render(<DocumentsManager censalRequired />);
    const row = await screen.findByTestId('doc-row-CENSAL_AEAT');
    fireEvent.click(within(row).getByRole('button', { name: /Subir documento/ }));
    const form = await screen.findByTestId('censal-form');
    const send = within(form).getByRole('button', { name: 'Enviar código' });
    expect(send).toBeDisabled();
    const today = new Date().toISOString().split('T')[0];
    const issued = (form.querySelector('#censal-issued-at') ?? form.querySelector('input[type="date"]')) as HTMLInputElement;
    expect(issued).toBeTruthy();
    fireEvent.change(issued, { target: { value: today } });
    fireEvent.change(within(form).getByLabelText(/Código seguro de verificación/), { target: { value: 'ABCD1234EFGH5678' } });
    expect(send).toBeEnabled();
    fireEvent.click(send);
    await waitFor(() => expect(api.csv).toHaveBeenCalledWith('ABCD1234EFGH5678', today));
  });

  it('un certificado presentado solo con CSV se ve como presentado, con su código y sin botón «Ver»', async () => {
    api.load.mockResolvedValue({
      data: {
        documents: [doc('CENSAL_AEAT', { status: 'PENDING', documentKey: null, verifiedAt: null, verificationCode: 'ABCD1234EFGH5678', issuedAt: '2026-12-10T00:00:00.000Z', expiresAt: '2027-12-10T00:00:00.000Z' })],
        certifications: [],
      },
    });
    render(<DocumentsManager censalRequired />);
    const row = await screen.findByTestId('doc-row-CENSAL_AEAT');
    expect(within(row).getByText(/Código CSV: ABCD1234EFGH5678/)).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Ver documento/ })).not.toBeInTheDocument();
    expect(within(row).getByText(/Documento en revisión/)).toBeInTheDocument();
  });

  it('un documento vencido dentro de la cortesía avisa de que el perfil sigue visible unos días', async () => {
    const day = 86_400_000;
    api.load.mockResolvedValue({
      data: {
        documents: [doc('CENSAL_AEAT', { expiresAt: new Date(Date.now() - 3 * day).toISOString(), graceEndsAt: new Date(Date.now() + 12 * day).toISOString() })],
        certifications: [],
      },
    });
    render(<DocumentsManager censalRequired />);
    const row = await screen.findByTestId('doc-row-CENSAL_AEAT');
    expect(within(row).getByText('Vencido · renuévalo')).toBeInTheDocument();
    expect(within(row).getByText(/Tu perfil sigue visible hasta el/)).toBeInTheDocument();
  });
});

describe('Navegación', () => {
  it('la miga de Documentación y verificación sale en español', () => {
    expect(getDashboardBreadcrumbs('/dashboard/profile/verification').map((c) => c.label)).toContain('Documentación');
  });
});
