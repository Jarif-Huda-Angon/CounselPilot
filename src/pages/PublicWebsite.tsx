import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Kanban,
  Sparkles,
} from 'lucide-react';
import { ChatWidget } from '../components/ChatWidget.tsx';
import { useToast } from '../components/Toast.tsx';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { useTenant } from '../context/TenantContext.tsx';
import { ingestLead } from '../lib/api.ts';
import { COUNTRY_BUDGET_FLOOR_USD, getRecommendedUniversityDetails } from '../shared/scoring.ts';
import type { DegreeLevel, Lead, TargetCountry } from '../shared/types.ts';

const COUNTRY_FLAGS: Record<TargetCountry, string> = {
  UK: '🇬🇧',
  Malaysia: '🇲🇾',
  Australia: '🇦🇺',
  Canada: '🇨🇦',
  USA: '🇺🇸',
};

const DEGREE_OPTIONS: Array<{ value: DegreeLevel; label: string }> = [
  { value: 'Foundation', label: 'Foundation' },
  { value: 'Bachelors', label: "Bachelor's" },
  { value: 'Masters', label: "Master's" },
  { value: 'PhD', label: 'PhD' },
];

export function PublicWebsite() {
  const { activeTenantId, activeTenant, triggerWorkspaceRefresh } = useTenant();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [targetCountry, setTargetCountry] = useState<TargetCountry>('UK');
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>('Masters');
  const [targetIntake, setTargetIntake] = useState<string>('May 2027');
  const [lastGpa, setLastGpa] = useState<string>('CGPA 3.65 / 4.00');
  const [englishTestStatus, setEnglishTestStatus] = useState<string>('IELTS 6.5');
  const [annualBudgetUsd, setAnnualBudgetUsd] = useState<number>(16500);
  const [fullName, setFullName] = useState<string>('');
  const [whatsappNumber, setWhatsappNumber] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [submittedLead, setSubmittedLead] = useState<Lead | null>(null);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 3) return;
    if (!fullName.trim() || !whatsappNumber.trim()) {
      setFormError('Please enter your Full Name and WhatsApp Number to unlock your eligibility report.');
      return;
    }
    setFormError('');
    setSubmitting(true);

    try {
      const res = await ingestLead({
        tenantId: activeTenantId,
        fullName: fullName.trim(),
        whatsappNumber: whatsappNumber.trim(),
        targetCountry,
        degreeLevel,
        lastGpa,
        englishTestStatus,
        annualBudgetUsd,
        targetIntake,
        source: 'Website Form',
        utmSource: 'apex_web_hero',
        utmCampaign: 'eligibility_30sec_2027',
      });
      setSubmittedLead(res.lead);
      triggerWorkspaceRefresh();
      pushToast({
        title: res.syncMessage || 'Lead synced to CounselPilot Kanban & Google Sheets in 1.2s.',
        description: `${res.lead.fullName} • AI Score: ${res.lead.aiScore}/100 (${res.lead.temperature})`,
        variant: 'success',
        actionLabel: 'Open Kanban',
        onAction: () => navigate(`/leads/${res.lead.id}`),
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit eligibility check.');
    } finally {
      setSubmitting(false);
    }
  };

  const matchedUniversities = submittedLead
    ? submittedLead.aiHandoffBrief.recommendedUniversityDetails ||
      getRecommendedUniversityDetails(submittedLead.targetCountry, submittedLead.degreeLevel)
    : [];

  return (
    <WorkspaceShell>
      <div className="relative flex-1 bg-gradient-to-b from-indigo-50/60 via-white to-slate-50 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
        {/* Agency Sub-Header Banner */}
        <div className="bg-indigo-950 text-indigo-100 text-xs py-2 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
                <Sparkles className="w-3 h-3" /> {activeTenant.brandDisplayName}
              </span>
              <span>May &amp; September 2027 Admissions Open — Up to 25% Merit Scholarships</span>
            </div>
            <Link
              to="/pipeline"
              className="text-emerald-300 hover:text-emerald-200 font-semibold inline-flex items-center gap-1"
            >
              <span>Switch to Counselor CRM View</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* HERO SECTION + 30-SECOND ELIGIBILITY ENGINE */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-20 lg:pt-16 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Value Proposition */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100/80 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-200 dark:border-indigo-800">
                <Award className="w-3.5 h-3.5" />
                <span>Trusted by 4,800+ Bangladeshi &amp; South Asian Students</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
                Study in the{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-emerald-500">
                  UK, Australia, Canada, USA or Malaysia
                </span>{' '}
                with Instant AI Matching.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                Check your university eligibility, scholarship tier, and visa document checklist in 30 seconds. Powered by{' '}
                <strong className="text-slate-900 dark:text-white">CounselPilot AI</strong> for instant counselor handoff.
              </p>

              {/* Key Trust Metrics */}
              <div className="grid grid-cols-3 gap-4 pt-2">
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
                  <p className="text-xl sm:text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                    98.4%
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Visa Approval Rate
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
                  <p className="text-xl sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    11 sec
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    AI Eligibility Response
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
                  <p className="text-xl sm:text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                    180+
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Partner Universities
                  </p>
                </div>
              </div>

              {/* Destination Quick Pills */}
              <div className="pt-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                  Popular Destinations &amp; Annual Tuition Floors
                </p>
                <div className="flex flex-wrap gap-2">
                  {(['UK', 'Malaysia', 'Australia', 'Canada', 'USA'] as TargetCountry[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setTargetCountry(c);
                        setSubmittedLead(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                        targetCountry === c
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                      }`}
                    >
                      <span>{COUNTRY_FLAGS[c]}</span>
                      <span>{c}</span>
                      <span className="opacity-75">
                        (${(COUNTRY_BUDGET_FLOOR_USD[c] / 1000).toFixed(1)}k+)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Interactive Multi-Step Eligibility Card */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl shadow-indigo-500/10 overflow-hidden">
                <div className="px-6 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-indigo-200">
                      Instant AI Assessment
                    </span>
                    <h2 className="text-base sm:text-lg font-bold">
                      Check Your Study Abroad Eligibility in 30 Seconds
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/15 text-xs font-semibold shrink-0">
                    Step {submittedLead ? 3 : step} of 3
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: submittedLead ? '100%' : `${(step / 3) * 100}%` }}
                  />
                </div>

                <div className="p-6">
                  {submittedLead ? (
                    /* Instant Eligibility & CRM Sync Confirmation Card */
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-4 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                        <div>
                          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
                            <CheckCircle2 className="w-5 h-5 shrink-0" />
                            <span>Eligibility Verified &amp; Synced to CounselPilot CRM!</span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                            {submittedLead.aiHandoffBrief.academicFitSummary}
                          </p>
                        </div>
                        <div className="text-center shrink-0 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                          <span className="text-lg font-extrabold text-emerald-600">
                            {submittedLead.aiScore}
                          </span>
                          <span className="block text-[10px] font-semibold uppercase text-slate-400">
                            AI Score
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                          Top 3 AI-Matched Partner Universities ({submittedLead.targetCountry})
                        </h3>
                        <div className="space-y-2">
                          {matchedUniversities.map((u, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <p className="font-bold text-slate-900 dark:text-white">{u.name}</p>
                                <p className="text-slate-500 dark:text-slate-400">{u.program}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                  ${u.tuitionUsd.toLocaleString()}/yr
                                </span>
                                <span className="block text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                                  {u.scholarship}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/leads/${submittedLead.id}`)}
                          className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md"
                        >
                          <Kanban className="w-4 h-4" />
                          <span>Inspect Lead Card on Counselor Kanban</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSubmittedLead(null);
                            setStep(1);
                          }}
                          className="py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Check Another
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleFormSubmit} className="space-y-5">
                      {step === 1 && (
                        <div className="space-y-4">
                          <div>
                            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                              1. Select Target Study Destination
                            </span>
                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                              {(['UK', 'Malaysia', 'Australia', 'Canada', 'USA'] as TargetCountry[]).map(
                                (c) => (
                                  <button
                                    type="button"
                                    key={c}
                                    onClick={() => setTargetCountry(c)}
                                    className={`p-2.5 rounded-xl border text-center transition-all ${
                                      targetCountry === c
                                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                                    }`}
                                  >
                                    <span className="text-lg block">{COUNTRY_FLAGS[c]}</span>
                                    <span className="text-xs">{c}</span>
                                  </button>
                                ),
                              )}
                            </div>
                          </div>

                          <div>
                            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                              2. Desired Degree Level
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {DEGREE_OPTIONS.map((deg) => (
                                <button
                                  type="button"
                                  key={deg.value}
                                  onClick={() => setDegreeLevel(deg.value)}
                                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all ${
                                    degreeLevel === deg.value
                                      ? 'border-indigo-600 bg-indigo-600 text-white'
                                      : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                                  }`}
                                >
                                  {deg.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                              3. Target Intake
                            </span>
                            <div className="grid grid-cols-3 gap-2">
                              {['Jan/Feb 2027', 'May 2027', 'Sep 2027'].map((intk) => (
                                <button
                                  type="button"
                                  key={intk}
                                  onClick={() => setTargetIntake(intk)}
                                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold ${
                                    targetIntake === intk
                                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                      : 'border-slate-200 dark:border-slate-800'
                                  }`}
                                >
                                  {intk}
                                </button>
                              ))}
                            </div>
                          </div>

                          <button
                            key="step-1-next-btn"
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setStep(2);
                            }}
                            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md transition-all"
                          >
                            <span>Next: Academic &amp; Budget Fit</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {step === 2 && (
                        <div className="space-y-4">
                          <div className="grid sm:grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor="eligibility-gpa"
                                className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5"
                              >
                                Last Academic GPA / CGPA
                              </label>
                              <select
                                id="eligibility-gpa"
                                value={lastGpa}
                                onChange={(e) => setLastGpa(e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                              >
                                <option value="HSC GPA 4.85 / 5.00">HSC GPA 4.85 / 5.00</option>
                                <option value="HSC GPA 4.35 / 5.00">HSC GPA 4.35 / 5.00</option>
                                <option value="CGPA 3.65 / 4.00">Bachelor CGPA 3.65 / 4.00</option>
                                <option value="CGPA 3.25 / 4.00">Bachelor CGPA 3.25 / 4.00</option>
                                <option value="HSC GPA 3.60 / 5.00">HSC GPA 3.60 / 5.00</option>
                              </select>
                            </div>

                            <div>
                              <label
                                htmlFor="eligibility-english"
                                className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5"
                              >
                                English Test Status
                              </label>
                              <select
                                id="eligibility-english"
                                value={englishTestStatus}
                                onChange={(e) => setEnglishTestStatus(e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                              >
                                <option value="IELTS 7.0">IELTS 7.0+</option>
                                <option value="IELTS 6.5">IELTS 6.5</option>
                                <option value="IELTS 6.0">IELTS 6.0</option>
                                <option value="PTE 62 / Duolingo 115">PTE 62 / Duolingo 115</option>
                                <option value="MOI Certificate Available">MOI Letter Available</option>
                                <option value="Yet to Take">Yet to Take IELTS</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label
                                htmlFor="eligibility-budget"
                                className="text-xs font-bold text-slate-600 dark:text-slate-300"
                              >
                                Annual Tuition Budget (USD)
                              </label>
                              <span className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                                ${annualBudgetUsd.toLocaleString()} USD / yr
                              </span>
                            </div>
                            <input
                              id="eligibility-budget"
                              type="range"
                              min={4500}
                              max={32000}
                              step={500}
                              value={annualBudgetUsd}
                              onChange={(e) => setAnnualBudgetUsd(Number(e.target.value))}
                              className="w-full accent-indigo-600 cursor-pointer"
                            />
                            <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                              <span>$4,500 (Malaysia)</span>
                              <span>
                                {targetCountry} Floor: ${COUNTRY_BUDGET_FLOOR_USD[targetCountry].toLocaleString()}
                              </span>
                              <span>$32,000+</span>
                            </div>
                          </div>

                          <div className="flex gap-2.5 pt-1">
                            <button
                              key="step-2-back-btn"
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                setStep(1);
                              }}
                              className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                            >
                              <ChevronLeft className="w-4 h-4" />
                              <span>Back</span>
                            </button>
                            <button
                              key="step-2-next-btn"
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                setStep(3);
                              }}
                              className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md"
                            >
                              <span>Final Step: Unlock University Matches</span>
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )}

                      {step === 3 && (
                        <div className="space-y-4">
                          <div>
                            <label
                              htmlFor="eligibility-name"
                              className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5"
                            >
                              Student Full Name
                            </label>
                            <input
                              id="eligibility-name"
                              type="text"
                              placeholder="e.g., Tanvir Hasan Chowdhury"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="eligibility-whatsapp"
                              className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5"
                            >
                              WhatsApp Number (For Instant PDF &amp; Counselor Link)
                            </label>
                            <input
                              id="eligibility-whatsapp"
                              type="tel"
                              placeholder="e.g., +880 1711-XXXXXX"
                              value={whatsappNumber}
                              onChange={(e) => setWhatsappNumber(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>

                          {/* Hidden UTM Capture Indicator */}
                          <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
                            <span>Webhook Endpoint: POST /api/v1/leads/ingest</span>
                            <span className="font-mono">utm_source=apex_web_hero</span>
                          </div>

                          {formError && <p className="text-xs text-rose-600 font-medium">{formError}</p>}

                          <div className="flex gap-2.5">
                            <button
                              key="step-3-back-btn"
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                setStep(2);
                              }}
                              className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                            >
                              <ChevronLeft className="w-4 h-4" />
                              <span>Back</span>
                            </button>
                            <button
                              key="step-3-submit-btn"
                              type="submit"
                              disabled={submitting}
                              className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 disabled:opacity-60"
                            >
                              <Sparkles className="w-4 h-4" />
                              <span>{submitting ? 'Syncing Lead...' : 'Get Instant AI Eligibility & Sync'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <ChatWidget />
      </div>
    </WorkspaceShell>
  );
}
