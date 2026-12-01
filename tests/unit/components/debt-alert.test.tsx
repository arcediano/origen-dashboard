import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DebtAlert, debtCause } from '@/app/dashboard/account/payments/DebtAlert';

describe('DebtAlert', () => {
  it('muestra el saldo negativo y remite al detalle de debajo', () => {
    render(<DebtAlert debtAmountCents={1250} />);
    const alert = screen.getByTestId('debt-alert').textContent;
    expect(alert).toMatch(/saldo negativo de 12,50 €/);
    expect(alert).toMatch(/está justo debajo/);
  });

  it('no repite el desglose: ese detalle vive en las tarjetas de deudas', () => {
    render(<DebtAlert debtAmountCents={28} />);
    expect(screen.queryByTestId('debt-alert-items')).toBeNull();
  });

  it('describe cada origen de deuda', () => {
    expect(debtCause({ kind: 'REVERSAL_FAILED', orderNumber: 'ORG-2' })).toMatch(/devolución del pedido ORG-2/);
    expect(debtCause({ kind: 'CHARGEBACK_LOST', orderNumber: 'ORG-3' })).toMatch(/contracargo perdido del pedido ORG-3/);
    expect(debtCause({ kind: 'STRIPE_FEE', orderNumber: 'ORG-4' })).toMatch(/a favor del comprador por un fallo/);
    expect(debtCause({ kind: 'MANUAL', orderNumber: null })).toMatch(/anterior/);
  });
});
