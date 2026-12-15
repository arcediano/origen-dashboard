'use client';

/** Últimos movimientos del saldo: qué fue, cuándo y cuántos créditos (verde suma, rojo resta; además del signo). */
import { formatSigned, movementLabel } from '@/lib/ai-assist/rewards-view';
import type { CreditEntry } from '@/lib/ai-assist/ai-credits';

const dateFormat = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

export function CreditMovements({ entries }: { entries: CreditEntry[] }) {
  return (
    <section aria-labelledby="movements-title" data-testid="credits-movements">
      <h2 id="movements-title" className="text-base font-bold text-origen-bosque">Últimos movimientos</h2>
      {entries.length === 0 ? (
        <p className="mt-3 text-sm text-text-subtle">Aún no hay movimientos. Aparecerán aquí cuando compres o uses créditos.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border-subtle">
          {entries.slice(0, 10).map((e) => (
            <li key={e.id} className="flex min-h-12 items-center gap-3 py-2.5 text-sm">
              <span className="min-w-0 flex-1 truncate text-origen-oscuro">{movementLabel(e.type)}</span>
              <time dateTime={e.createdAt} className="shrink-0 text-xs text-text-subtle">{dateFormat.format(new Date(e.createdAt))}</time>
              <span className={`w-10 shrink-0 text-right font-extrabold tabular-nums ${e.amount < 0 ? 'text-feedback-danger-text' : 'text-feedback-success-text'}`}>
                {formatSigned(e.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
