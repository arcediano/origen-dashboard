import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProfileVisibilityCard } from '@/app/dashboard/profile/components/ProfileVisibilityCard';
import type { ProducerProfileData } from '@/lib/api/producers';

describe('ProfileVisibilityCard', () => {
  it('sin cabecera ni frase: avisa de lo imprescindible para «Historias que merece la pena conocer»', () => {
    render(<ProfileVisibilityCard profile={null} />);
    expect(screen.getByTestId('stories-status')).toHaveTextContent(/Historias que merece la pena conocer/);
    expect(screen.getByTestId('stories-status')).toHaveTextContent(/imagen de cabecera panorámica y una frase que te defina/i);
    expect(screen.getAllByText('Imprescindible')).toHaveLength(2);
    expect(screen.getByText(/Certificaciones de calidad/)).toBeInTheDocument();
  });
  it('con cabecera y frase: cumple los requisitos', () => {
    const profile = { visual: { bannerUrl: 'https://x/b.jpg' }, story: { tagline: 'Queso de cabra' } } as unknown as ProducerProfileData;
    render(<ProfileVisibilityCard profile={profile} />);
    expect(screen.getByTestId('stories-status')).toHaveTextContent(/Cumples los requisitos/);
    expect(screen.queryByText('Imprescindible')).toBeNull();
  });
  it('cargando: no enseña la lista', () => {
    render(<ProfileVisibilityCard profile={undefined} />);
    expect(screen.queryByTestId('visibility-card')).toBeNull();
  });
});
