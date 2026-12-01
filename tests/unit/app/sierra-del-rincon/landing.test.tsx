import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('framer-motion', () => ({
  motion: new Proxy({}, { get: () => ({ children, initial: _i, whileInView: _w, viewport: _v, transition: _t, ...rest }: any) => <div {...rest}>{children}</div> }),
  useReducedMotion: () => false,
}));

import SierraDelRinconPage, { metadata } from '@/app/sierra-del-rincon/page';
import { WHATSAPP_URL, REGISTER_URL } from '@/components/features/landing-sierra/constants';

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

  it('el alta propia sigue siendo /auth/register, solo marcada con el origen', () => {
    render(<SierraDelRinconPage />);
    expect(REGISTER_URL).toBe('/auth/register?origen=sierra-del-rincon');
    expect(screen.getByTestId('contact-register')).toHaveAttribute('href', REGISTER_URL);
  });

  it('tiene una sola cabecera principal y las secciones clave', () => {
    render(<SierraDelRinconPage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const t of [/Produc[ií]s muy bien/, /Cinco pasos/, /Tu producto, tal y como lo ver/, /Todo lo necesario para vender/, /Paso a paso/, /Lo que suelen preguntarme/, /Hablemos/]) {
      expect(screen.getByRole('heading', { name: t })).toBeInTheDocument();
    }
  });

  it('no promete cifras de ventas y dice que no hay cuotas ni permanencia', () => {
    render(<SierraDelRinconPage />);
    expect(screen.getByText(/No te voy a prometer cifras/)).toBeInTheDocument();
    expect(screen.getAllByText(/Sin cuotas ni permanencia/).length).toBeGreaterThan(0);
  });

  it('define título y descripción para buscadores', () => {
    expect(String(metadata.title)).toMatch(/Sierra del Rincón/);
    expect(String(metadata.description)).toMatch(/WhatsApp/);
  });
});
