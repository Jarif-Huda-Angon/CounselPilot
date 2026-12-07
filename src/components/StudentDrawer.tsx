import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  Send,
  UserCheck,
  Bot,
  FileCheck2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import {
  fetchLeadDetail,
  postLeadMessage,
  regenerateLeadBrief,
  updateLead,
  type LeadDetailResponse,
} from '../lib/api.ts';
import { computeSlaStatus } from '../shared/scoring.ts';
import {
  LEAD_STAGES,
  type DegreeLevel,
  type Lead,
  type LeadStage,
  type TargetCountry,
  type User,
} from '../shared/types.ts';
import { useToast } from './Toast.tsx';

interface StudentDrawerProps {
  leadId: string;
  counselors: User[];
  onClose: () => void;
  onLeadUpdated: (updatedLead: Lead) => void;
}

type DrawerTab = 'brief' | 'chat' | 'docs';

export function StudentDrawer({ leadId, counselors, onClose, onLeadUpdated }: StudentDrawerProps) {
  const { pushToast } = useToast();
  const [tab, setTab] = useState<DrawerTab>('brief');
  const [detail, setDetail] = useState<LeadDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [regenBrief, setRegenBrief] = useState(false);
  const [copiedPortal, setCopiedPortal] = useState(false);

  // Editable profile fields
  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [targetCountry, setTargetCountry] = useState<TargetCountry>('UK');
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>('Masters');
  const [lastGpa, setLastGpa] = useState('');
  const [englishTestStatus, setEnglishTestStatus] = useState('');
  const [annualBudgetUsd, setAnnualBudgetUsd] = useState('0');
  const [targetIntake, setTargetIntake] = useState('');
  const [assignedCounselorId, setAssignedCounselorId] = useState('');
  const [notes, setNotes] = useState('');

  // Chat state
  const [counselorMsg, setCounselorMsg] = useState('');
  const [simStudentMsg, setSimStudentMsg] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const hydrateFields = (data: LeadDetailResponse) => {
    setDetail(data);
    setFullName(data.lead.fullName);
    setWhatsappNumber(data.lead.whatsappNumber);
    setTargetCountry(data.lead.targetCountry);
    setDegreeLevel(data.lead.degreeLevel);
    setLastGpa(data.lead.lastGpa);
    setEnglishTestStatus(data.lead.englishTestStatus);
    setAnnualBudgetUsd(String(data.lead.annualBudgetUsd));
    setTargetIntake(data.lead.targetIntake);
    setAssignedCounselorId(data.lead.assignedCounselorId || '');
    setNotes(data.lead.notes || '');
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchLeadDetail(leadId)
      .then((res) => {
        if (!cancelled) hydrateFields(res);
      })
      .catch((err) => {
        if (!cancelled) {
          pushToast({
            title: 'Could not load student record',
            description: err instanceof Error ? err.message : 'Unknown error',
            variant: 'error',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [leadId, pushToast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSavingProfile(true);
    try {
      const res = await updateLead(detail.lead.id, {
        fullName,
        whatsappNumber,
        targetCountry,
        degreeLevel,
        lastGpa,
        englishTestStatus,
        annualBudgetUsd: Number(annualBudgetUsd) || 0,
        targetIntake,
        assignedCounselorId: assignedCounselorId || null,
        notes,
      });
      hydrateFields(res.detail);
      onLeadUpdated(res.lead);
      pushToast({
        title: 'Student profile updated',
        description: `Score recalculated (${res.lead.aiScore}/100 · ${res.lead.temperature}) & synced to Google Sheets.`,
      });
    } catch (err) {
      pushToast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save profile',
        variant: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleStageChange = async (nextStage: LeadStage) => {
    if (!detail) return;
    try {
      const res = await updateLead(detail.lead.id, { stage: nextStage });
      hydrateFields(res.detail);
      onLeadUpdated(res.lead);
      pushToast({ title: `Moved to ${nextStage}` });
    } catch (err) {
      pushToast({
        title: 'Stage update failed',
        description: err instanceof Error ? err.message : 'Error updating stage',
        variant: 'error',
      });
    }
  };

  const handleToggleTakeover = async () => {
    if (!detail) return;
    const nextVal = !detail.lead.aiTakeover;
    try {
      const res = await updateLead(detail.lead.id, { aiTakeover: nextVal });
      hydrateFields(res.detail);
      onLeadUpdated(res.lead);
      pushToast({
        title: nextVal ? 'Counselor took over from AI' : 'AI Co-Pilot resumed auto-replies',
      });
    } catch (err) {
      pushToast({
        title: 'Toggle failed',
        description: err instanceof Error ? err.message : 'Error toggling AI takeover',
        variant: 'error',
      });
    }
  };

  const handleRegenerateBrief = async () => {
    if (!detail) return;
    setRegenBrief(true);
    try {
      const res = await regenerateLeadBrief(detail.lead.id);
      setDetail((prev) => (prev ? { ...prev, lead: res.lead } : prev));
      onLeadUpdated(res.lead);
      pushToast({ title: 'AI Handoff Brief refreshed' });
    } catch (err) {
      pushToast({
        title: 'Brief regeneration failed',
        description: err instanceof Error ? err.message : 'Error regenerating brief',
        variant: 'error',
      });
    } finally {
      setRegenBrief(false);
    }
  };

  const handleSendMessage = async (senderType: 'Counselor' | 'Student', bodyText: string) => {
    if (!detail || !bodyText.trim() || sendingMsg) return;
    setSendingMsg(true);
    try {
      const res = await postLeadMessage(detail.lead.id, {
        senderType,
        channel: 'WhatsApp',
        body: bodyText.trim(),
      });
      hydrateFields(res.detail);
      onLeadUpdated(res.detail.lead);
      if (senderType === 'Counselor') setCounselorMsg('');
      else setSimStudentMsg('');
    } catch (err) {
      pushToast({
        title: 'Message failed',
        description: err instanceof Error ? err.message : 'Unable to send message',
        variant: 'error',
      });
    } finally {
      setSendingMsg(false);
    }
  };

  const copyPortalLink = async () => {
    if (!detail) return;
    const url = `${window.location.origin}/portal/${detail.lead.magicPortalToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPortal(true);
      pushToast({ title: 'Student Magic Upload Link copied', description: url });
      setTimeout(() => setCopiedPortal(false), 2500);
    } catch {
      pushToast({ title: 'Magic Portal URL', description: url });
    }
  };

  const lead = detail?.lead;
  const sla = lead ? computeSlaStatus(lead) : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />

      <section
        role="dialog"
        aria-modal="true"
        aria-label={lead ? `Student 360° profile for ${lead.fullName}` : 'Student 360° profile'}
        className="relative z-10 w-full max-w-2xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col h-full overflow-hidden"
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          {loading || !lead ? (
            <div className="flex-1 space-y-2">
              <div className="h-5 w-48 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              <div className="h-3.5 w-72 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                  {lead.fullName}
                </h2>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-semibold tabular-nums ${
                    lead.temperature === 'Hot'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : lead.temperature === 'Warm'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {lead.aiScore}/100 · {lead.temperature}
                </span>
                {sla && !sla.isResolved && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium tabular-nums ${
                      sla.isBreached
                        ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                        : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    {sla.label}
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                <span>{lead.targetCountry}</span>
                <span aria-hidden="true">·</span>
                <span>{lead.degreeLevel}</span>
                <span aria-hidden="true">·</span>
                <span>{lead.targetIntake}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">${lead.annualBudgetUsd.toLocaleString()} USD/yr</span>
                <span aria-hidden="true">·</span>
                <span>{lead.whatsappNumber}</span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <label htmlFor="drawer-stage-select" className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Stage:
                </label>
                <select
                  id="drawer-stage-select"
                  value={lead.stage}
                  onChange={(e) => void handleStageChange(e.target.value as LeadStage)}
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-slate-100"
                >
                  {LEAD_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close student drawer"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Tabs */}
        <div
          role="tablist"
          aria-label="Student 360 views"
          className="px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center gap-6 overflow-x-auto"
        >
          {[
            { id: 'brief' as const, label: 'AI Handoff Brief & Profile' },
            { id: 'chat' as const, label: `Omnichannel Chat (${detail?.messages.length ?? 0})` },
            { id: 'docs' as const, label: `Visa Documents (${detail?.documents.length ?? 0})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'border-sky-900 dark:border-sky-400 text-sky-900 dark:text-sky-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {!detail || loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading student 360° profile...</div>
          ) : tab === 'brief' ? (
            <div className="space-y-6">
              {/* 4-Bullet AI Handoff Brief */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      AI Counselor Handoff Brief
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Score breakdown: {detail.lead.scoreBreakdown.rationale}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRegenerateBrief()}
                    disabled={regenBrief}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${regenBrief ? 'animate-spin' : ''}`} />
                    <span>{regenBrief ? 'Refreshing...' : 'Regenerate Brief'}</span>
                  </button>
                </div>

                <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <li>
                    <strong className="text-slate-900 dark:text-slate-100">1. Academic Fit:</strong>{' '}
                    {detail.lead.aiHandoffBrief.academicFitSummary}
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-100">2. Budget Readiness (USD):</strong>{' '}
                    {detail.lead.aiHandoffBrief.budgetReadinessSummary}
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-100">3. Key Objections &amp; Risks:</strong>{' '}
                    {detail.lead.aiHandoffBrief.keyObjections}
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-100">4. Top 3 Partner Universities:</strong>{' '}
                    {detail.lead.aiHandoffBrief.recommendedUniversities.join(' · ')}
                  </li>
                </ul>
              </div>

              {/* Editable Student Profile Form */}
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Editable Student Profile
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="edit-name" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Full Name
                    </label>
                    <input
                      id="edit-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-phone" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      WhatsApp Number
                    </label>
                    <input
                      id="edit-phone"
                      type="text"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-country" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Target Country
                    </label>
                    <select
                      id="edit-country"
                      value={targetCountry}
                      onChange={(e) => setTargetCountry(e.target.value as TargetCountry)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    >
                      <option value="UK">UK</option>
                      <option value="Malaysia">Malaysia</option>
                      <option value="Australia">Australia</option>
                      <option value="Canada">Canada</option>
                      <option value="USA">USA</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="edit-degree" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Degree Level
                    </label>
                    <select
                      id="edit-degree"
                      value={degreeLevel}
                      onChange={(e) => setDegreeLevel(e.target.value as DegreeLevel)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    >
                      <option value="Foundation">Foundation</option>
                      <option value="Bachelors">Bachelors</option>
                      <option value="Masters">Masters</option>
                      <option value="PhD">PhD</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="edit-gpa" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Last GPA
                    </label>
                    <input
                      id="edit-gpa"
                      type="text"
                      value={lastGpa}
                      onChange={(e) => setLastGpa(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-english" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      English Test Status
                    </label>
                    <input
                      id="edit-english"
                      type="text"
                      value={englishTestStatus}
                      onChange={(e) => setEnglishTestStatus(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-budget" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Annual Tuition Budget (USD)
                    </label>
                    <input
                      id="edit-budget"
                      type="number"
                      value={annualBudgetUsd}
                      onChange={(e) => setAnnualBudgetUsd(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-intake" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Target Intake
                    </label>
                    <input
                      id="edit-intake"
                      type="text"
                      value={targetIntake}
                      onChange={(e) => setTargetIntake(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-counselor" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Assigned Counselor
                  </label>
                  <select
                    id="edit-counselor"
                    value={assignedCounselorId}
                    onChange={(e) => setAssignedCounselorId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {counselors.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.specialtyCountries.join(', ')})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="edit-notes" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Counselor Notes
                  </label>
                  <textarea
                    id="edit-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-sky-900 hover:bg-sky-800 dark:bg-sky-700 dark:hover:bg-sky-600 rounded-lg transition-colors"
                  >
                    {savingProfile ? 'Saving & Rescoring...' : 'Save Profile'}
                  </button>
                </div>
              </form>
            </div>
          ) : tab === 'chat' ? (
            <div className="space-y-4">
              {/* Take Over from AI Bar */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  {detail.lead.aiTakeover ? (
                    <UserCheck className="w-4 h-4 text-sky-900 dark:text-sky-400 shrink-0" />
                  ) : (
                    <Bot className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {detail.lead.aiTakeover ? 'Human Counselor Mode Active' : 'CounselPilot AI Co-Pilot Active'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {detail.lead.aiTakeover
                        ? 'AI auto-replies paused; counselor handles WhatsApp directly.'
                        : 'AI automatically replies to incoming student WhatsApp queries.'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleTakeover()}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    detail.lead.aiTakeover
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                      : 'bg-sky-900 text-white hover:bg-sky-800'
                  }`}
                >
                  {detail.lead.aiTakeover ? 'Resume AI Co-Pilot' : 'Take Over from AI'}
                </button>
              </div>

              {/* Message Thread */}
              <div className="space-y-3 max-h-80 overflow-y-auto p-1">
                {detail.messages.map((msg) => {
                  const isStudent = msg.senderType === 'Student';
                  const isAi = msg.senderType === 'CounselPilot AI';
                  return (
                    <div key={msg.id} className={`flex flex-col ${isStudent ? 'items-start' : 'items-end'}`}>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1.5">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{msg.senderName}</span>
                        <span>·</span>
                        <span>{msg.senderType}</span>
                        <span>·</span>
                        <span>{msg.channel}</span>
                      </div>
                      <div
                        className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed border ${
                          isStudent
                            ? 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                            : isAi
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-slate-900 dark:text-slate-100'
                              : 'bg-sky-900 border-sky-900 text-white'
                        }`}
                      >
                        {msg.body}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick WhatsApp Templates */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Quick WhatsApp Templates
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    {
                      label: 'Request Transcripts',
                      body: `Hi ${detail.lead.fullName.split(' ')[0]}, please upload your academic transcripts & passport scan via your secure portal link so we can apply this week.`,
                    },
                    {
                      label: 'Book Counseling Call',
                      body: `Hi ${detail.lead.fullName.split(' ')[0]}, let’s hop on a 15-min call today to finalize your top 3 ${detail.lead.targetCountry} universities for ${detail.lead.targetIntake}.`,
                    },
                    {
                      label: 'Share Tuition Breakdown',
                      body: `With your $${detail.lead.annualBudgetUsd.toLocaleString()} USD budget, ${detail.lead.aiHandoffBrief.recommendedUniversities[0]} fits well after merit scholarship. Shall I lock your shortlist?`,
                    },
                  ].map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => setCounselorMsg(tpl.body)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Counselor Reply Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendMessage('Counselor', counselorMsg);
                }}
                className="flex gap-2"
              >
                <label htmlFor="counselor-reply-input" className="sr-only">
                  Send WhatsApp reply as Counselor
                </label>
                <input
                  id="counselor-reply-input"
                  type="text"
                  value={counselorMsg}
                  onChange={(e) => setCounselorMsg(e.target.value)}
                  placeholder="Reply as counselor on WhatsApp..."
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !counselorMsg.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-900 hover:bg-sky-800 disabled:opacity-50 rounded-lg whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>

              {/* Live Student Message Simulator */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendMessage('Student', simStudentMsg);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2"
              >
                <label
                  htmlFor="sim-student-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Live Demo Simulator — Simulate Incoming Student Reply
                </label>
                <div className="flex gap-2">
                  <input
                    id="sim-student-input"
                    type="text"
                    value={simStudentMsg}
                    onChange={(e) => setSimStudentMsg(e.target.value)}
                    placeholder="e.g. Does Hertfordshire accept MOI letter or require IELTS?"
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg || !simStudentMsg.trim()}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    Simulate Student
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {detail.lead.targetCountry} {detail.lead.degreeLevel} Visa Checklist
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Share the passwordless magic link so {detail.lead.fullName.split(' ')[0]} can upload &amp; verify
                    documents.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void copyPortalLink()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-sky-900 hover:bg-sky-800 text-white transition-colors whitespace-nowrap"
                  >
                    {copiedPortal ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedPortal ? 'Copied Link' : 'Copy Student Magic Upload Link'}</span>
                  </button>
                  <Link
                    to={`/portal/${detail.lead.magicPortalToken}`}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <span>Open Portal</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
                {detail.documents.map((doc) => (
                  <div key={doc.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                          {doc.docTitle}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{doc.description}</p>
                      {doc.fileName && (
                        <div className="text-xs font-mono text-slate-700 dark:text-slate-300 pt-1">
                          File: {doc.fileName}
                        </div>
                      )}
                      {doc.aiVerificationNotes && (
                        <div className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 rounded px-2.5 py-1.5 border border-slate-200 dark:border-slate-800 mt-1">
                          {doc.aiVerificationNotes}
                        </div>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap shrink-0 ${
                        doc.status === 'AI Verified'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : doc.status === 'Rejected'
                            ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                            : doc.status === 'Uploaded'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {doc.status === 'AI Verified' ? (
                        <FileCheck2 className="w-3.5 h-3.5" />
                      ) : doc.status === 'Rejected' ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : null}
                      <span>{doc.status}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
