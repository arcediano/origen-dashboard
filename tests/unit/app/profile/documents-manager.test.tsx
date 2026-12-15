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

  it('separa «Para poder vender» (pasos que le pasa la página + certificado censal) de lo opcional, y no pide el CIF/NIF', async () => {
    api.load.mockResolvedValue({ data: { documents: [doc('CIF'), doc('CENSAL_AEAT')], certifications: [] } });
    render(
      <DocumentsManager
        requiredBefore={<div data-testid="antes">actividad y registro</div>}
        requiredAfter={<div data-testid="despues">declaración</div>}
      />,
    );
    const required = await screen.findByRole('region', { name: /Para poder vender/ });
    expect(within(required).getByText('Obligatorio')).toBeInTheDocument();
    expect(within(required).getByTestId('antes')).toBeInTheDocument();
    expect(within(required).getByText('Certificado de situación censal')).toBeInTheDocument();
    expect(within(required).getByRole('button', { name: 'Actualizar' })).toBeInTheDocument();
    expect(within(required).getByTestId('despues')).toBeInTheDocument();
    expect(within(required).queryByText('Seguro de Responsabilidad Civil')).not.toBeInTheDocument();
    expect(required).toHaveAttribute('id', 'documentos-obligatorios');
    // Nada de NIF/CIF en ningún sitio, aunque el productor tenga uno registrado.
    expect(screen.queryByText('CIF / NIF')).not.toBeInTheDocument();
    expect(screen.queryByText('CIF/NIF obligatorio')).not.toBeInTheDocument();

    // Sin desplegable: seguro, formación y certificados de calidad se ven directamente
    const optional = document.getElementById('opcionales') as HTMLElement;
    expect(optional.tagName).not.toBe('DETAILS');
    expect(screen.queryByText('Sellos de confianza')).not.toBeInTheDocument();
    expect(within(optional).getAllByText('Opcional').length).toBeGreaterThan(0);
    expect(within(optional).getByText('Seguro de Responsabilidad Civil')).toBeInTheDocument();
    expect(within(optional).getByText('Formación en manipulación de alimentos')).toBeInTheDocument();
  });

  it('enseña el motivo con el que el equipo rechazó un documento y una certificación', async () => {
    api.load.mockResolvedValue({
      data: {
        documents: [doc('SEGURO_RC', { status: 'REJECTED', rejectedReason: 'La póliza está caducada' })],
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
});

describe('Certificados de calidad', () => {
  beforeEach(() => {
    api.load.mockReset();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ downloadUrl: 'https://s/x' }) })));
  });

  it('ofrece subir cualquier certificado del catálogo aunque no se haya declarado antes (el alta ya no los pide)', async () => {
    api.load.mockResolvedValue({ data: { documents: [], certifications: [] } });
    render(<DocumentsManager />);
    const row = await screen.findByTestId('cert-row-ecologico');
    expect(within(row).getByRole('button', { name: /Subir certificado/ })).toBeInTheDocument();
    for (const id of ['comercio_justo', 'denominacion_origen', 'artesania', 'produccion_integrada', 'bienestar_animal', 'agricultura_regenerativa']) {
      expect(screen.getByTestId(`cert-row-${id}`)).toBeInTheDocument();
    }
    expect(screen.queryByText(/Aún no has declarado certificaciones/)).not.toBeInTheDocument();
  });

  it('los certificados ya declarados mantienen su estado y no se duplican', async () => {
    api.load.mockResolvedValue({
      data: {
        documents: [],
        certifications: [{ certificationId: 'ecologico', name: 'Agricultura Ecológica', issuingBody: 'CAAE', status: 'PENDING', documentKey: 'producers/P-1/documents/cert/a.pdf', documentUrl: null, verifiedAt: null, expiresAt: '2027-05-01T00:00:00.000Z', rejectedReason: null, pendingDocumentKey: null, pendingExpiresAt: null }],
      },
    });
    render(<DocumentsManager />);
    expect(await screen.findAllByTestId('cert-row-ecologico')).toHaveLength(1);
    expect(within(screen.getByTestId('cert-row-ecologico')).getByRole('button', { name: 'Actualizar' })).toBeInTheDocument();
    expect(screen.getByText(/Tu certificado está siendo revisado/)).toBeInTheDocument();
  });
});

describe('Certificado censal (el único documento obligatorio)', () => {
  beforeEach(() => {
    api.load.mockReset();
    api.csv.mockReset();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ downloadUrl: 'https://s/x' }) })));
  });

  it('el certificado censal se puede presentar solo con su código CSV y la fecha de emisión', async () => {
    api.load.mockResolvedValue({ data: { documents: [], certifications: [] } });
    api.csv.mockResolvedValue({ success: true });
    render(<DocumentsManager />);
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

  it('al subir el PDF del certificado censal, la fecha de emisión y la zona del archivo comparten fila', async () => {
    api.load.mockResolvedValue({ data: { documents: [], certifications: [] } });
    render(<DocumentsManager />);
    const row = await screen.findByTestId('doc-row-CENSAL_AEAT');
    fireEvent.click(within(row).getByRole('button', { name: /Subir documento/ }));
    const form = await screen.findByTestId('censal-form');
    fireEvent.click(within(form).getByRole('button', { name: 'Subir el archivo PDF' }));
    const fileRow = within(form).getByTestId('censal-file-row');
    expect(fileRow.querySelector('#censal-issued-at')).toBeTruthy();
    fireEvent.change(fileRow.querySelector('#censal-issued-at') as HTMLInputElement, { target: { value: new Date().toISOString().split('T')[0] } });
    expect(within(fileRow).getByRole('button', { name: /Subir archivos/ })).toBeInTheDocument();
  });

  it('una fecha de caducidad anterior a hoy se avisa junto al campo y no deja elegir el archivo (documento y certificado)', async () => {
    api.load.mockResolvedValue({ data: { documents: [], certifications: [] } });
    render(<DocumentsManager />);
    const past = new Date(Date.now() - 3 * 86_400_000);
    const pastIso = `${past.getFullYear()}-${String(past.getMonth() + 1).padStart(2, '0')}-${String(past.getDate()).padStart(2, '0')}`;

    const docRow = await screen.findByTestId('doc-row-SEGURO_RC');
    fireEvent.click(within(docRow).getByRole('button', { name: /Subir documento/ }));
    fireEvent.change(docRow.querySelector('#expires-SEGURO_RC') as HTMLInputElement, { target: { value: pastIso } });
    // Con la librería UX simulada en tests, la prop `error` del campo llega como atributo.
    expect(docRow.querySelector('#expires-SEGURO_RC')).toHaveAttribute('error', expect.stringMatching(/no puede ser anterior a hoy/));
    expect(within(docRow).getByText(/fecha de caducidad en vigor/)).toBeInTheDocument();

    const certRow = await screen.findByTestId('cert-row-ecologico');
    fireEvent.click(within(certRow).getByRole('button', { name: /Subir certificado/ }));
    fireEvent.change(certRow.querySelector('#expires-cert-ecologico') as HTMLInputElement, { target: { value: pastIso } });
    expect(certRow.querySelector('#expires-cert-ecologico')).toHaveAttribute('error', expect.stringMatching(/no puede ser anterior a hoy/));
    expect(within(certRow).getByText(/fecha de caducidad en vigor/)).toBeInTheDocument();
  });

  it('si el código CSV se rechaza, el motivo se ve junto al campo (no solo arriba de la página)', async () => {
    api.load.mockResolvedValue({ data: { documents: [], certifications: [] } });
    api.csv.mockRejectedValue(new Error('El código CSV no es válido: son entre 12 y 20 letras y números, tal como aparece en el certificado.'));
    render(<DocumentsManager />);
    const row = await screen.findByTestId('doc-row-CENSAL_AEAT');
    fireEvent.click(within(row).getByRole('button', { name: /Subir documento/ }));
    const form = await screen.findByTestId('censal-form');
    const today = new Date().toISOString().split('T')[0];
    fireEvent.change((form.querySelector('#censal-issued-at') ?? form.querySelector('input[type="date"]')) as HTMLInputElement, { target: { value: today } });
    fireEvent.change(within(form).getByLabelText(/Código seguro de verificación/), { target: { value: 'ABC' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Enviar código' }));
    // Con la librería UX simulada en tests, la prop `error` del campo llega como atributo.
    // El formulario sigue abierto y el motivo aparece junto al campo.
    expect(await screen.findByRole('alert')).toHaveTextContent(/El código CSV no es válido/);
    expect(screen.getByTestId('censal-form')).toBeInTheDocument();
    expect(screen.getByLabelText(/Código seguro de verificación/)).toHaveValue('ABC');
  });

  it('un certificado presentado solo con CSV se ve como presentado, con su código y sin botón «Ver»', async () => {
    api.load.mockResolvedValue({
      data: {
        documents: [doc('CENSAL_AEAT', { status: 'PENDING', documentKey: null, verifiedAt: null, verificationCode: 'ABCD1234EFGH5678', issuedAt: '2026-12-10T00:00:00.000Z', expiresAt: '2027-12-10T00:00:00.000Z' })],
        certifications: [],
      },
    });
    render(<DocumentsManager />);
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
    render(<DocumentsManager />);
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
