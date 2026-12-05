import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CreditsLegalNote } from '@/components/shared/CreditsLegalNote';

describe('CreditsLegalNote', () => {
  it('compra: IVA incluido, factura de la compra, no caducan ni son dinero', () => {
    render(<CreditsLegalNote variant="purchase" />);
    const box = screen.getByTestId('credits-legal-purchase');
    expect(box).toHaveTextContent(/IVA \(21 %\)/);
    expect(box).toHaveTextContent(/Tu factura es la de esta compra de créditos/);
    expect(box).toHaveTextContent(/no caducan y no son dinero/);
    expect(box).toHaveTextContent(/Una vez comprados no se reembolsan/);
    expect(box).toHaveTextContent(/si la IA falla/);
    expect(box).toHaveTextContent(/Si te das de baja de Origen, pierdes el saldo/);
  });

  it('modal (collapsible): resumen visible y condiciones completas plegadas', () => {
    render(<CreditsLegalNote variant="purchase" collapsible />);
    const box = screen.getByTestId('credits-legal-purchase');
    expect(box.tagName).toBe('DETAILS');
    expect(box).not.toHaveAttribute('open');
    expect(box).toHaveTextContent(/IVA incluido · No caducan · No se reembolsan/);
    expect(box).toHaveTextContent(/Tu factura es la de esta compra de créditos/);
  });

  it('reserva: se descuenta al reservar, se devuelven créditos (no dinero) y no hay factura por reserva', () => {
    render(<CreditsLegalNote variant="reservation" />);
    const box = screen.getByTestId('credits-legal-reservation');
    expect(box).toHaveTextContent(/No se cobra nada a tu tarjeta/);
    expect(box).toHaveTextContent(/pendiente de revisión, te devolvemos los mismos créditos/);
    expect(box).toHaveTextContent(/créditos, no dinero/);
    expect(box).toHaveTextContent(/No se emite una factura por cada reserva/);
  });
});
