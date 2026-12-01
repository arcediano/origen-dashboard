import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PayoutScheduleNotice } from '@/app/dashboard/account/payments/PayoutScheduleNotice';

describe('PayoutScheduleNotice', () => {
  it('dice claramente cuántos días después de la entrega se cobra, con el plazo de la política', () => {
    render(<PayoutScheduleNotice days={10} />);
    const t = screen.getByTestId('payout-schedule-notice').textContent;
    expect(t).toMatch(/Cobras 10 días naturales después de la entrega del pedido/);
    expect(t).toMatch(/cuando han pasado 10 días naturales desde que el pedido figura como entregado/);
    expect(t).toMatch(/fines de semana y los festivos cuentan/);
    expect(t).toMatch(/su propio calendario de pagos, que sí puede añadir uno o varios días hábiles/);
  });

  it('refleja otro plazo si el administrador lo cambia', () => {
    render(<PayoutScheduleNotice days={15} />);
    expect(screen.getByTestId('payout-schedule-notice').textContent).toMatch(/Cobras 15 días naturales después/);
  });
});

it('en singular dice «día natural»', () => {
  render(<PayoutScheduleNotice days={1} />);
  expect(screen.getByTestId('payout-schedule-notice').textContent).toMatch(/Cobras 1 día natural después/);
});
