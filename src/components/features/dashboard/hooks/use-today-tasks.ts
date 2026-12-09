/**
 * @file use-today-tasks.ts
 * @description Carga lo pendiente del productor (pedidos por enviar, devoluciones por confirmar, disputas) y lo resume.
 * Si alguna carga falla simplemente no aporta tareas: nunca se muestra un aviso por un fallo de red.
 */

import { useEffect, useState } from 'react';
import { fetchSellerOrders } from '@/lib/api/orders';
import { fetchMyDisputes } from '@/lib/api/disputes';
import { buildTodayTasks, type TodayTask } from '@/lib/orders/today-tasks';

export function useTodayTasks(): { tasks: TodayTask[]; loaded: boolean } {
  const [tasks, setTasks] = useState<TodayTask[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchSellerOrders({ status: 'processing', limit: 50 }).catch(() => null),
      fetchSellerOrders({ status: 'returned', limit: 50 }).catch(() => null),
      fetchMyDisputes().catch(() => []),
    ]).then(([processing, returned, disputes]) => {
      if (cancelled) return;
      setTasks(
        buildTodayTasks({
          toShip: processing?.data?.orders ?? [],
          returns: returned?.data?.orders ?? [],
          disputes: Array.isArray(disputes) ? disputes : [],
        }),
      );
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { tasks, loaded };
}
