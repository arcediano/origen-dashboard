import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next/link', () => ({ default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/contexts/ReadinessContext', () => ({ useReadiness: () => ({ readiness: null, isLoading: false }) }));

import { ProfileStepperView, neighbourSteps, PROFILE_STEPS } from '@/app/dashboard/profile/components/ProfileStepper';

const none = { personal: false, negocio: false, direcciones: false, tienda: false, documentacion: false };

describe('ProfileStepper', () => {
  it('son cinco pasos en orden y cada uno enlaza a su pantalla', () => {
    expect(PROFILE_STEPS.map((s) => s.title)).toEqual(['Tú', 'Tu negocio', 'Dónde estás', 'Tu tienda', 'Documentación']);
    expect(new Set(PROFILE_STEPS.map((s) => s.href)).size).toBe(5);
  });

  it('anterior y siguiente: sin anterior en el primero, sin siguiente en el último', () => {
    expect(neighbourSteps('personal').prev).toBeNull();
    expect(neighbourSteps('negocio').next?.key).toBe('direcciones');
    expect(neighbourSteps('documentacion').next).toBeNull();
  });

  it('cabecera del paso actual y lista plegada con el estado de cada paso', () => {
    render(<ProfileStepperView current="direcciones" done={{ ...none, personal: true, negocio: true }} />);
    expect(screen.getByTestId('profile-step-header')).toHaveTextContent('Paso 3 de 5');
    expect(screen.getByTestId('profile-step-header')).toHaveTextContent('Dónde estás');
    const list = screen.getByTestId('profile-all-steps');
    expect(list).toHaveTextContent('2 de 5 completos');
    expect(list.querySelector('a[aria-current="step"]')).toHaveTextContent('Dónde estás');
  });

  it('versión compacta: una línea con el paso y enlace al anterior', () => {
    render(<ProfileStepperView current="documentacion" done={none} compact />);
    expect(screen.getByTestId('profile-stepper-compact')).toHaveTextContent('Paso 5 de 5 · Documentación');
    expect(screen.getByRole('link', { name: /Tu tienda/ })).toHaveAttribute('href', '/dashboard/profile/business?tab=tienda');
  });
});
