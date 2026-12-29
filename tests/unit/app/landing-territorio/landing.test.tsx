import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('framer-motion', () => ({
  motion: new Proxy({}, { get: () => ({ children, initial: _i, whileInView: _w, viewport: _v, transition: _t, ...rest }: any) => <div {...rest}>{children}</div> }),
  useReducedMotion: () => false,
}));

vi.mock('@arcediano/ux-library', async (orig) => (await import('../../../helpers/native-select-mock')).withNativeSelect(await orig<Record<string, unknown>>()));

import SierraDelRinconPage, { metadata } from '@/app/sierra-del-rincon/page';
import CantabriaPage, { metadata as cantabriaMetadata } from '@/app/cantabria/page';
import { SIERRA_DEL_RINCON, CANTABRIA, whatsappUrl } from '@/components/features/landing-territorio/config';
import { validateLead } from '@/components/features/landing-territorio/TerritoryLeadForm';

const WHATSAPP_URL = whatsappUrl(SIERRA_DEL_RINCON);

const postMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', async (orig) => ({
  ...(await orig<typeof import('@/lib/api/client')>()),
  gatewayClient: { post: postMock },
}));

async function pickPueblo(user: ReturnType<typeof userEvent.setup>, option: string) {
  await user.selectOptions(screen.getByLabelText(/Pueblo/), option);
}

describe('Landing /sierra-del-rincon', () => {
  it('enlaza a WhatsApp con el teléfono de contacto y un mensaje ya escrito', () => {
    render(<SierraDelRinconPage />);
    const hero = screen.getByTestId('hero-whatsapp');
    expect(hero).toHaveAttribute('href', WHATSAPP_URL);
    expect(WHATSAPP_URL).toMatch(/^https:\/\/wa\.me\/34658603506\?text=/);
    expect(decodeURIComponent(WHATSAPP_URL)).toMatch(/Sierra del Rincón/);
    expect(hero).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(screen.getByTestId('contact-whatsapp')).toHaveAttribute('href', WHATSAPP_URL);
    expect(screen.getByTestId('float-whatsapp')).toHaveAttribute('href', WHATSAPP_URL);
    // Burbuja fija visible en todos los tamaños de pantalla (sin `hidden`/`lg:hidden`).
    expect(screen.getByTestId('float-whatsapp').className).toContain('fixed');
    expect(screen.getByTestId('float-whatsapp').className).not.toMatch(/(^|\s)(lg:|sm:|md:)?hidden(\s|$)/);
  });

  it('no tiene ningún enlace al alta (/auth/register) ni al login', () => {
    const { container } = render(<SierraDelRinconPage />);
    const hrefs = Array.from(container.querySelectorAll('a[href]')).map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.filter((h) => /auth\/(register|login)/.test(h))).toEqual([]);
    expect(screen.queryByTestId('contact-register')).toBeNull();
    expect(screen.queryByText(/abrir mi tienda yo mismo/i)).toBeNull();
    expect(screen.getByTestId('hero-contact')).toHaveAttribute('href', '#contacto');
  });

  it('tiene una sola cabecera principal y las secciones clave', () => {
    render(<SierraDelRinconPage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const t of [/Produc[ií]s muy bien/, /Cinco pasos/, /Tu producto, tal y como lo ver/, /Todo lo necesario para vender/, /Paso a paso/, /Lo que suelen preguntarme/, /Hablemos/]) {
      expect(screen.getByRole('heading', { name: t })).toBeInTheDocument();
    }
  });

  it('no promete cifras de ventas y dice que el alta es gratuita', () => {
    render(<SierraDelRinconPage />);
    expect(screen.getByText(/No te voy a prometer cifras/)).toBeInTheDocument();
    expect(screen.getAllByText(/Alta gratuita/).length).toBeGreaterThan(0);
  });

  it('define título y descripción para buscadores', () => {
    expect(String(metadata.title)).toMatch(/Sierra del Rincón/);
    expect(String(metadata.description)).toMatch(/WhatsApp/);
  });
});

describe('Formulario de contacto de la landing', () => {
  const fill = async (over: { consent?: boolean; website?: string } = {}) => {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Tu nombre'), 'Ana Pérez');
    await user.type(screen.getByLabelText('Teléfono'), '658 60 35 06');
    await pickPueblo(user, 'La Hiruela');
    await user.type(screen.getByLabelText('¿Qué produces?'), 'Miel y queso de cabra');
    if (over.website) await user.type(document.getElementById('lead-website') as HTMLInputElement, over.website);
    if (over.consent !== false) await user.click(screen.getByRole('checkbox'));
    return user;
  };

  it('valida los obligatorios y exige el consentimiento antes de enviar', async () => {
    postMock.mockReset();
    render(<SierraDelRinconPage />);
    await userEvent.click(screen.getByTestId('lead-submit'));
    expect(await screen.findByText('Dinos tu nombre')).toBeInTheDocument();
    expect(screen.getByText(/teléfono válido/)).toBeInTheDocument();
    expect(screen.getByText('Cuéntame qué produces')).toBeInTheDocument();
    expect(screen.getByText('Necesito tu permiso para contactarte')).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
  });

  it('envía solo los datos de contacto a /producers/leads con el origen de la landing y confirma', async () => {
    postMock.mockReset().mockResolvedValue({ success: true });
    render(<SierraDelRinconPage />);
    const user = await fill();
    await user.click(screen.getByTestId('lead-submit'));
    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    expect(postMock.mock.calls[0][0]).toBe('/producers/leads');
    expect(postMock.mock.calls[0][1]).toEqual({
      name: 'Ana Pérez',
      phone: '658 60 35 06',
      email: undefined,
      municipality: 'La Hiruela',
      produces: 'Miel y queso de cabra',
      source: 'sierra-del-rincon',
      consent: true,
      website: '',
    });
    expect(await screen.findByTestId('lead-sent')).toHaveTextContent('Ya tengo tus datos');
  });

  it('si falla el envío avisa y conserva lo escrito para reintentar', async () => {
    postMock.mockReset().mockRejectedValue(new Error('red'));
    render(<SierraDelRinconPage />);
    const user = await fill();
    await user.click(screen.getByTestId('lead-submit'));
    expect(await screen.findByTestId('lead-error')).toHaveTextContent('No hemos podido enviar tus datos');
    expect(screen.getByLabelText('Tu nombre')).toHaveValue('Ana Pérez');
  });

  it('al elegir «Otro pueblo» aparece un campo para escribir su nombre, es obligatorio y es lo que se envía', async () => {
    postMock.mockReset().mockResolvedValue({ success: true });
    render(<SierraDelRinconPage />);
    expect(screen.queryByLabelText('¿Cuál es tu pueblo?')).toBeNull();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Tu nombre'), 'Ana Pérez');
    await user.type(screen.getByLabelText('Teléfono'), '658 60 35 06');
    await user.type(screen.getByLabelText('¿Qué produces?'), 'Miel');
    await user.click(screen.getByRole('checkbox'));
    await pickPueblo(user, 'Otro pueblo');
    // Sin escribir el nombre no se envía.
    await user.click(screen.getByTestId('lead-submit'));
    expect(await screen.findByText('Escribe el nombre de tu pueblo')).toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('¿Cuál es tu pueblo?'), 'Cabanillas de la Sierra');
    await user.click(screen.getByTestId('lead-submit'));
    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    expect(postMock.mock.calls[0][1].municipality).toBe('Cabanillas de la Sierra');
    // Al volver a un pueblo de la lista el campo desaparece.
  });

  it('al cambiar de «Otro pueblo» a uno de la lista, el campo extra desaparece', async () => {
    render(<SierraDelRinconPage />);
    const user = userEvent.setup();
    await pickPueblo(user, 'Otro pueblo');
    expect(screen.getByLabelText('¿Cuál es tu pueblo?')).toBeInTheDocument();
    await pickPueblo(user, 'La Hiruela');
    expect(screen.queryByLabelText('¿Cuál es tu pueblo?')).toBeNull();
  });

  it('validateLead: email opcional pero, si se pone, debe ser válido', () => {
    const ok = { name: 'Ana', phone: '658603506', email: '', municipality: '', otherMunicipality: '', produces: 'miel', consent: true, website: '' };
    expect(validateLead(ok)).toEqual({});
    expect(validateLead({ ...ok, email: 'no-es-email' }).email).toBeTruthy();
    expect(validateLead({ ...ok, phone: '123' }).phone).toBeTruthy();
  });

  it('avisa de que la tienda se activa tras la verificación (paso 4 y pregunta en dudas habituales)', () => {
    render(<SierraDelRinconPage />);
    expect(screen.getByText(/Cuando tu verificación está completa, tu tienda se activa/)).toBeInTheDocument();
    expect(screen.getByText('¿Qué necesito para empezar a vender?')).toBeInTheDocument();
  });
});


describe('Landing /cantabria', () => {
  it('usa WhatsApp con mensaje de Cantabria y no enlaza al alta', () => {
    const { container } = render(<CantabriaPage />);
    const url = whatsappUrl(CANTABRIA);
    expect(url).toMatch(/^https:\/\/wa\.me\/34658603506\?text=/);
    expect(decodeURIComponent(url)).toMatch(/Cantabria/);
    expect(screen.getByTestId('hero-whatsapp')).toHaveAttribute('href', url);
    expect(screen.getByTestId('float-whatsapp')).toHaveAttribute('href', url);
    const hrefs = Array.from(container.querySelectorAll('a[href]')).map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.filter((h) => /auth\/(register|login)/.test(h))).toEqual([]);
    expect(container.textContent).not.toMatch(/Sierra del Rincón|Montejo/);
    expect(String(cantabriaMetadata.title)).toMatch(/Cantabria/);
  });

  it('envía el contacto con origen «cantabria» y la comarca elegida', async () => {
    postMock.mockReset().mockResolvedValue({ success: true });
    render(<CantabriaPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Tu nombre'), 'Luis Gómez');
    await user.type(screen.getByLabelText('Teléfono'), '658 60 35 06');
    await user.selectOptions(screen.getByLabelText(/Comarca/), 'Liébana');
    await user.type(screen.getByLabelText('¿Qué produces?'), 'Quesos y orujo');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByTestId('lead-submit'));
    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    expect(postMock.mock.calls[0][1]).toMatchObject({ source: 'cantabria', municipality: 'Liébana', produces: 'Quesos y orujo', consent: true });
    expect(await screen.findByTestId('lead-sent')).toBeInTheDocument();
  });
});
