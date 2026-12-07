import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { CrmShell } from '../components/CrmShell.tsx';
import { fetchDashboard } from '../lib/api.ts';
import type { DashboardMetrics, Tenant } from '../shared/types.ts';

export function DashboardPage() {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDashboard();
      setTenant(res.tenant);
      setMetrics(res.metrics);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load executive metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const kpis = metrics
    ? [
        {
          label: 'Total Active Leads',
          value: String(metrics.totalActiveLeads),
          detail: 'Across 7 admissions stages',
          tone: 'default',
        },
        {
          label: 'Avg AI Response Time',
          value: metrics.avgAiResponseTimeLabel,
          detail: 'WhatsApp & Web pre-qualification',
          tone: 'default',
        },
        {
          label: 'Hot Leads (Score 75+)',
          value: String(metrics.hotLeadsCount),
          detail: 'Ready for university shortlisting',
          tone: 'emerald',
        },
        {
          label: 'Active SLA Breaches',
          value: String(metrics.activeSlaBreaches),
          detail: `Exceeded ${tenant?.slaMinutes ?? 15}m contact target`,
          tone: metrics.activeSlaBreaches > 0 ? 'crimson' : 'emerald',
        },
        {
          label: 'Projected Commission Pipeline',
          value: `$${metrics.projectedCommissionUsd.toLocaleString()}`,
          detail: 'Weighted stage value in USD',
          tone: 'sky',
        },
      ]
    : [];

  return (
    <CrmShell
      breadcrumb="Executive Command Center"
      actions={
        <>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <Link
            to="/pipeline"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-900 hover:bg-sky-800 dark:bg-sky-700 dark:hover:bg-sky-600 text-white transition-colors whitespace-nowrap"
          >
            <span>Open Kanban</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </>
      }
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Admissions Command Center
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {tenant?.name || 'Apex Global Education'} · Real-time qualification, SLA compliance, and partner
              commission forecast.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 p-4 text-sm text-red-800 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {/* Top KPI Row */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
              >
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</div>
                <div
                  className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                    kpi.tone === 'crimson'
                      ? 'text-red-600 dark:text-red-400'
                      : kpi.tone === 'emerald'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : kpi.tone === 'sky'
                          ? 'text-sky-900 dark:text-sky-400'
                          : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {kpi.value}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.detail}</div>
              </div>
            ))}
          </div>
        )}

        {/* Funnel & Counselor Leaderboard Grid */}
        {metrics && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 6-Stage Funnel Conversion Chart */}
            <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Admissions Funnel Conversion
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Inquiry through Visa Approved progression
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {metrics.totalActiveLeads} Total
                </span>
              </div>

              <div className="mt-5 space-y-4">
                {metrics.funnel.map((stage) => (
                  <div key={stage.stage} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{stage.stage}</span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {stage.count} leads ({stage.conversionPct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-sky-900 dark:bg-sky-500 transition-all duration-300"
                        style={{ width: `${Math.max(4, stage.conversionPct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Counselor Leaderboard & SLA Compliance */}
            <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 overflow-hidden">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Counselor Leaderboard &amp; SLA Compliance
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Target response window: {tenant?.slaMinutes ?? 15} minutes
                  </p>
                </div>
                <Link
                  to="/settings"
                  className="text-xs font-medium text-sky-900 dark:text-sky-400 hover:underline whitespace-nowrap"
                >
                  Configure SLA Rules
                </Link>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4">Counselor</th>
                      <th className="py-2.5 px-3 text-right">Assigned</th>
                      <th className="py-2.5 px-3 text-right">Hot (75+)</th>
                      <th className="py-2.5 px-3 text-right">Visa / Enrolled</th>
                      <th className="py-2.5 px-3 text-right">SLA Compliance</th>
                      <th className="py-2.5 pl-3 text-right">Pipeline USD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {metrics.counselorLeaderboard.map((row) => (
                      <tr
                        key={row.counselor.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={row.counselor.avatarUrl}
                              alt={row.counselor.fullName}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {row.counselor.fullName}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {row.counselor.specialtyCountries.join(' · ')}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {row.assignedCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {row.hotLeadsCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {row.enrolledCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <span
                            className={`font-semibold ${
                              row.slaCompliancePct >= 85
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : row.slaCompliancePct >= 65
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {row.slaCompliancePct}% ({row.avgResponseMinutes}m avg)
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          ${row.pipelineCommissionUsd.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </CrmShell>
  );
}
