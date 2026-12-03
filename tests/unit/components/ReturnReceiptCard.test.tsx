import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReturnReceipt } from '@/types/order';

const confirmReturnReceived = vi.fn();
vi.mock('@/lib/api/orders', () => ({ confirmReturnReceived: (...a: unknown[]) => confirmReturnReceived(...a) }));

import { ReturnReceiptCard } from '@/app/dashboard/orders/components/ReturnReceiptCard';

const receipt = (over: Partial<ReturnReceipt> = {}): ReturnReceipt => ({
  step: 'AWAITING_RECEIPT',
  requestedAt: '2026-12-01T10:00:00Z',
  shippedAt: '2026-12-03T10:00:00Z',
  shippedNote: 'Correos 123',
  receivedAt: null,
  issue: null,
  shipDeadlineAt: '2026-12-15T10:00:00Z',
  confirmDeadlineAt: '2026-12-10T10:00:00Z',
  ...over,
});

beforeEach(() => vi.clearAllMocks());

describe('ReturnReceiptCard', () => {
  it('sin envío del comprador: avisa de que aún no ha enviado y no ofrece confirmar', () => {
    render(<ReturnReceiptCard orderId="o1" receipt={receipt({ step: 'AWAITING_SHIPMENT', shippedAt: null, shippedNote: null })} onChanged={vi.fn()} />);
    expect(screen.getByTestId('return-awaiting-shipment')).toBeInTheDocument();
    expect(screen.queryByTestId('return-received-ok')).toBeNull();
  });

  it('enviado: enseña la nota de seguimiento y permite confirmar la recepción', async () => {
    confirmReturnReceived.mockResolvedValue({ data: { id: 'o1', returnStep: 'RECEIVED' }, status: 200 });
    const onChanged = vi.fn();
    render(<ReturnReceiptCard orderId="o1" receipt={receipt()} onChanged={onChanged} />);
    expect(screen.getByTestId('return-shipped-info')).toHaveTextContent('Correos 123');
    fireEvent.click(screen.getByTestId('return-received-ok'));
    await waitFor(() => expect(confirmReturnReceived).toHaveBeenCalledWith('o1', { outcome: 'OK' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('reportar un problema exige un motivo de al menos 10 caracteres', async () => {
    confirmReturnReceived.mockResolvedValue({ data: { id: 'o1', returnStep: 'ISSUE' }, status: 200 });
    const onChanged = vi.fn();
    render(<ReturnReceiptCard orderId="o1" receipt={receipt()} onChanged={onChanged} />);
    fireEvent.click(screen.getByTestId('return-report-issue'));
    const send = screen.getByTestId('return-issue-send');
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText(/ha llegado abierto/i), { target: { value: 'Llegó abierto y usado' } });
    expect(send).not.toBeDisabled();
    fireEvent.click(send);
    await waitFor(() => expect(confirmReturnReceived).toHaveBeenCalledWith('o1', { outcome: 'ISSUE', issue: 'Llegó abierto y usado' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('si falla el guardado muestra el error y no recarga', async () => {
    confirmReturnReceived.mockResolvedValue({ error: 'Ya confirmaste', status: 400 });
    const onChanged = vi.fn();
    render(<ReturnReceiptCard orderId="o1" receipt={receipt()} onChanged={onChanged} />);
    fireEvent.click(screen.getByTestId('return-received-ok'));
    expect(await screen.findByText('Ya confirmaste')).toBeInTheDocument();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('ya recibido o con problema: solo informa, sin botones', () => {
    const { rerender } = render(<ReturnReceiptCard orderId="o1" receipt={receipt({ step: 'RECEIVED', receivedAt: '2026-12-05T10:00:00Z' })} onChanged={vi.fn()} />);
    expect(screen.getByTestId('return-received-done')).toBeInTheDocument();
    expect(screen.queryByTestId('return-received-ok')).toBeNull();
    rerender(<ReturnReceiptCard orderId="o1" receipt={receipt({ step: 'ISSUE', issue: 'Abierto' })} onChanged={vi.fn()} />);
    expect(screen.getByTestId('return-issue-done')).toHaveTextContent('Abierto');
  });
});
