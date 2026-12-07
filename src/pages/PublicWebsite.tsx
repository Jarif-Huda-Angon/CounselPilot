import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Kanban,
  Lock,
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

interface PricingTier {
  id: string;
  name: string;
  priceUsd: number;
  subtitle: string;
  popular?: boolean;
  features: string[];
}

const PRICING_TIERS: PricingTier[] = [
  {
    id: 'starter',
    name: 'Starter Consultancy',
    priceUsd: 99,
    subtitle: 'For boutique study abroad agencies moving off spreadsheets.',
    features: [
      'Up to 3 Counselor seats',
      '500 AI-qualified leads / month',
      'White-label 30s Website Widget',
      'Two-Way Google Sheets Sync',
      '15-min SLA countdown alerts',
    ],
  },
  {
    id: 'growth',
    name: 'Growth Agency',
    priceUsd: 249,
    subtitle: 'Full WhatsApp Cloud API, Meta Ads & AI Vision document verification.',
    popular: true,
    features: [
      'Up to 12 Counselor seats',
      '2,500 AI-qualified leads / month',
      'Official WhatsApp Cloud API + AI Co-Pilot',
      'Passwordless Student Magic Upload Portal',
      'AI Vision OCR Passport & Solvency Check',
    ],
  },
  {
    id: 'enterprise',
    name: 'Multi-Branch Enterprise',
    priceUsd: 499,
    subtitle: 'For multi-city consultancies (Dhaka, Chattogram, Sylhet, Khulna).',
    features: [
      'Unlimited Counselor & Branch Manager seats',
      '10,000+ leads / month + Custom Domain',
      'Branch-level tenant_id isolation & rollups',
      'Dedicated PostgreSQL / Supabase RLS instance',
      'Priority WhatsApp & Zoom onboarding',
    ],
  },
];

export function PublicWebsite() {
  const { activeTenantId, activeTenant, triggerWorkspaceRefresh } = useTenant();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [chatOpen, setChatOpen] = useState(false);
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

  const sandboxDomain =
    activeTenant.id === 'ten_bridge_ctg'
      ? 'https://scholarsbridge.edu.bd/eligibility'
      : 'https://apexglobaledu.com/eligibility';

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
        utmSource: 'white_label_sandbox',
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

  const handleStartTrial = (tier: PricingTier) => {
    pushToast({
      title: `14-Day Trial Selected: ${tier.name} ($${tier.priceUsd}/mo)`,
      description: `Workspace provisioned for ${activeTenant.name}. Connect Google Sheets & WhatsApp Cloud API next.`,
      variant: 'success',
      actionLabel: 'Configure APIs',
      onAction: () => navigate('/settings'),
    });
  };

  const scrollToPricing = () => {
    document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
  };

  const matchedUniversities = submittedLead
    ? submittedLead.aiHandoffBrief.recommendedUniversityDetails ||
      getRecommendedUniversityDetails(submittedLead.targetCountry, submittedLead.degreeLevel)
    : [];

  return (
    <WorkspaceShell>
      <div className="relative flex-1 overflow-x-hidden bg-gradient-to-b from-indigo-50/60 via-white to-slate-50 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
        {/* SECTION 1: B2B SAAS HERO + LIVE WHITE-LABEL SANDBOX */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left CounselPilot SaaS Value Proposition */}
            <div className="lg:col-span-6 min-w-0 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100/80 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-200 dark:border-indigo-800 max-w-full">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">AI-Powered Education Consultancy &amp; Admissions CRM</span>
              </div>

              <h1 className="text-[30px] sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.1]">
                Counsel your students.
                <span className="block text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-500">
                  We handle the rest.
                </span>
              </h1>

              <p className="text-base sm:text-[17px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Stop losing high-intent study abroad leads to slow WhatsApp replies and disconnected Excel sheets.{' '}
                <strong className="text-slate-900 dark:text-white">CounselPilot</strong> embeds onto your agency
                website, qualifies student GPAs &amp; USD budgets in 11 seconds, enforces 15-minute counselor SLAs, and
                syncs two-way with Google Sheets.
              </p>

              {/* Primary SaaS CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/pipeline"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-500/25 transition-all"
                >
                  <Kanban className="w-4 h-4" />
                  <span>Explore Live Agency CRM</span>
                </Link>
                <button
                  type="button"
                  onClick={scrollToPricing}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-bold shadow-sm transition-all"
                >
                  <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Onboard Your Consultancy</span>
                </button>
              </div>

              {/* SaaS Outcome Metrics */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-4 pt-2">
                <div className="p-2.5 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm min-w-0">
                  <p className="text-lg sm:text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                    3.4x
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Offer Letter Conversion
                  </p>
                </div>
                <div className="p-2.5 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm min-w-0">
                  <p className="text-lg sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    11 sec
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    24/7 AI Lead Qualification
                  </p>
                </div>
                <div className="p-2.5 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm min-w-0">
                  <p className="text-lg sm:text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                    2-Way
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    Google Sheets Sync
                  </p>
                </div>
              </div>

              {/* 4 SaaS Platform Capabilities Checklist */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pt-1 text-xs text-slate-600 dark:text-slate-300 font-medium">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>White-label 30s website eligibility widget</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Meta Lead Ads &amp; WhatsApp Cloud API</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Magic-link student portal + AI Vision OCR</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Multi-branch tenant isolation &amp; SLA alerts</span>
                </div>
              </div>
            </div>

            {/* Right Interactive Live Client Sandbox Browser Mockup */}
            <div className="lg:col-span-6 min-w-0">
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl shadow-indigo-500/10 overflow-hidden">
                {/* Browser Chrome Bar */}
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  </div>

                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 truncate font-mono">
                      <Lock className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span className="truncate">{sandboxDomain}</span>
                    </span>
                    <span className="hidden sm:inline font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                      White-Label Preview
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setChatOpen(true)}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shrink-0 transition-colors"
                  >
                    Test AI Chat
                  </button>
                </div>

                {/* Live Client Sandbox Notice Strip */}
                <div className="px-4 py-2 bg-amber-50/90 dark:bg-amber-950/40 border-b border-amber-200/70 dark:border-amber-900/50 text-[11px] text-amber-900 dark:text-amber-200">
                  <strong>Live Client Sandbox:</strong> Test what students see on{' '}
                  <span className="underline decoration-amber-400/80">{activeTenant.brandDisplayName}</span>&rsquo;s site
                  &rarr; watches it sync to your CRM!
                </div>

                {/* Embedded CounselPilot Widget Header */}
                <div className="px-6 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-indigo-200 block">
                      {activeTenant.brandDisplayName.toUpperCase()} • EMBEDDED COUNSELPILOT WIDGET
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
                              1. Target Study Destination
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

                          <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
                            <span>Webhook Endpoint: POST /api/v1/leads/ingest</span>
                            <span className="font-mono">utm_source=white_label_sandbox</span>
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

        {/* SECTION 2: END-TO-END AGENCY AUTOMATION */}
        <section className="border-t border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/40 py-16 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2.5">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                End-to-End Agency Automation
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                How CounselPilot Connects Your Entire Consultancy
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                One multi-tenant platform connecting your website, Meta Lead Ads, WhatsApp Cloud API, counselors, and
                Google Sheets.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-extrabold text-sm flex items-center justify-center">
                  1
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Omnichannel Lead Capture
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Embed our 30-second eligibility widget on your agency website, connect Meta Instant Forms, and link
                  your WhatsApp Business number to a single webhook (
                  <code className="font-mono text-indigo-600 dark:text-indigo-400">/api/v1/leads/ingest</code>).
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-extrabold text-sm flex items-center justify-center">
                  2
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  AI Qualification &amp; 15-Min SLA Routing
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Gemini AI extracts GPA, IELTS/MOI, intake, and USD budget, scores leads 0–100 (Hot/Warm/Cold), drafts
                  a 4-bullet Counselor Handoff Brief, and routes to your UK, Australia, Canada, USA, or Malaysia desk.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 font-extrabold text-sm flex items-center justify-center">
                  3
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  AI Vision Docs &amp; Two-Way Sheets
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Students upload passports, transcripts, and bank solvency certificates via a passwordless Magic Link.
                  AI Vision verifies legibility &amp; dates while Google Sheets stays synced two-way in real time.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: TRANSPARENT AGENCY SAAS PRICING */}
        <section id="pricing" className="border-t border-slate-200/80 dark:border-slate-800 py-16 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                Transparent Agency SaaS Pricing
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Built to Pay for Itself With a Single Visa Conversion
              </h2>
            </div>

            <div className="grid lg:grid-cols-3 gap-6 items-stretch">
              {PRICING_TIERS.map((tier) => (
                <div
                  key={tier.id}
                  className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all ${
                    tier.popular
                      ? 'bg-slate-950 text-white border-2 border-indigo-500 shadow-2xl shadow-indigo-500/15'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`text-base font-bold ${
                          tier.popular ? 'text-white' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {tier.name}
                      </h3>
                      {tier.popular && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[11px] font-bold">
                          Most Popular
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1">
                      <span
                        className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${
                          tier.popular ? 'text-white' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        ${tier.priceUsd}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          tier.popular ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        / month
                      </span>
                    </div>

                    <p
                      className={`text-xs leading-relaxed pb-3 border-b ${
                        tier.popular
                          ? 'text-slate-300 border-slate-800'
                          : 'text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-800'
                      }`}
                    >
                      {tier.subtitle}
                    </p>

                    <ul className="space-y-2.5 pt-1">
                      {tier.features.map((feat) => (
                        <li
                          key={feat}
                          className={`flex items-start gap-2 text-xs ${
                            tier.popular ? 'text-slate-200' : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartTrial(tier)}
                    className={`mt-6 w-full py-3 px-4 rounded-xl text-xs font-bold transition-colors ${
                      tier.popular
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/25'
                        : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white'
                    }`}
                  >
                    Start 14-Day Agency Trial
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <ChatWidget
          open={chatOpen}
          onOpenChange={setChatOpen}
          launcherLabel="Test White-Label AI Chat"
        />
      </div>
    </WorkspaceShell>
  );
}
