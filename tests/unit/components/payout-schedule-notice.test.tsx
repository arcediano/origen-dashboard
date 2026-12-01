import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PayoutScheduleNotice } from '@/app/dashboard/account/payments/PayoutScheduleNotice';

describe('PayoutScheduleNotice', () => {
  it('dice claramente cuántos días después de la entrega se cobra, con el plazo de la política', () => {
    render(<PayoutScheduleNotice days={10} />);
    const t = screen.getByTestId('payout-schedule-notice').textContent;
    expect(t).toMatch(/Cobras 10 días después de la entrega del pedido/);
    expect(t).toMatch(/cuando han pasado 10 días desde que el pedido figura como entregado/);
    expect(t).toMatch(/tu propio calendario de pagos/);
  });

  it('refleja otro plazo si el administrador lo cambia', () => {
    render(<PayoutScheduleNotice days={15} />);
    expect(screen.getByTestId('payout-schedule-notice').textContent).toMatch(/Cobras 15 días después/);
  });
});
