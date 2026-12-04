/**
 * @component CampaignPerformance
 * @description Rendimiento medido de las campañas del productor: impresiones, clics y CTR reales de un periodo (7/30/90 días),
 * serie diaria y cifras por campaña. Las campañas anteriores a la medición real muestran impresiones estimadas y lo dicen.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Eye, MousePointerClick, Percent } from 'lucide-react';
import { Alert, AlertDescription, Card, CardIconHeader } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import { fetchCampaignReport, type CampaignReport } from '@/lib/api/campaigns';
import { REPORT_PERIODS, formatCount, formatCtr, shortDay, type ReportPeriod } from '@/lib/ad-report';
import { CHART_COLORS, TrendChart } from '@/components/charts';

const METRICS = {
  impressions: { key: 'impressions', label: 'Impresiones', color: CHART_COLORS.hoja, format: formatCount },
  clicks: { key: 'clicks', label: 'Clics', color: CHART_COLORS.sol, format: formatCount },
};

export function CampaignPerformance({ placementLabels, summary }: { placementLabels: Record<string, string>; summary?: string }) {
  const [days, setDays] = useState<ReportPeriod>(30);
  const [metric, setMetric] = useState<'impressions' | 'clicks'>('impressions');
  const [report, setReport] = useState<CampaignReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (period: ReportPeriod) => {
    setLoading(true);
    setError(null);
    const r = await fetchCampaignReport(period);
    setLoading(false);
    if (r.error || !r.data) setError(r.error ?? 'No se ha podido cargar el rendimiento.');
    else setReport(r.data);
  }, []);

  useEffect(() => {
    void load(days);
  }, [days, load]);

  const t = report?.totals;
  const kpis = [
    { label: 'Impresiones', hint: 'Veces que se ha visto', value: t ? formatCount(t.impressions) : '—', Icon: Eye },
    { label: 'Clics', hint: 'Veces que se ha pulsado', value: t ? formatCount(t.clicks) : '—', Icon: MousePointerClick },
    { label: 'CTR', hint: 'Clics por cada impresión', value: t ? formatCtr(t.ctr, t.impressions) : '—', Icon: Percent },
  ];

  const series = report?.series ?? [];
  const rows = (report?.campaigns ?? []).filter((c) => c.impressions > 0 || c.clicks > 0).slice(0, 8);
  const maxRowImpressions = Math.max(1, ...rows.map((c) => c.impressions));
  const anyEstimated = rows.some((c) => c.impressionsEstimated);
  const noData = !!report && !!t && t.impressions === 0 && t.clicks === 0;

  return (
    <section aria-labelledby="performance-heading" className="space-y-4" data-testid="campaign-performance">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 id="performance-heading" className="text-lg font-semibold text-origen-bosque">Rendimiento</h2>
          <p className="text-sm text-text-subtle">Cuántas veces se ha visto y pulsado tu publicidad, medido en la web y la app.</p>
        </div>
        <div className="inline-flex w-full rounded-xl border border-border-subtle bg-surface-alt p-1 shadow-subtle sm:w-auto" role="group" aria-label="Periodo del informe">
          {REPORT_PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={days === p}
              onClick={() => setDays(p)}
              className={cn(
                'min-h-10 flex-1 rounded-lg px-4 text-sm font-medium transition-colors sm:flex-none',
                days === p ? 'bg-origen-bosque text-white shadow-subtle' : 'text-origen-bosque hover:bg-origen-pastel/60',
              )}
            >
              {p} días
            </button>
          ))}
        </div>
      </div>

      {summary && (
        <p className="rounded-xl border border-border-subtle border-l-4 border-l-origen-hoja bg-surface-alt px-4 py-2.5 text-sm font-medium text-origen-bosque shadow-subtle" data-testid="campaign-summary">
          {summary}
        </p>
      )}

      {error && (
        <Alert variant="error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!error && (
        <div className={cn('space-y-4', loading && 'opacity-60')} aria-busy={loading}>
          <dl className="grid grid-cols-3 gap-3" data-testid="kpis">
            {kpis.map(({ label, hint, value, Icon }) => (
              <Card key={label} padding="sm" className="!rounded-2xl">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-origen-pastel">
                    <Icon className="h-4 w-4 text-hoja-tinta" aria-hidden="true" />
                  </span>
                  <dt className="truncate text-xs font-semibold uppercase tracking-wide text-text-subtle">{label}</dt>
                </div>
                <dd className="mt-2 text-2xl font-bold tabular-nums text-origen-bosque sm:text-3xl">{value}</dd>
                <dd className="mt-0.5 hidden text-xs text-text-subtle sm:block">{hint}</dd>
              </Card>
            ))}
          </dl>

          <div className="grid gap-4 lg:grid-cols-5">
            <Card padding="md" className={cn('!rounded-2xl', rows.length > 0 ? 'lg:col-span-3' : 'lg:col-span-5')}>
              <CardIconHeader icon={<BarChart3 className="h-5 w-5 text-hoja-tinta" />} title="Evolución diaria" description={`Últimos ${days} días`} />
              {noData || series.length === 0 ? (
                <p className="rounded-xl bg-origen-pastel/40 px-4 py-6 text-center text-sm text-text-subtle">
                  Todavía no hay datos en este periodo. Aparecerán en cuanto tu publicidad se publique y empiece a verse.
                </p>
              ) : (
                <>
                  <TrendChart
                    data={series}
                    xKey="date"
                    series={[METRICS[metric]]}
                    formatX={shortDay}
                    height={220}
                    ariaLabel={`${metric === 'impressions' ? 'Impresiones' : 'Clics'} diarios de los últimos ${report?.days} días: ${formatCount(metric === 'impressions' ? t?.impressions ?? 0 : t?.clicks ?? 0)} en total`}
                  />
                  <div className="mt-3 inline-flex rounded-xl border border-border-subtle bg-surface-alt p-1" role="group" aria-label="Métrica de la gráfica">
                    {(['impressions', 'clicks'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={metric === m}
                        onClick={() => setMetric(m)}
                        className={cn('min-h-10 rounded-lg px-4 text-sm font-medium transition-colors', metric === m ? 'bg-origen-bosque text-white' : 'text-origen-bosque hover:bg-origen-pastel/60')}
                      >
                        {METRICS[m].label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </Card>

            {rows.length > 0 && (
              <Card padding="md" className="!rounded-2xl lg:col-span-2">
                <h3 className="mb-3 text-sm font-semibold text-origen-bosque">Por campaña</h3>
                <ul className="space-y-4" aria-label="Rendimiento por campaña">
                  {rows.map((c) => (
                    <li key={c.id} className="text-sm">
                      <div className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-origen-bosque">{c.headline || c.productSlug || 'Perfil de productor'}</span>
                          <span className="block truncate text-xs text-text-subtle">
                            {c.type} · {placementLabels[c.placement] ?? c.placement}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-origen-bosque">
                          {formatCount(c.impressions)}
                          {c.impressionsEstimated ? '*' : ''} imp.
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-origen-pastel" aria-hidden="true">
                        <div className="h-full rounded-full bg-origen-pradera" style={{ width: `${Math.max(3, Math.round((c.impressions / maxRowImpressions) * 100))}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-text-subtle">
                        {formatCount(c.clicks)} clics · CTR {formatCtr(c.ctr, c.impressions)}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
          {anyEstimated && <p className="text-xs text-text-subtle">* Campaña anterior a la medición real: sus impresiones son una estimación a partir de los clics.</p>}
        </div>
      )}
    </section>
  );
}
