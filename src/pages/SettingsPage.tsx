import { useCallback, useEffect, useState } from 'react';
import { Check, Code2, Copy, MessageSquare, RefreshCw, Zap } from 'lucide-react';
import { SchemaModal } from '../components/SchemaModal.tsx';
import { useToast } from '../components/Toast.tsx';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { useTenant } from '../context/TenantContext.tsx';
import {
  fetchSettings,
  syncSheetsNow,
  updateSettings,
  type SheetRowMirror,
} from '../lib/api.ts';
import {
  LEAD_STAGES,
  type IntegrationSettings,
  type LeadStage,
  type SheetSyncLogEntry,
} from '../shared/types.ts';

export function SettingsPage() {
  const { pushToast } = useToast();
  const { activeTenantId, activeTenant, lastRefreshKey, simulateWebhookIngest, triggerWorkspaceRefresh } =
    useTenant();

  const [settings, setSettings] = useState<IntegrationSettings | null>(null);
  const [syncLogs, setSyncLogs] = useState<SheetSyncLogEntry[]>([]);
  const [sheetRows, setSheetRows] = useState<SheetRowMirror[]>([]);
  const [editedRowMap, setEditedRowMap] = useState<Record<string, { stage?: LeadStage; notes?: string }>>({});
  const [loading, setLoading] = useState(true);
  const [savingSheets, setSavingSheets] = useState(false);
  const [savingApi, setSavingApi] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [showSchema, setShowSchema] = useState(false);

  // Editable form inputs
  const [sheetIdInput, setSheetIdInput] = useState('');
  const [sheetTabInput, setSheetTabInput] = useState('');
  const [liveSheetSync, setLiveSheetSync] = useState(true);
  const [phoneIdInput, setPhoneIdInput] = useState('');
  const [slaInput, setSlaInput] = useState(15);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetchSettings(activeTenantId);
      setSettings(res.settings);
      setSyncLogs(res.syncLogs);
      setSheetRows(res.sheetRows);
      setSheetIdInput(res.settings.googleSheetId);
      setSheetTabInput(res.settings.googleSheetTabName);
      setLiveSheetSync(res.settings.liveSheetSync);
      setPhoneIdInput(res.settings.whatsappPhoneNumberId);
      setSlaInput(res.settings.slaResponseMinutes);
    } catch (err) {
      pushToast({
        title: 'Failed to load integration settings',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, pushToast]);

  useEffect(() => {
    setLoading(true);
    void loadSettings();
  }, [loadSettings, lastRefreshKey]);

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/v1/leads/ingest`
      : settings?.whatsappWebhookUrl || '/api/v1/leads/ingest';

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      pushToast({ title: 'Webhook URL copied', description: webhookUrl });
      setTimeout(() => setCopiedWebhook(false), 2500);
    } catch {
      pushToast({ title: 'Webhook URL', description: webhookUrl });
    }
  };

  const handleToggleLiveSync = async (checked: boolean) => {
    setLiveSheetSync(checked);
    try {
      const res = await updateSettings({ liveSheetSync: checked }, activeTenantId);
      setSettings(res.settings);
      pushToast({
        title: `Two-Way Live Sync ${checked ? 'Enabled' : 'Paused'}`,
        description: `${activeTenant?.name || activeTenantId} • Sheet ${res.settings.googleSheetId}`,
      });
    } catch (err) {
      pushToast({
        title: 'Failed to update Live Sync',
        description: err instanceof Error ? err.message : 'Unable to save setting',
        variant: 'error',
      });
    }
  };

  const handleSaveSheetId = async () => {
    setSavingSheets(true);
    try {
      const res = await updateSettings(
        {
          googleSheetId: sheetIdInput,
          googleSheetTabName: sheetTabInput,
          liveSheetSync,
        },
        activeTenantId,
      );
      setSettings(res.settings);
      pushToast({
        title: 'Google Sheet ID saved',
        description: `Spreadsheet ${res.settings.googleSheetId} (${res.settings.googleSheetTabName})`,
      });
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save Google Sheet settings',
        variant: 'error',
      });
    } finally {
      setSavingSheets(false);
    }
  };

  const handleSaveApiAndSla = async () => {
    setSavingApi(true);
    try {
      const res = await updateSettings(
        {
          whatsappPhoneNumberId: phoneIdInput,
          slaResponseMinutes: slaInput,
        },
        activeTenantId,
      );
      setSettings(res.settings);
      triggerWorkspaceRefresh();
      pushToast({
        title: 'API & SLA rules saved',
        description: `Phone ID: ${res.settings.whatsappPhoneNumberId} • SLA: ${res.settings.slaResponseMinutes} mins`,
      });
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save API & SLA rules',
        variant: 'error',
      });
    } finally {
      setSavingApi(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const editedRows = Object.entries(editedRowMap).map(([leadId, edits]) => ({
        leadId,
        ...edits,
      }));
      const res = await syncSheetsNow(editedRows.length > 0 ? editedRows : undefined, activeTenantId);
      setSyncLogs(res.syncLogs);
      setSheetRows(res.sheetRows);
      setEditedRowMap({});
      triggerWorkspaceRefresh();
      pushToast({
        title: 'Two-Way Google Sheets Sync Complete',
        description: res.log.summary,
      });
    } catch (err) {
      pushToast({
        title: 'Sync failed',
        description: err instanceof Error ? err.message : 'Sync error',
        variant: 'error',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSendTestWebhook = async () => {
    if (simulating) return;
    setSimulating(true);
    try {
      const res = await simulateWebhookIngest();
      pushToast({
        title: `${res.lead.fullName} ingested via Webhook`,
        description: `${res.syncMessage} AI Score: ${res.lead.aiScore}/100`,
      });
      await loadSettings();
    } catch (err) {
      pushToast({
        title: 'Webhook test failed',
        description: err instanceof Error ? err.message : 'Unable to send test payload',
        variant: 'error',
      });
    } finally {
      setSimulating(false);
    }
  };

  return (
    <WorkspaceShell>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Integrations, Webhooks &amp; Two-Way Google Sheets Bridge
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Tenant Isolation ID: <code className="font-mono text-indigo-600 dark:text-indigo-400">{activeTenantId}</code>
              {activeTenant ? ` • ${activeTenant.name}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowSchema(true)}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Code2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>View PostgreSQL &amp; RLS Schema</span>
          </button>
        </div>

        {loading ? (
          <div className="h-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        ) : (
          <>
            <div className="grid md:grid-cols-2 gap-6">
              {/* Card 1: Two-Way Google Sheets Sync */}
              <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-extrabold shrink-0">
                      GS
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Two-Way Google Sheets Sync
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Pushes new leads, AI scores &amp; Kanban moves; pulls manual sheet edits
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold shrink-0">
                    <input
                      type="checkbox"
                      checked={liveSheetSync}
                      onChange={(e) => void handleToggleLiveSync(e.target.checked)}
                      className="accent-emerald-600 w-4 h-4"
                    />
                    <span>Live Sync</span>
                  </label>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="gs-id" className="block font-bold text-slate-500 mb-1">
                        Google Spreadsheet ID
                      </label>
                      <input
                        id="gs-id"
                        type="text"
                        value={sheetIdInput}
                        onChange={(e) => setSheetIdInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="gs-tab" className="block font-bold text-slate-500 mb-1">
                        Tab Name
                      </label>
                      <input
                        id="gs-tab"
                        type="text"
                        value={sheetTabInput}
                        onChange={(e) => setSheetTabInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={savingSheets}
                      onClick={() => void handleSaveSheetId()}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold transition-colors"
                    >
                      {savingSheets ? 'Saving...' : 'Save Sheet ID'}
                    </button>
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={() => void handleSyncNow()}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Card 2: Meta WhatsApp Cloud API & Lead Ingestion Webhook */}
              <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Meta WhatsApp Cloud API &amp; Webhook
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ingests Website Forms, Meta Lead Ads &amp; WhatsApp messages
                    </p>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label htmlFor="wa-webhook" className="block font-bold text-slate-500 mb-1">
                      Unified Lead Ingestion Webhook URL
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="wa-webhook"
                        type="text"
                        readOnly
                        value={webhookUrl}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCopyWebhook()}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {copiedWebhook ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="wa-phone-id" className="block font-bold text-slate-500 mb-1">
                        WhatsApp Phone ID
                      </label>
                      <input
                        id="wa-phone-id"
                        type="text"
                        value={phoneIdInput}
                        onChange={(e) => setPhoneIdInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="sla-mins" className="block font-bold text-slate-500 mb-1">
                        First-Contact SLA (Mins)
                      </label>
                      <input
                        id="sla-mins"
                        type="number"
                        min={5}
                        max={120}
                        value={slaInput}
                        onChange={(e) => setSlaInput(Number(e.target.value) || 15)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-xs tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={savingApi}
                      onClick={() => void handleSaveApiAndSla()}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold transition-colors"
                    >
                      {savingApi ? 'Saving...' : 'Save API & SLA Rules'}
                    </button>
                    <button
                      type="button"
                      disabled={simulating}
                      onClick={() => void handleSendTestWebhook()}
                      className="px-4 py-2 rounded-xl border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>{simulating ? 'Sending...' : 'Send Test Webhook Payload'}</span>
                    </button>
                  </div>
                </div>
              </section>
            </div>

            {/* Live Two-Way Google Sheet Mirror + Sync Audit Log */}
            <div className="grid lg:grid-cols-12 gap-6">
              <section className="lg:col-span-8 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Live Google Sheet Mirror ({sheetTabInput || 'Leads_Master'})
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Edit any Stage or Note below and click &ldquo;Pull Sheet Edits&rdquo; to sync back to Kanban.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={() => void handleSyncNow()}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
                  >
                    Pull Sheet Edits
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="py-2 pr-2">Row</th>
                        <th className="py-2 px-2">Student</th>
                        <th className="py-2 px-2">Country</th>
                        <th className="py-2 px-2 text-right">Score</th>
                        <th className="py-2 px-2">Stage (Two-Way)</th>
                        <th className="py-2 pl-2">Sheet Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {sheetRows.slice(0, 8).map((row) => {
                        const edited = editedRowMap[row.leadId];
                        const currentStage = edited?.stage ?? row.stage;
                        const currentNotes = edited?.notes ?? row.notes;
                        return (
                          <tr key={row.leadId}>
                            <td className="py-2 pr-2 font-mono tabular-nums text-slate-400">
                              {row.rowNumber}
                            </td>
                            <td className="py-2 px-2 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              {row.fullName}
                            </td>
                            <td className="py-2 px-2 text-slate-500 dark:text-slate-400">
                              {row.targetCountry}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-indigo-600 dark:text-indigo-400">
                              {row.aiScore}
                            </td>
                            <td className="py-2 px-2">
                              <select
                                aria-label={`Sheet stage for ${row.fullName}`}
                                value={currentStage}
                                onChange={(e) =>
                                  setEditedRowMap((prev) => ({
                                    ...prev,
                                    [row.leadId]: {
                                      ...prev[row.leadId],
                                      stage: e.target.value as LeadStage,
                                    },
                                  }))
                                }
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold"
                              >
                                {LEAD_STAGES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 pl-2">
                              <input
                                aria-label={`Sheet note for ${row.fullName}`}
                                type="text"
                                value={currentNotes}
                                onChange={(e) =>
                                  setEditedRowMap((prev) => ({
                                    ...prev,
                                    [row.leadId]: { ...prev[row.leadId], notes: e.target.value },
                                  }))
                                }
                                className="w-full min-w-[115px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px]"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Sync Audit Table */}
              <section className="lg:col-span-4 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Two-Way Google Sheets &amp; Webhook Sync Log
                </h3>
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {syncLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-mono text-[10px] font-bold uppercase shrink-0">
                          {log.direction}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300 break-words">
                          {log.summary}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {log.latencyMs}ms
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </div>

      {showSchema && <SchemaModal onClose={() => setShowSchema(false)} />}
    </WorkspaceShell>
  );
}
