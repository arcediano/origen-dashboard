'use client';

/**
 * Origen Rewards: créditos de regalo por vender. Muestra las ventas acumuladas, cuánto falta para el próximo premio y
 * los ya conseguidos. Solo aparece si Rewards está activo; sin datos, no muestra nada.
 */
import { useEffect, useState } from 'react';
import { Gift } from 'lucide-react';
import { getRewardsProgress } from '@/lib/api/ai-assist';
import type { RewardsProgress } from '@/lib/ai-assist/ai-credits';

const eur = (cents: number) => (cents / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

export function RewardsProgressCard() {
  const [data, setData] = useState<RewardsProgress | null>(null);

  useEffect(() => {
    let alive = true;
    getRewardsProgress().then((r) => alive && setData(r));
    return () => { alive = false; };
  }, []);

  if (!data?.enabled) return null;

  const { next, netSalesCents, granted } = data;
  const pct = Math.min(100, Math.round((netSalesCents / Math.max(1, next.thresholdCents)) * 100));
  const earned = granted.reduce((a, g) => a + g.credits, 0);

  return (
    <section className="rounded-xl border border-border-subtle bg-surface-alt p-3" aria-labelledby="rewards-title" data-testid="rewards-card">
      <div className="flex items-center gap-2">
        <Gift className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
        <h3 id="rewards-title" className="text-sm font-medium text-origen-oscuro">Origen Rewards</h3>
      </div>
      <p className="mt-1 text-sm text-text-subtle">
        Llevas <strong className="text-origen-bosque">{eur(netSalesCents)}</strong> en ventas. Te faltan{' '}
        <strong className="text-origen-bosque">{eur(next.remainingCents)}</strong> para ganar{' '}
        <strong className="text-origen-bosque">{next.credits} crédito{next.credits === 1 ? '' : 's'}</strong>.
      </p>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-origen-pastel"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progreso hasta el próximo premio"
      >
        <div className="h-full rounded-full bg-origen-hoja" style={{ width: `${pct}%` }} />
      </div>
      {earned > 0 && <p className="mt-2 text-xs text-text-subtle">Ya has ganado {earned} crédito{earned === 1 ? '' : 's'} con tus ventas.</p>}
    </section>
  );
}
