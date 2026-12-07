import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  ExternalLink,
  FileCheck,
  GraduationCap,
  MessageSquare,
  Phone,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  fetchLeadDetail,
  postLeadMessage,
  regenerateLeadBrief,
  updateLead,
  verifyLeadDocument,
  type LeadDetailResponse,
} from '../lib/api.ts';
import { getRecommendedUniversityDetails } from '../shared/scoring.ts';
import {
  LEAD_STAGES,
  type DegreeLevel,
  type Lead,
  type LeadStage,
  type TargetCountry,
  type User,
} from '../shared/types.ts';
import { useToast } from './Toast.tsx';

const COUNTRY_FLAGS: Record<TargetCountry, string> = {
  UK: '🇬🇧',
  Malaysia: '🇲🇾',
  Australia: '🇦🇺',
  Canada: '🇨🇦',
  USA: '🇺🇸',
};

interface StudentDrawerProps {
  leadId: string;
  counselors: User[];
  onClose: () => void;
  onLeadUpdated: (lead: Lead) => void;
}

export function StudentDrawer({ leadId, counselors, onClose, onLeadUpdated }: StudentDrawerProps) {
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [detail, setDetail] = useState<LeadDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'brief' | 'chat' | 'docs'>('brief');

  // Editable Profile State
  const [targetCountry, setTargetCountry] = useState<TargetCountry>('UK');
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>('Bachelors');
  const [annualBudgetUsd, setAnnualBudgetUsd] = useState<number>(15000);
  const [englishTestStatus, setEnglishTestStatus] = useState<string>('');
  const [targetIntake, setTargetIntake] = useState<string>('May 2027');
  const [assignedCounselorId, setAssignedCounselorId] = useState<string>('');
  const [lastGpa, setLastGpa] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [regeneratingBrief, setRegeneratingBrief] = useState(false);

  // Chat Simulator State
  const [simMessage, setSimMessage] = useState('');
  const [simLoading, setSimLoading] = useState(false);

  // Docs Copy State
  const [copiedLink, setCopiedLink] = useState(false);
  const [verifyingDocId, setVerifyingDocId] = useState<string | null>(null);

  const syncLocalFields = (d: LeadDetailResponse) => {
    setTargetCountry(d.lead.targetCountry);
    setDegreeLevel(d.lead.degreeLevel);
    setAnnualBudgetUsd(d.lead.annualBudgetUsd);
    setEnglishTestStatus(d.lead.englishTestStatus);
    setTargetIntake(d.lead.targetIntake);
    setAssignedCounselorId(d.lead.assignedCounselorId || '');
    setLastGpa(d.lead.lastGpa);
    setNotes(d.lead.notes);
  };

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchLeadDetail(leadId);
      setDetail(res);
      syncLocalFields(res);
    } catch (err) {
      pushToast({
        title: 'Unable to open student dossier',
        description: err instanceof Error ? err.message : 'Lead not found.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [leadId, pushToast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const applyPatch = async (patch: Parameters<typeof updateLead>[1], toastTitle?: string) => {
    if (!detail) return;
    try {
      const res = await updateLead(detail.lead.id, patch);
      setDetail(res.detail);
      syncLocalFields(res.detail);
      onLeadUpdated(res.lead);
      if (toastTitle) {
        pushToast({ title: toastTitle, variant: 'success' });
      }
    } catch (err) {
      pushToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not update student profile.',
        variant: 'error',
      });
    }
  };

  const handleRegenerateBrief = async () => {
    if (!detail || regeneratingBrief) return;
    setRegeneratingBrief(true);
    try {
      const res = await regenerateLeadBrief(detail.lead.id);
      setDetail((prev) => (prev ? { ...prev, lead: res.lead } : prev));
      onLeadUpdated(res.lead);
      pushToast({
        title: 'AI Handoff Brief regenerated',
        description: '4-point academic, budget & partner university match updated.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Brief regeneration failed',
        description: err instanceof Error ? err.message : 'Unable to regenerate brief.',
        variant: 'error',
      });
    } finally {
      setRegeneratingBrief(false);
    }
  };

  const handleSendMessage = async (text: string, asCounselor: boolean) => {
    if (!detail || !text.trim() || simLoading) return;
    setSimMessage('');
    setSimLoading(true);
    try {
      if (asCounselor && !detail.lead.aiTakeover) {
        await updateLead(detail.lead.id, { aiTakeover: true });
      }
      const res = await postLeadMessage(detail.lead.id, {
        senderType: asCounselor ? 'Counselor' : 'Student',
        channel: 'WhatsApp',
        body: text.trim(),
      });
      setDetail(res.detail);
      onLeadUpdated(res.detail.lead);
      if (asCounselor) {
        pushToast({
          title: 'WhatsApp reply sent by Counselor',
          description: 'SLA marked met & AI Autopilot paused.',
          variant: 'info',
        });
      }
    } catch (err) {
      pushToast({
        title: 'Message failed',
        description: err instanceof Error ? err.message : 'Could not send message.',
        variant: 'error',
      });
    } finally {
      setSimLoading(false);
    }
  };

  const handleVerifyDoc = async (docId: string, docTitle: string) => {
    if (!detail) return;
    setVerifyingDocId(docId);
    try {
      const res = await verifyLeadDocument(detail.lead.id, docId);
      setDetail(res.detail);
      onLeadUpdated(res.lead);
      pushToast({
        title: `Verified: ${docTitle}`,
        description: 'Document status marked AI Verified & synced to Google Sheets.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Verification failed',
        description: err instanceof Error ? err.message : 'Unable to verify document.',
        variant: 'error',
      });
    } finally {
      setVerifyingDocId(null);
    }
  };

  const handleCopyMagicLink = () => {
    if (!detail) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://counselpilot.app';
    const url = `${origin}/portal/${detail.lead.magicPortalToken}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    pushToast({
      title: 'Magic Upload Link Copied!',
      description: `${url} — Ready to paste in WhatsApp`,
      variant: 'success',
    });
    setTimeout(() => setCopiedLink(false), 3000);
  };

  const lead = detail?.lead;
  const documents = detail?.documents || [];
  const messages = detail?.messages || [];
  const verifiedCount = documents.filter((d) => d.status === 'AI Verified').length;
  const uniDetails = lead
    ? lead.aiHandoffBrief.recommendedUniversityDetails ||
      getRecommendedUniversityDetails(lead.targetCountry, lead.degreeLevel)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Student 360 Dossier"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        {loading || !lead ? (
          <div className="p-8 space-y-4">
            <div className="flex justify-between items-center">
              <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              <button type="button" onClick={onClose} aria-label="Close Drawer" className="p-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="h-32 bg-slate-100 dark:bg-slate-800 rounded-2xl animate-pulse" />
            <div className="h-48 bg-slate-100 dark:bg-slate-800 rounded-2xl animate-pulse" />
          </div>
        ) : (
          <>
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 bg-slate-50/80 dark:bg-slate-900">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold">{lead.fullName}</h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold tabular-nums ${
                      lead.aiScore >= 75
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : lead.aiScore >= 45
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    AI Score: {lead.aiScore}/100 ({lead.temperature})
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> {lead.whatsappNumber}
                  </span>
                  <span>•</span>
                  <span>
                    {COUNTRY_FLAGS[lead.targetCountry]} {lead.targetCountry} ({lead.degreeLevel})
                  </span>
                  <span>•</span>
                  <span>Intake: {lead.targetIntake}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800"
                aria-label="Close Drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Stage Bar + Quick Actions */}
            <div className="px-5 py-2.5 bg-indigo-50/60 dark:bg-indigo-950/30 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="drawer-stage-select" className="font-bold text-slate-500">
                  Pipeline Stage:
                </label>
                <select
                  id="drawer-stage-select"
                  value={lead.stage}
                  onChange={(e) =>
                    applyPatch({ stage: e.target.value as LeadStage }, `Stage moved to ${e.target.value}`)
                  }
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-indigo-600 dark:text-indigo-400"
                >
                  {LEAD_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => navigate(`/portal/${lead.magicPortalToken}`)}
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Preview Student Upload Portal</span>
              </button>
            </div>

            {/* 360° Tabs */}
            <div className="px-5 border-b border-slate-200 dark:border-slate-800 flex gap-4 bg-white dark:bg-slate-900 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('brief')}
                className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'brief'
                    ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>AI Handoff Brief &amp; Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'chat'
                    ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Omnichannel Chat &amp; AI Co-Pilot</span>
                <span className="px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px]">
                  {messages.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('docs')}
                className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'docs'
                    ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <FileCheck className="w-4 h-4" />
                <span>Visa Docs Checklist</span>
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]">
                  {verifiedCount}/{documents.length}
                </span>
              </button>
            </div>

            {/* TAB BODY */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {activeTab === 'brief' && (
                <>
                  {/* Deterministic AI Score Breakdown Bar */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Deterministic + AI Qualification Score Breakdown</span>
                      <span className="text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {lead.aiScore} / 100 pts
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                        <span className="text-slate-400 block">Academic &amp; English</span>
                        <strong className="text-sm tabular-nums">
                          {lead.scoreBreakdown.academicFit} / 35
                        </strong>
                      </div>
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                        <span className="text-slate-400 block">Financial Fit (USD)</span>
                        <strong className="text-sm tabular-nums">
                          {lead.scoreBreakdown.financialReadiness} / 30
                        </strong>
                      </div>
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                        <span className="text-slate-400 block">Intake Urgency</span>
                        <strong className="text-sm tabular-nums">
                          {lead.scoreBreakdown.intakeUrgency} / 20
                        </strong>
                      </div>
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                        <span className="text-slate-400 block">Engagement Velocity</span>
                        <strong className="text-sm tabular-nums">
                          {lead.scoreBreakdown.engagementVelocity} / 15
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* 4-Bullet Executive AI Handoff Summary */}
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/80 to-emerald-50/50 dark:from-indigo-950/40 dark:to-emerald-950/20 border border-indigo-200/70 dark:border-indigo-800/60 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                        <Bot className="w-4 h-4" />
                        <span>4-Point AI Counselor Handoff Brief</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRegenerateBrief}
                        disabled={regeneratingBrief}
                        className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-indigo-200 dark:border-indigo-700 text-[11px] font-bold text-indigo-600 dark:text-indigo-300 flex items-center gap-1 hover:bg-white disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${regeneratingBrief ? 'animate-spin' : ''}`} />
                        <span>Regenerate</span>
                      </button>
                    </div>

                    <ul className="space-y-2.5 text-xs leading-relaxed">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <strong>Academic &amp; English Fit:</strong>{' '}
                          {lead.aiHandoffBrief.academicFitSummary}
                        </div>
                      </li>
                      <li className="flex items-start gap-2">
                        <DollarSign className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                        <div>
                          <strong>Budget Readiness (USD):</strong>{' '}
                          {lead.aiHandoffBrief.budgetReadinessSummary}
                        </div>
                      </li>
                      <li className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <strong>Key Objections &amp; Risk Notes:</strong>{' '}
                          {lead.aiHandoffBrief.keyObjections}
                        </div>
                      </li>
                      <li className="flex items-start gap-2">
                        <GraduationCap className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
                        <div className="w-full">
                          <strong>Top 3 Recommended Partner Universities:</strong>
                          <div className="mt-2 space-y-1.5">
                            {uniDetails.map((uni, i) => (
                              <div
                                key={i}
                                className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2"
                              >
                                <div>
                                  <p className="font-bold">{uni.name}</p>
                                  <p className="text-[11px] text-slate-500">{uni.program}</p>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                    ${uni.tuitionUsd.toLocaleString()}/yr
                                  </span>
                                  <span className="block text-[10px] text-emerald-600 font-semibold">
                                    Comm: ~${uni.estCommissionUsd.toLocaleString()}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </li>
                    </ul>
                  </div>

                  {/* Editable Student Profile Fields */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                      Editable Student Profile (Auto-Recalculates AI Score)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">
                          Target Country
                        </label>
                        <select
                          value={targetCountry}
                          onChange={(e) => {
                            const val = e.target.value as TargetCountry;
                            setTargetCountry(val);
                            applyPatch({ targetCountry: val }, 'Country & checklist updated');
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                        >
                          {(['UK', 'Malaysia', 'Australia', 'Canada', 'USA'] as TargetCountry[]).map(
                            (c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ),
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">
                          Degree Level
                        </label>
                        <select
                          value={degreeLevel}
                          onChange={(e) => {
                            const val = e.target.value as DegreeLevel;
                            setDegreeLevel(val);
                            applyPatch({ degreeLevel: val }, 'Degree level & checklist updated');
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                        >
                          <option value="Foundation">Foundation</option>
                          <option value="Bachelors">Bachelor&apos;s</option>
                          <option value="Masters">Master&apos;s</option>
                          <option value="PhD">PhD</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">
                          Annual Tuition Budget (USD)
                        </label>
                        <input
                          type="number"
                          step={500}
                          value={annualBudgetUsd}
                          onChange={(e) => setAnnualBudgetUsd(Number(e.target.value) || 0)}
                          onBlur={() => applyPatch({ annualBudgetUsd }, 'Budget & AI Score updated')}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">
                          English Test Status
                        </label>
                        <input
                          type="text"
                          value={englishTestStatus}
                          onChange={(e) => setEnglishTestStatus(e.target.value)}
                          onBlur={() =>
                            applyPatch({ englishTestStatus }, 'English proficiency updated')
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">
                          Last Academic GPA
                        </label>
                        <input
                          type="text"
                          value={lastGpa}
                          onChange={(e) => setLastGpa(e.target.value)}
                          onBlur={() => applyPatch({ lastGpa }, 'Academic GPA updated')}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">
                          Target Intake
                        </label>
                        <select
                          value={targetIntake}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTargetIntake(val);
                            applyPatch({ targetIntake: val }, 'Intake updated');
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                        >
                          <option value="Jan 2027">Jan 2027</option>
                          <option value="Feb 2027">Feb 2027</option>
                          <option value="May 2027">May 2027</option>
                          <option value="Sep 2027">Sep 2027</option>
                          <option value="Sep 2028">Sep 2028</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">
                          Assigned Counselor
                        </label>
                        <select
                          value={assignedCounselorId}
                          onChange={(e) => {
                            const val = e.target.value || null;
                            setAssignedCounselorId(val || '');
                            applyPatch({ assignedCounselorId: val }, 'Counselor reassigned');
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                        >
                          <option value="">Unassigned</option>
                          {counselors.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.fullName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-500 mb-1">
                          Counselor Notes
                        </label>
                        <input
                          type="text"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          onBlur={() => applyPatch({ notes }, 'Counselor notes synced to Sheets')}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'chat' && (
                <div className="flex flex-col h-full space-y-3">
                  {/* Take Over from AI Control Banner */}
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <Bot className="w-4 h-4 text-indigo-600" />
                      <span>
                        <strong>AI Autopilot:</strong>{' '}
                        {lead.aiTakeover
                          ? 'Paused (Human Counselor Active)'
                          : 'Active (Auto-qualifying on WhatsApp)'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        applyPatch(
                          { aiTakeover: !lead.aiTakeover },
                          !lead.aiTakeover ? 'Counselor took over chat' : 'AI Autopilot resumed',
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        lead.aiTakeover ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'
                      }`}
                    >
                      {lead.aiTakeover ? 'Resume AI Autopilot' : 'Take Over from AI'}
                    </button>
                  </div>

                  {/* Message Thread */}
                  <div className="flex-1 space-y-3 overflow-y-auto p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 min-h-[260px]">
                    {messages.map((m) => {
                      const isStudent = m.senderType === 'Student';
                      const isAI = m.senderType === 'CounselPilot AI';
                      const timeStr = new Date(m.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${isStudent ? 'items-start' : 'items-end'}`}
                        >
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-1">
                            <span className="font-bold">
                              {isAI
                                ? '🤖 CounselPilot AI'
                                : isStudent
                                  ? `🎓 ${m.senderName}`
                                  : `👤 ${m.senderName}`}
                            </span>
                            <span>• {m.channel}</span>
                            <span>• {timeStr}</span>
                          </div>
                          <div
                            className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                              isStudent
                                ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                                : isAI
                                  ? 'bg-indigo-600 text-white rounded-br-sm'
                                  : 'bg-emerald-600 text-white rounded-br-sm'
                            }`}
                          >
                            {m.body}
                          </div>
                        </div>
                      );
                    })}
                    {simLoading && (
                      <div className="text-xs text-indigo-500 flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>CounselPilot AI drafting response...</span>
                      </div>
                    )}
                  </div>

                  {/* Quick WhatsApp Templates */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      `Hi ${lead.fullName.split(' ')[0]}, please upload your Passport & Transcripts here: /portal/${lead.magicPortalToken}`,
                      `Great news! ${uniDetails[0]?.name || lead.targetCountry} offers ${uniDetails[0]?.scholarship || 'merit scholarships'} for ${lead.targetIntake}.`,
                      `Are you free today at 5:00 PM BST for a quick 10-min Zoom counseling call?`,
                    ].map((tpl, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSendMessage(tpl, true)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[11px] font-medium truncate max-w-full"
                      >
                        + Template {i + 1}: {tpl.slice(0, 46)}...
                      </button>
                    ))}
                  </div>

                  {/* Live Demo Message Simulator */}
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Live Sales Demo Simulator (Test Student Reply or Counselor Reply)</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={simMessage}
                        onChange={(e) => setSimMessage(e.target.value)}
                        placeholder="Type a message..."
                        aria-label="Simulate chat message"
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={simLoading}
                        onClick={() => handleSendMessage(simMessage, false)}
                        className="px-3 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 text-white text-xs font-bold disabled:opacity-50"
                        title="Simulate Student Sending This Message"
                      >
                        As Student
                      </button>
                      <button
                        type="button"
                        disabled={simLoading}
                        onClick={() => handleSendMessage(simMessage, true)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                        title="Send as Counselor"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'docs' && (
                <div className="space-y-4">
                  {/* Magic Upload Link Bar */}
                  <div className="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold text-indigo-800 dark:text-indigo-200">
                        Passwordless Student Magic Upload Link
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                        /portal/{lead.magicPortalToken}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyMagicLink}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 text-xs font-bold flex items-center gap-1.5 hover:bg-indigo-50"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Copy Student Magic Upload Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Dynamic Country + Degree Checklist */}
                  <div className="space-y-2.5">
                    {documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1 max-w-md">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold">{doc.docTitle}</span>
                            <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-500">
                              {doc.docCode}
                            </span>
                          </div>
                          {doc.aiVerificationNotes ? (
                            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                              ✓ {doc.aiVerificationNotes}
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-400">
                              Awaiting student upload via Magic Link
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              doc.status === 'AI Verified'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : doc.status === 'Uploaded'
                                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                  : doc.status === 'Rejected'
                                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {doc.status}
                          </span>

                          {doc.status !== 'AI Verified' && (
                            <button
                              type="button"
                              disabled={verifyingDocId === doc.id}
                              onClick={() => handleVerifyDoc(doc.id, doc.docTitle)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 text-[11px] font-bold disabled:opacity-50"
                            >
                              {verifyingDocId === doc.id ? 'Verifying...' : 'Verify'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
