import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReturnAddressNotice } from '@/components/features/dashboard/components/return-address-notice';

const getProducerProfile = vi.fn();
vi.mock('@/lib/api/producers', () => ({ getProducerProfile: () => getProducerProfile() }));
vi.mock('next/link', () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));

describe('ReturnAddressNotice', () => {
  beforeEach(() => getProducerProfile.mockReset());

  it('avisa si el productor no tiene dirección de devolución y enlaza a donde añadirla', async () => {
    getProducerProfile.mockResolvedValue({ success: true, data: { location: { returnAddress: null } } });
    render(<ReturnAddressNotice />);
    const notice = await screen.findByTestId('return-address-notice');
    expect(notice).toHaveTextContent('obligatoria');
    expect(screen.getByRole('link', { name: /Añadirla ahora/ })).toHaveAttribute('href', expect.stringContaining('tab=direcciones'));
  });

  it('no avisa si ya la tiene', async () => {
    getProducerProfile.mockResolvedValue({ success: true, data: { location: { returnAddress: { street: 'Mayor' } } } });
    render(<ReturnAddressNotice />);
    await waitFor(() => expect(getProducerProfile).toHaveBeenCalled());
    expect(screen.queryByTestId('return-address-notice')).toBeNull();
  });

  it('no avisa si el perfil no se puede cargar (nunca por un fallo de red)', async () => {
    getProducerProfile.mockRejectedValueOnce(new Error('red'));
    render(<ReturnAddressNotice />);
    await waitFor(() => expect(getProducerProfile).toHaveBeenCalled());
    expect(screen.queryByTestId('return-address-notice')).toBeNull();
  });
});
