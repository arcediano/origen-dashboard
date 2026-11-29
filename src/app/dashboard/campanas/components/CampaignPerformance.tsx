/**
 * @component CampaignPerformance
 * @description Rendimiento medido de las campañas del productor: impresiones, clics y CTR reales de un periodo (7/30/90 días),
 * serie diaria y cifras por campaña. Las campañas anteriores a la medición real muestran impresiones estimadas y lo dicen.
 */

'use client';

import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Eye, MousePointerClick, Percent } from 'lucide-react';
import { Alert, AlertDescription, Card, CardIconHeader, StatGrid, type StatGridItem } from '@arcediano/ux-library';
import { cn } from '@/lib/utils';
import { fetchCampaignReport, type CampaignReport } from '@/lib/api/campaigns';
import { REPORT_PERIODS, barHeights, formatCount, formatCtr, shortDay, type ReportPeriod } from '@/lib/ad-report';

export function CampaignPerformance({ placementLabels }: { placementLabels: Record<string, string> }) {
  const [days, setDays] = useState<ReportPeriod>(30);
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
  const kpis: StatGridItem[] = [
    { label: 'Impresiones', value: t ? formatCount(t.impressions) : '—', icon: <Eye className="h-5 w-5" />, variant: 'pradera' },
    { label: 'Clics', value: t ? formatCount(t.clicks) : '—', icon: <MousePointerClick className="h-5 w-5" />, variant: 'hoja' },
    { label: 'CTR', value: t ? formatCtr(t.ctr, t.impressions) : '—', icon: <Percent className="h-5 w-5" />, variant: 'bosque' },
  ];

  const series = report?.series ?? [];
  const heights = barHeights(series.map((d) => d.impressions));
  const rows = (report?.campaigns ?? []).filter((c) => c.impressions > 0 || c.clicks > 0).slice(0, 8);
  const anyEstimated = rows.some((c) => c.impressionsEstimated);

  return (
    <Card variant="section" padding="md" data-testid="campaign-performance">
      <CardIconHeader
        icon={<BarChart3 className="h-5 w-5 text-hoja-tinta" />}
        title="Rendimiento"
        description="Cuántas veces se ha visto y pulsado tu publicidad, medido en la web y la app."
      />

      <div className="mb-4 inline-flex rounded-lg border border-border-subtle p-0.5" role="group" aria-label="Periodo del informe">
        {REPORT_PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={days === p}
            onClick={() => setDays(p)}
            className={cn('rounded-md px-3 py-1 text-xs font-medium', days === p ? 'bg-origen-bosque text-white' : 'text-text-subtle')}
          >
            {p} días
          </button>
        ))}
      </div>

      {error && (
        <Alert variant="error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!error && (
        <div className={cn('space-y-4', loading && 'opacity-60')} aria-busy={loading}>
          <StatGrid items={kpis} columns={3} />

          {report && t && t.impressions === 0 && t.clicks === 0 ? (
            <p className="text-sm text-text-subtle">Todavía no hay datos en este periodo. Aparecerán en cuanto tu publicidad se publique y empiece a verse.</p>
          ) : (
            series.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-text-subtle">Impresiones por día</p>
                <div
                  className="flex h-24 items-end gap-px"
                  role="img"
                  aria-label={`Impresiones diarias de los últimos ${report?.days} días: ${formatCount(t?.impressions ?? 0)} en total`}
                >
                  {series.map((d, i) => (
                    <div
                      key={d.date}
                      title={`${shortDay(d.date)}: ${formatCount(d.impressions)} impresiones, ${formatCount(d.clicks)} clics`}
                      className="flex-1 rounded-t bg-origen-pradera/70"
                      style={{ height: `${heights[i]}%`, minHeight: heights[i] === 0 ? 2 : undefined, opacity: heights[i] === 0 ? 0.25 : 1 }}
                    />
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-[11px] text-text-subtle">
                  <span>{shortDay(series[0].date)}</span>
                  <span>{shortDay(series[series.length - 1].date)}</span>
                </div>
              </div>
            )
          )}

          {rows.length > 0 && (
            <ul className="divide-y divide-border-subtle" aria-label="Rendimiento por campaña">
              {rows.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-origen-bosque">{c.headline || c.productSlug || 'Perfil de productor'}</span>
                    <span className="block truncate text-xs text-text-subtle">
                      {c.type} · {placementLabels[c.placement] ?? c.placement}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-text-subtle">
                    <span className="block text-sm font-semibold text-origen-oscuro">
                      {formatCount(c.impressions)}
                      {c.impressionsEstimated ? '*' : ''} imp.
                    </span>
                    {formatCount(c.clicks)} clics · CTR {formatCtr(c.ctr, c.impressions)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {anyEstimated && <p className="text-xs text-text-subtle">* Campaña anterior a la medición real: sus impresiones son una estimación a partir de los clics.</p>}
        </div>
      )}
    </Card>
  );
}
