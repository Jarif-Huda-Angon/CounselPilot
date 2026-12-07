import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  DollarSign,
  Kanban,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { useTenant } from '../context/TenantContext.tsx';
import { fetchDashboard, fetchLeads } from '../lib/api.ts';
import { computeSlaStatus } from '../shared/scoring.ts';
import type { DashboardMetrics, Lead, SheetSyncLogEntry, TargetCountry } from '../shared/types.ts';

const COUNTRY_FLAGS: Record<TargetCountry, string> = {
  UK: '🇬🇧',
  Malaysia: '🇲🇾',
  Australia: '🇦🇺',
  Canada: '🇨🇦',
  USA: '🇺🇸',
};

const FUNNEL_COLORS = [
  'bg-indigo-500',
  'bg-violet-500',
  'bg-sky-500',
  'bg-amber-500',
  'bg-emerald-500',
  'bg-teal-600',
];

function KpiCard({
  title,
  value,
  trend,
  icon,
  accent,
}: {
  title: string;
  value: string;
  trend: string;
  icon: React.ReactNode;
  accent: 'indigo' | 'emerald' | 'amber' | 'rose' | 'teal';
}) {
  const ringMap = {
    indigo: 'border-indigo-200/70 dark:border-indigo-900/50',
    emerald: 'border-emerald-200/70 dark:border-emerald-900/50',
    amber: 'border-amber-200/70 dark:border-amber-900/50',
    rose: 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20',
    teal: 'border-teal-200/70 dark:border-teal-900/50',
  };

  return (
    <div className={`p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border ${ringMap[accent]} shadow-sm`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</span>
        <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">{icon}</div>
      </div>
      <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2 tabular-nums">{value}</p>
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">{trend}</p>
    </div>
  );
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mins ago`;
  return `${Math.floor(diffSec / 3600)}h ago`;
}

export function DashboardPage() {
  const { activeTenantId, activeTenant, lastRefreshKey } = useTenant();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [syncLogs, setSyncLogs] = useState<SheetSyncLogEntry[]>([]);
  const [breachedLeads, setBreachedLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [dashRes, leadsRes] = await Promise.all([
        fetchDashboard(activeTenantId),
        fetchLeads(activeTenantId),
      ]);
      setMetrics(dashRes.metrics);
      setSyncLogs(dashRes.syncLogs || []);
      const breached = leadsRes.leads.filter((l) => computeSlaStatus(l).isBreached);
      setBreachedLeads(breached);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [activeTenantId]);

  useEffect(() => {
    loadData();
  }, [loadData, lastRefreshKey]);

  const hotPct = metrics
    ? Math.round((metrics.hotLeadsCount / Math.max(1, metrics.totalActiveLeads)) * 100)
    : 0;

  return (
    <WorkspaceShell>
      <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Executive Command Center
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Real-time admissions velocity, SLA compliance &amp; commission forecast for{' '}
              <strong className="text-slate-800 dark:text-slate-200">{activeTenant.name}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/pipeline')}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-colors"
          >
            <Kanban className="w-4 h-4" />
            <span>Open Counselor Kanban Board</span>
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {loading && !metrics ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : (
          metrics && (
            <>
              {/* 5 TOP KPI CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <KpiCard
                  title="Total Active Leads"
                  value={metrics.totalActiveLeads.toString()}
                  trend="+18.4% vs last week"
                  icon={<Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />}
                  accent="indigo"
                />
                <KpiCard
                  title="Avg AI Response Time"
                  value={metrics.avgAiResponseTimeLabel}
                  trend="99.2% faster than manual"
                  icon={<Zap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
                  accent="emerald"
                />
                <KpiCard
                  title="Hot Leads (Score 75+)"
                  value={metrics.hotLeadsCount.toString()}
                  trend={`${hotPct}% of pipeline`}
                  icon={<Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
                  accent="amber"
                />
                <KpiCard
                  title="Active SLA Breaches"
                  value={metrics.activeSlaBreaches.toString()}
                  trend={
                    metrics.activeSlaBreaches > 0
                      ? 'Immediate takeover needed'
                      : `100% within ${activeTenant.slaMinutes}m SLA`
                  }
                  icon={<AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
                  accent={metrics.activeSlaBreaches > 0 ? 'rose' : 'emerald'}
                />
                <KpiCard
                  title="Projected Commission"
                  value={`$${metrics.projectedCommissionUsd.toLocaleString()}`}
                  trend="Weighted USD partner payout"
                  icon={<DollarSign className="w-5 h-5 text-teal-600 dark:text-teal-400" />}
                  accent="teal"
                />
              </div>

              {/* FUNNEL CONVERSION CHART + LIVE GOOGLE SHEETS & WEBHOOK AUDIT */}
              <div className="grid lg:grid-cols-12 gap-6">
                {/* Funnel Chart */}
                <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <div>
                      <h2 className="text-base font-bold">Admissions Funnel Conversion</h2>
                      <p className="text-xs text-slate-500">
                        Inquiry &rarr; AI Qualified &rarr; Counseling Booked &rarr; Docs Verified &rarr; Offer Letter &rarr; Visa Approved
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 text-xs font-semibold">
                      May &amp; Sep 2027 Intakes
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    {metrics.funnel.map((stage, idx) => (
                      <div key={stage.stage} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{stage.stage}</span>
                          <span className="text-slate-500 tabular-nums">
                            <strong className="text-slate-900 dark:text-white">{stage.count}</strong>{' '}
                            students ({stage.conversionPct}%)
                          </span>
                        </div>
                        <div className="w-full h-3.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full ${FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} rounded-full transition-all duration-500`}
                            style={{ width: `${Math.max(8, stage.conversionPct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Ingestion & Google Sheets Audit Trail */}
                <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-base font-bold">Live Ingestion &amp; Sheets Bridge</h2>
                      <p className="text-xs text-slate-500">
                        Real-time webhook &amp; bi-directional sync stream
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                      Live
                    </span>
                  </div>

                  <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[280px]">
                    {syncLogs.length === 0 ? (
                      <p className="text-xs text-slate-400 py-8 text-center">
                        No sync events yet for this tenant.
                      </p>
                    ) : (
                      syncLogs.slice(0, 8).map((log) => (
                        <div
                          key={log.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-semibold uppercase">
                              {log.direction === 'bidirectional'
                                ? 'TWO-WAY <-> SHEETS'
                                : log.direction === 'push'
                                  ? 'PUSH -> GOOGLE SHEETS'
                                  : 'PULL <- GOOGLE SHEETS'}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatRelativeTime(log.createdAt)}
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-200 font-medium text-[11px] mt-1.5 leading-snug">
                            {log.summary}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* COUNSELOR LEADERBOARD & SLA COMPLIANCE TABLE */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-x-auto">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base font-bold">Counselor Leaderboard &amp; SLA Compliance</h2>
                    <p className="text-xs text-slate-500">
                      {activeTenant.slaMinutes}-minute first-response SLA tracking across regional country specialists
                    </p>
                  </div>
                  {breachedLeads.length > 0 && (
                    <button
                      type="button"
                      onClick={() => navigate(`/leads/${breachedLeads[0].id}`)}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Resolve Breached Lead: {breachedLeads[0].fullName}</span>
                    </button>
                  )}
                </div>

                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 text-xs uppercase">
                      <th className="py-3 pr-4">Counselor</th>
                      <th className="py-3 px-4">Country Desk</th>
                      <th className="py-3 px-4">Assigned Leads</th>
                      <th className="py-3 px-4">Avg First Contact</th>
                      <th className="py-3 px-4">SLA Compliance</th>
                      <th className="py-3 pl-4 text-right">Enrolled / Visas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {metrics.counselorLeaderboard.map((row, idx) => {
                      const initials = row.counselor.fullName
                        .split(' ')
                        .map((p) => p[0])
                        .join('')
                        .slice(0, 2);
                      const badgeBg = ['bg-indigo-600', 'bg-emerald-600', 'bg-amber-600', 'bg-sky-600'][
                        idx % 4
                      ];
                      return (
                        <tr
                          key={row.counselor.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-3.5 pr-4">
                            <div className="flex items-center gap-2.5">
                              {row.counselor.avatarUrl ? (
                                <img
                                  src={row.counselor.avatarUrl}
                                  alt={row.counselor.fullName}
                                  className="w-8 h-8 rounded-full object-cover shrink-0"
                                />
                              ) : (
                                <div
                                  className={`w-8 h-8 rounded-full ${badgeBg} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                                >
                                  {initials}
                                </div>
                              )}
                              <div>
                                <p className="font-bold">{row.counselor.fullName}</p>
                                <p className="text-[11px] text-slate-500 capitalize">
                                  {row.counselor.role.replace('_', ' ')}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1">
                              {row.counselor.specialtyCountries.map((sp) => (
                                <span
                                  key={sp}
                                  className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-medium"
                                >
                                  {COUNTRY_FLAGS[sp]} {sp}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-semibold tabular-nums">
                            {row.assignedCount} active
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold text-xs tabular-nums">
                              {row.avgResponseMinutes} mins
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <div className="w-24 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500"
                                  style={{ width: `${row.slaCompliancePct}%` }}
                                />
                              </div>
                              <span className="font-bold text-xs tabular-nums">
                                {row.slaCompliancePct}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 pl-4 text-right font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums">
                            {row.enrolledCount} Visas
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}
      </div>
    </WorkspaceShell>
  );
}
