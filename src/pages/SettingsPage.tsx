import React, { useEffect, useState } from 'react';
import { Copy, Check, RefreshCw, Save } from 'lucide-react';
import { CrmShell } from '../components/CrmShell.tsx';
import { useToast } from '../components/Toast.tsx';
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
  const [settings, setSettings] = useState<IntegrationSettings | null>(null);
  const [syncLogs, setSyncLogs] = useState<SheetSyncLogEntry[]>([]);
  const [sheetRows, setSheetRows] = useState<SheetRowMirror[]>([]);
  const [editedRowMap, setEditedRowMap] = useState<Record<string, { stage?: LeadStage; notes?: string }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Form states
  const [phoneId, setPhoneId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [verifyToken, setVerifyToken] = useState('');
  const [sheetId, setSheetId] = useState('');
  const [sheetTab, setSheetTab] = useState('');
  const [liveSheetSync, setLiveSheetSync] = useState(true);
  const [slaMinutes, setSlaMinutes] = useState('15');
  const [slaEscalate, setSlaEscalate] = useState(true);
  const [roundRobin, setRoundRobin] = useState(true);

  const hydrate = (res: {
    settings: IntegrationSettings;
    syncLogs: SheetSyncLogEntry[];
    sheetRows: SheetRowMirror[];
  }) => {
    setSettings(res.settings);
    setSyncLogs(res.syncLogs);
    setSheetRows(res.sheetRows);
    setPhoneId(res.settings.whatsappPhoneNumberId);
    setWabaId(res.settings.whatsappBusinessAccountId);
    setAccessToken(res.settings.whatsappAccessTokenMasked);
    setVerifyToken(res.settings.whatsappVerifyToken);
    setSheetId(res.settings.googleSheetId);
    setSheetTab(res.settings.googleSheetTabName);
    setLiveSheetSync(res.settings.liveSheetSync);
    setSlaMinutes(String(res.settings.slaResponseMinutes));
    setSlaEscalate(res.settings.slaAutoEscalate);
    setRoundRobin(res.settings.autoAssignRoundRobin);
  };

  useEffect(() => {
    setLoading(true);
    fetchSettings()
      .then(hydrate)
      .catch((err) =>
        pushToast({
          title: 'Failed to load settings',
          description: err instanceof Error ? err.message : 'Unknown error',
          variant: 'error',
        }),
      )
      .finally(() => setLoading(false));
  }, [pushToast]);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateSettings({
        whatsappPhoneNumberId: phoneId,
        whatsappBusinessAccountId: wabaId,
        whatsappAccessToken: accessToken,
        whatsappVerifyToken: verifyToken,
        googleSheetId: sheetId,
        googleSheetTabName: sheetTab,
        liveSheetSync,
        slaResponseMinutes: Number(slaMinutes) || 15,
        slaAutoEscalate: slaEscalate,
        autoAssignRoundRobin: roundRobin,
      });
      setSettings(res.settings);
      setAccessToken(res.settings.whatsappAccessTokenMasked);
      pushToast({
        title: 'Integration & SLA settings saved',
        description: `SLA threshold: ${res.settings.slaResponseMinutes} min · Live Sheet Sync: ${
          res.settings.liveSheetSync ? 'On' : 'Off'
        }`,
      });
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save settings',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const editedRows = Object.entries(editedRowMap).map(([leadId, edits]) => ({
        leadId,
        ...edits,
      }));
      const res = await syncSheetsNow(editedRows.length > 0 ? editedRows : undefined);
      setSyncLogs(res.syncLogs);
      setSheetRows(res.sheetRows);
      setEditedRowMap({});
      pushToast({
        title: 'Google Sheets Sync Complete',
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

  const copyWebhook = async () => {
    const url = settings?.whatsappWebhookUrl || `${window.location.origin}/api/v1/leads/ingest`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedWebhook(true);
      pushToast({ title: 'Webhook URL copied', description: url });
      setTimeout(() => setCopiedWebhook(false), 2500);
    } catch {
      pushToast({ title: 'Webhook URL', description: url });
    }
  };

  return (
    <CrmShell
      breadcrumb="Integrations & Google Sheets Bridge"
      actions={
        <button
          type="button"
          onClick={() => void handleSyncNow()}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-900 hover:bg-sky-800 dark:bg-sky-700 dark:hover:bg-sky-600 text-white transition-colors whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
        </button>
      }
    >
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Integrations, Two-Way Sheets Bridge &amp; SLA Rules
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Configure Meta WhatsApp Cloud API webhooks, two-way Google Sheets synchronization, and counselor response
            thresholds.
          </p>
        </div>

        {loading ? (
          <div className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        ) : (
          <form onSubmit={handleSaveAll} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Meta WhatsApp Cloud API Card */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    Meta WhatsApp Cloud API
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Receives incoming student inquiries and Meta Lead Ads directly into New Inquiry.
                  </p>
                </div>

                <div>
                  <label htmlFor="wa-webhook" className="block text-xs font-semibold mb-1">
                    Ingestion Webhook URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="wa-webhook"
                      type="text"
                      readOnly
                      value={settings?.whatsappWebhookUrl || ''}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-700 dark:text-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => void copyWebhook()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
                    >
                      {copiedWebhook ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="wa-phone-id" className="block text-xs font-semibold mb-1">
                      Phone Number ID
                    </label>
                    <input
                      id="wa-phone-id"
                      type="text"
                      value={phoneId}
                      onChange={(e) => setPhoneId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="wa-waba-id" className="block text-xs font-semibold mb-1">
                      Business Account ID
                    </label>
                    <input
                      id="wa-waba-id"
                      type="text"
                      value={wabaId}
                      onChange={(e) => setWabaId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="wa-token" className="block text-xs font-semibold mb-1">
                      Permanent Access Token
                    </label>
                    <input
                      id="wa-token"
                      type="text"
                      value={accessToken}
                      onChange={(e) => setAccessToken(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="wa-verify" className="block text-xs font-semibold mb-1">
                      Webhook Verify Token
                    </label>
                    <input
                      id="wa-verify"
                      type="text"
                      value={verifyToken}
                      onChange={(e) => setVerifyToken(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>
              </section>

              {/* Two-Way Google Sheets Sync & SLA Timer Rules */}
              <div className="space-y-6">
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                        Two-Way Google Sheets Sync
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Pushes new leads &amp; Kanban moves and pulls manual spreadsheet updates.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0">
                      <input
                        type="checkbox"
                        checked={liveSheetSync}
                        onChange={(e) => setLiveSheetSync(e.target.checked)}
                        className="rounded border-slate-300 text-sky-900"
                      />
                      <span>Live Sync</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="gs-id" className="block text-xs font-semibold mb-1">
                        Google Sheet ID
                      </label>
                      <input
                        id="gs-id"
                        type="text"
                        value={sheetId}
                        onChange={(e) => setSheetId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="gs-tab" className="block text-xs font-semibold mb-1">
                        Worksheet Tab Name
                      </label>
                      <input
                        id="gs-tab"
                        type="text"
                        value={sheetTab}
                        onChange={(e) => setSheetTab(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                      />
                    </div>
                  </div>
                </section>

                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      SLA Timer &amp; Routing Rules
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <div>
                      <label htmlFor="sla-mins" className="block text-xs font-semibold mb-1">
                        First-Contact SLA (Minutes)
                      </label>
                      <input
                        id="sla-mins"
                        type="number"
                        min={5}
                        max={120}
                        value={slaMinutes}
                        onChange={(e) => setSlaMinutes(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer pb-2 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={slaEscalate}
                        onChange={(e) => setSlaEscalate(e.target.checked)}
                      />
                      <span>Highlight SLA Breaches</span>
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer pb-2 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={roundRobin}
                        onChange={(e) => setRoundRobin(e.target.checked)}
                      />
                      <span>Auto-Assign Round Robin</span>
                    </label>
                  </div>
                </section>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-sky-900 hover:bg-sky-800 dark:bg-sky-700 dark:hover:bg-sky-600 text-white transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Integration Settings'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Two-Way Sheet Mirror Preview & Sync Log */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Editable Sheet Bridge Preview */}
          <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Live Google Sheet Mirror ({sheetTab || 'Leads'})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Edit a stage or note below and click &ldquo;Sync Now&rdquo; to pull spreadsheet edits back into
                  Kanban.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSyncNow()}
                disabled={syncing}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Pull Sheet Edits
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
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
                        <td className="py-2 pr-2 font-mono tabular-nums text-slate-400">{row.rowNumber}</td>
                        <td className="py-2 px-2 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {row.fullName}
                        </td>
                        <td className="py-2 px-2 text-slate-600 dark:text-slate-400">{row.targetCountry}</td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums">{row.aiScore}</td>
                        <td className="py-2 px-2">
                          <select
                            aria-label={`Sheet stage for ${row.fullName}`}
                            value={currentStage}
                            onChange={(e) =>
                              setEditedRowMap((prev) => ({
                                ...prev,
                                [row.leadId]: { ...prev[row.leadId], stage: e.target.value as LeadStage },
                              }))
                            }
                            className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-[11px]"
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
                            className="w-full min-w-[160px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-[11px]"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Sync Activity Log */}
          <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Google Sheets Sync Log
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recent bidirectional sync events and latencies
              </p>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto">
              {syncLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {log.direction.toUpperCase()} · {log.status.toUpperCase()}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {log.latencyMs}ms · +{log.rowsPushed} / -{log.rowsPulled}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{log.summary}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </CrmShell>
  );
}
