import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PayoutScheduleNotice } from '@/app/dashboard/finanzas/PayoutScheduleNotice';

describe('PayoutScheduleNotice', () => {
  it('dice claramente cuántos días después de la entrega se cobra, con el plazo de la política', () => {
    render(<PayoutScheduleNotice days={10} />);
    const t = screen.getByTestId('payout-schedule-notice').textContent;
    expect(t).toMatch(/Cobras 10 días naturales después de la entrega del pedido/);
    expect(t).toMatch(/fines de semana incluidos/);
    expect(t).toMatch(/Cómo y cuándo cobras cada venta/);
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
