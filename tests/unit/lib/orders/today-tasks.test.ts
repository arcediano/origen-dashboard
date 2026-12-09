import { describe, expect, it } from 'vitest';
import { buildTodayTasks } from '@/lib/orders/today-tasks';

const now = new Date('2026-12-09T10:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
const inDays = (d: number) => new Date(now.getTime() + d * 86400000).toISOString();

describe('buildTodayTasks', () => {
  it('sin nada pendiente no hay tareas', () => {
    expect(buildTodayTasks({ toShip: [], returns: [], disputes: [], now })).toEqual([]);
  });

  it('pedidos por enviar: la urgencia depende del más antiguo', () => {
    const t = (days: number) => buildTodayTasks({ toShip: [{ createdAt: daysAgo(days), paidAt: daysAgo(days) }], returns: [], disputes: [], now })[0];
    expect(t(0).tone).toBe('info');
    expect(t(2).tone).toBe('warning');
    expect(t(5).tone).toBe('danger');
    expect(t(5).detail).toContain('5 días');
    const two = buildTodayTasks({ toShip: [{ createdAt: daysAgo(1) }, { createdAt: daysAgo(1) }], returns: [], disputes: [], now })[0];
    expect(two.title).toBe('2 pedidos pendientes de enviar');
  });

  it('devoluciones: solo las que esperan su confirmación y con el plazo restante', () => {
    const tasks = buildTodayTasks({
      toShip: [],
      returns: [
        { returnReceipt: { step: 'AWAITING_RECEIPT', confirmDeadlineAt: inDays(1) } },
        { returnReceipt: { step: 'AWAITING_SHIPMENT', confirmDeadlineAt: null } },
        { returnReceipt: null },
      ],
      disputes: [],
      now,
    });
    expect(tasks).toHaveLength(1);
    expect(tasks[0].count).toBe(1);
    expect(tasks[0].detail).toContain('mañana');
    expect(tasks[0].tone).toBe('warning');
    const overdue = buildTodayTasks({ toShip: [], returns: [{ returnReceipt: { step: 'AWAITING_RECEIPT', confirmDeadlineAt: inDays(-1) } }], disputes: [], now })[0];
    expect(overdue.tone).toBe('danger');
    expect(overdue.detail).toContain('vencido');
  });

  it('disputas: solo las que esperan respuesta del productor', () => {
    const tasks = buildTodayTasks({ toShip: [], returns: [], disputes: [{ status: 'OPEN' }, { status: 'AWAITING_PRODUCER' }, { status: 'RESOLVED' }, { status: 'AWAITING_BUYER' }], now });
    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toBe('2 disputas que esperan tu respuesta');
    expect(tasks[0].href).toBe('/dashboard/disputas');
  });

  it('M3: un pedido con cancelación abierta no cuenta como pendiente de enviar y se avisa aparte', () => {
    const tasks = buildTodayTasks({
      toShip: [
        { createdAt: now, paidAt: now },
        { createdAt: now, paidAt: now, cancelRequest: { by: 'BUYER' } },
      ],
      returns: [],
      disputes: [],
      now,
    });
    const ship = tasks.find((t) => t.id === 'ship');
    const cancel = tasks.find((t) => t.id === 'cancel');
    expect(ship?.count).toBe(1);
    expect(cancel?.count).toBe(1);
    expect(cancel?.detail).toContain('no lo envíes');
  });
});
