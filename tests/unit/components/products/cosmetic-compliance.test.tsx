import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CosmeticComplianceCard } from '@/app/dashboard/products/components/steps/CosmeticComplianceCard';
import { cosmeticDataMissing } from '@/lib/products/cosmetic-compliance';

describe('cosmeticDataMissing', () => {
  it('pide CPNP, responsable y confirmación del CPSR', () => {
    expect(cosmeticDataMissing({})).toHaveLength(3);
    expect(cosmeticDataMissing({ cosmeticCpnp: ' ', cosmeticResponsible: 'Ana', cosmeticSafetyReportConfirmed: true })).toEqual(['Nº de notificación CPNP']);
    expect(cosmeticDataMissing({ cosmeticCpnp: '123', cosmeticResponsible: 'Ana', cosmeticSafetyReportConfirmed: true })).toEqual([]);
  });
});

describe('CosmeticComplianceCard', () => {
  it('lista lo que falta y notifica los cambios', async () => {
    const onChange = vi.fn();
    render(<CosmeticComplianceCard values={{}} onChange={onChange} />);
    expect(screen.getByTestId('cosmetic-missing')).toHaveTextContent('Nº de notificación CPNP');
    await userEvent.type(screen.getByLabelText('Nº de notificación CPNP'), '1');
    expect(onChange).toHaveBeenCalledWith('cosmeticCpnp', '1');
    await userEvent.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenCalledWith('cosmeticSafetyReportConfirmed', true);
  });

  it('completo: no muestra el aviso', () => {
    render(<CosmeticComplianceCard values={{ cosmeticCpnp: '1', cosmeticResponsible: 'Ana', cosmeticSafetyReportConfirmed: true }} onChange={vi.fn()} />);
    expect(screen.queryByTestId('cosmetic-missing')).toBeNull();
  });
});
