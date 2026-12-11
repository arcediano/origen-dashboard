import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ acceptDeclaration: vi.fn() }));
vi.mock('@/lib/api/onboarding', () => ({ acceptDeclaration: api.acceptDeclaration }));

import { DeclarationSection } from '@/app/dashboard/profile/verification/DeclarationSection';
import type { DeclarationView } from '@/lib/api/onboarding';

const pending: DeclarationView = {
  version: '2026-12-11',
  items: [
    { code: 'A', text: 'Los datos son veraces.' },
    { code: 'B', text: 'Cumplo la normativa.' },
  ],
  accepted: false,
  acceptedAt: null,
  acceptedVersion: null,
};

describe('Declaración responsable', () => {
  beforeEach(() => api.acceptDeclaration.mockReset());

  it('no deja aceptar hasta marcar todos los puntos y envía los códigos', async () => {
    const accepted = { ...pending, accepted: true, acceptedAt: '2026-12-11T10:00:00.000Z', acceptedVersion: pending.version };
    api.acceptDeclaration.mockResolvedValue(accepted);
    const onAccepted = vi.fn();
    render(<DeclarationSection declaration={pending} onAccepted={onAccepted} />);
    const button = screen.getByRole('button', { name: 'Aceptar la declaración' });
    expect(button).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Los datos son veraces.'));
    expect(button).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Cumplo la normativa.'));
    expect(button).toBeEnabled();
    await userEvent.click(button);
    await waitFor(() => expect(api.acceptDeclaration).toHaveBeenCalledWith(['A', 'B']));
    expect(onAccepted).toHaveBeenCalledWith(accepted);
  });

  it('si ya está aceptada muestra la fecha y la versión, sin formulario', () => {
    render(<DeclarationSection declaration={{ ...pending, accepted: true, acceptedAt: '2026-12-11T10:00:00.000Z' }} onAccepted={vi.fn()} />);
    expect(screen.getByTestId('declaration-accepted')).toHaveTextContent('versión 2026-12-11');
    expect(screen.queryByRole('button', { name: 'Aceptar la declaración' })).toBeNull();
  });
});
