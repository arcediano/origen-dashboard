/**
 * @file today-tasks-card.tsx
 * @description «Qué tienes que hacer hoy»: pedidos por enviar, devoluciones por confirmar y disputas, con su plazo.
 * No se muestra si no hay nada pendiente.
 */

'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight, Clock, ListChecks } from 'lucide-react';
import { Card } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import { useTodayTasks } from '../hooks/use-today-tasks';

const TONE: Record<string, string> = {
  danger: 'border-feedback-danger/40 bg-feedback-danger/5',
  warning: 'border-feedback-warning/40 bg-feedback-warning/5',
  info: 'border-border-subtle bg-surface',
};

export function TodayTasksCard() {
  const { tasks } = useTodayTasks();
  if (tasks.length === 0) return null;
  return (
    <Card className="p-4 sm:p-5" data-testid="today-tasks">
      <h2 className="flex items-center gap-2 text-base font-semibold text-origen-bosque sm:text-lg">
        <ListChecks className="h-5 w-5 text-hoja-tinta" aria-hidden="true" />
        Qué tienes que hacer hoy
      </h2>
      <ul className="mt-3 space-y-2.5">
        {tasks.map((t) => (
          <li key={t.id}>
            <Link
              href={t.href}
              data-testid={`today-task-${t.id}`}
              className={cn('flex min-h-14 items-start gap-3 rounded-xl border p-3 transition hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera', TONE[t.tone])}
            >
              {t.tone === 'info' ? (
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-hoja-tinta" aria-hidden="true" />
              ) : (
                <AlertTriangle className={cn('mt-0.5 h-5 w-5 shrink-0', t.tone === 'danger' ? 'text-feedback-danger' : 'text-feedback-warning')} aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-origen-bosque">{t.title}</span>
                <span className="mt-0.5 block text-sm text-text-subtle">{t.detail}</span>
              </span>
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
