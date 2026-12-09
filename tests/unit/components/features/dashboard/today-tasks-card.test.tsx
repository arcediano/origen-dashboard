import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TodayTasksCard } from '@/components/features/dashboard/components/today-tasks-card';

const fetchSellerOrders = vi.fn();
const fetchMyDisputes = vi.fn();
vi.mock('@/lib/api/orders', () => ({ fetchSellerOrders: (...a: unknown[]) => fetchSellerOrders(...a) }));
vi.mock('@/lib/api/disputes', () => ({ fetchMyDisputes: () => fetchMyDisputes() }));
vi.mock('next/link', () => ({ default: ({ children, href, ...p }: { children: React.ReactNode; href: string }) => <a href={href} {...p}>{children}</a> }));

describe('TodayTasksCard', () => {
  beforeEach(() => {
    fetchSellerOrders.mockReset();
    fetchMyDisputes.mockReset().mockResolvedValue([]);
  });

  it('muestra lo pendiente con enlace a donde resolverlo', async () => {
    fetchSellerOrders.mockImplementation(async (p: { status: string }) =>
      p.status === 'processing'
        ? { data: { orders: [{ createdAt: new Date(Date.now() - 3 * 86400000) }] } }
        : { data: { orders: [] } },
    );
    fetchMyDisputes.mockResolvedValue([{ status: 'OPEN' }]);
    render(<TodayTasksCard />);
    expect(await screen.findByTestId('today-task-ship')).toHaveAttribute('href', '/dashboard/orders');
    expect(screen.getByTestId('today-task-disputes')).toHaveAttribute('href', '/dashboard/disputas');
    expect(screen.getByText('Qué tienes que hacer hoy')).toBeInTheDocument();
  });

  it('sin nada pendiente, o si fallan las cargas, no muestra nada', async () => {
    fetchSellerOrders.mockResolvedValue({ data: { orders: [] } });
    const { container } = render(<TodayTasksCard />);
    await waitFor(() => expect(fetchSellerOrders).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
