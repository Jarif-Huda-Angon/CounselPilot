import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Globe2, GraduationCap, ShieldCheck, ExternalLink } from 'lucide-react';
import { ChatWidget } from '../components/ChatWidget.tsx';
import { useToast } from '../components/Toast.tsx';
import { ingestLead } from '../lib/api.ts';
import type { DegreeLevel, Lead, TargetCountry } from '../shared/types.ts';

const COUNTRIES: Array<{
  country: TargetCountry;
  tuitionFloor: string;
  visaTimeline: string;
  topIntakes: string;
  popularPrograms: string;
}> = [
  {
    country: 'UK',
    tuitionFloor: '$14,000 USD / yr',
    visaTimeline: '3–4 weeks priority CAS',
    topIntakes: 'Jan · Sep',
    popularPrograms: 'MSc Data Science, FinTech, BSc Computing',
  },
  {
    country: 'Malaysia',
    tuitionFloor: '$4,500 USD / yr',
    visaTimeline: '4–6 weeks EMGS eVAL',
    topIntakes: 'Jan · Feb · May · Sep',
    popularPrograms: 'BSc Software Engineering, BBA, Dual-UK Awards',
  },
  {
    country: 'Australia',
    tuitionFloor: '$18,000 USD / yr',
    visaTimeline: '5–7 weeks Subclass 500',
    topIntakes: 'Feb · Jul',
    popularPrograms: 'Master of Business Analytics, Engineering',
  },
  {
    country: 'Canada',
    tuitionFloor: '$15,000 USD / yr',
    visaTimeline: '6–9 weeks SDS / Regular',
    topIntakes: 'Jan · Sep',
    popularPrograms: 'BSc Co-op CS, MEng Electrical, Supply Chain',
  },
  {
    country: 'USA',
    tuitionFloor: '$19,000 USD / yr',
    visaTimeline: 'F-1 I-20 + Embassy Interview',
    topIntakes: 'Jan · Aug',
    popularPrograms: 'STEM MBA, MS Computer Science, Civil Eng',
  },
];

export function PublicWebsite() {
  const { pushToast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    lead: Lead;
    syncMessage: string;
  } | null>(null);

  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [targetCountry, setTargetCountry] = useState<TargetCountry>('UK');
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>('Masters');
  const [lastGpa, setLastGpa] = useState('');
  const [englishTestStatus, setEnglishTestStatus] = useState('IELTS 6.5');
  const [annualBudgetUsd, setAnnualBudgetUsd] = useState('16000');
  const [targetIntake, setTargetIntake] = useState('Jan 2027');

  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const utmSource = urlParams?.get('utm_source') || 'apex_public_web';
  const utmCampaign = urlParams?.get('utm_campaign') || 'eligibility_30s';

  const validateStep = (currentStep: 1 | 2 | 3): string | null => {
    if (currentStep === 1) {
      if (fullName.trim().length < 2) return 'Please enter your full name.';
      if (whatsappNumber.replace(/\D/g, '').length < 8) {
        return 'Please enter a valid WhatsApp number (e.g. +8801712345678).';
      }
    }
    if (currentStep === 2) {
      if (!lastGpa.trim()) return 'Please enter your last GPA or academic score (e.g. HSC GPA 4.5 or CGPA 3.5).';
    }
    if (currentStep === 3) {
      const budget = Number(annualBudgetUsd);
      if (!Number.isFinite(budget) || budget < 2000) {
        return 'Please enter an annual tuition budget of at least $2,000 USD.';
      }
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    setStep((prev) => (prev < 3 ? ((prev + 1) as 1 | 2 | 3) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateStep(3);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await ingestLead({
        fullName: fullName.trim(),
        whatsappNumber: whatsappNumber.trim(),
        targetCountry,
        degreeLevel,
        lastGpa: lastGpa.trim(),
        englishTestStatus,
        annualBudgetUsd: Number(annualBudgetUsd),
        targetIntake,
        source: 'Website Form',
        utmSource,
        utmCampaign,
      });
      setSubmittedResult({ lead: res.lead, syncMessage: res.syncMessage });
      pushToast({
        title: res.syncMessage,
        description: `${res.lead.fullName} added to ${res.lead.stage} · AI Score ${res.lead.aiScore}/100`,
      });
    } catch (submitErr) {
      const msg = submitErr instanceof Error ? submitErr.message : 'Submission failed.';
      setErrorMsg(msg);
      pushToast({ title: 'Could not submit eligibility form', description: msg, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedResult(null);
    setStep(1);
    setFullName('');
    setWhatsappNumber('');
    setLastGpa('');
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Apex Global Education
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#eligibility" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Eligibility
            </a>
            <a href="#destinations" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Destinations
            </a>
            <a href="#advisory" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Advisory
            </a>
            <Link to="/dashboard" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Counselor CRM
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/pipeline"
              className="md:hidden text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              CRM Pipeline
            </Link>
            <a
              href="#eligibility"
              className="px-4 py-2 text-xs font-semibold text-white bg-sky-900 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Check Eligibility
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split Section */}
        <section id="eligibility" className="max-w-6xl mx-auto px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            {/* Left Narrative & Hero Photo */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div>
                <p className="text-xs font-medium text-slate-600 mb-3">
                  Dhaka · Chattogram · Sylhet — Powered by CounselPilot Admissions Engine
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-slate-900 leading-[1.12] max-w-xl"
                  style={{ fontSize: 'clamp(2.15rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
                >
                  Verified university shortlists and visa guidance for South Asian students.
                </h1>
                <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                  Compare tuition floors in USD, IELTS or MOI pathways, and scholarship eligibility across the UK,
                  Malaysia, Australia, Canada, and the USA in under 30 seconds.
                </p>

                <div className="mt-6 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>1,420+ Visa Approvals Since 2022</span>
                    <span aria-hidden="true">·</span>
                    <span>11 sec AI Pre-Assessment</span>
                  </div>
                  <div>
                    <Link to="/dashboard" className="text-xs font-semibold text-sky-900 hover:underline">
                      Open Counselor Workspace →
                    </Link>
                  </div>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-200 aspect-[16/9]">
                <img
                  src="/src/assets/images/hero_campus_advisory_1796667010249.jpg"
                  alt="International students walking through a university campus courtyard"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-4">
                  <p className="text-xs font-medium text-white">
                    Direct partner admissions desk for UKVI, EMGS Malaysia, Subclass 500, and Canadian SDS applications.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Interactive 30-Second Eligibility Form */}
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm flex flex-col justify-between">
                {!submittedResult ? (
                  <form onSubmit={handleSubmit} noValidate className="flex flex-col h-full justify-between gap-6">
                    <div>
                      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
                        <div>
                          <h2 className="font-display text-lg font-bold text-slate-900">
                            Check Your Study Abroad Eligibility in 30 Seconds
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Step {step} of 3 · Instant scoring &amp; university matching
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0" aria-label={`Step ${step} of 3`}>
                          {[1, 2, 3].map((n) => (
                            <span
                              key={n}
                              className={`h-1.5 w-6 rounded-full transition-colors ${
                                n <= step ? 'bg-sky-900' : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {errorMsg && (
                        <div
                          role="alert"
                          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                        >
                          {errorMsg}
                        </div>
                      )}

                      {step === 1 && (
                        <div className="mt-5 space-y-4">
                          <div>
                            <label htmlFor="elig-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Full Name
                            </label>
                            <input
                              id="elig-name"
                              type="text"
                              required
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="e.g. Ayesha Siddika"
                              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-800"
                            />
                          </div>

                          <div>
                            <label htmlFor="elig-whatsapp" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              WhatsApp Number
                            </label>
                            <input
                              id="elig-whatsapp"
                              type="tel"
                              required
                              value={whatsappNumber}
                              onChange={(e) => setWhatsappNumber(e.target.value)}
                              placeholder="e.g. +8801712345678"
                              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-800"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label htmlFor="elig-country" className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Target Country
                              </label>
                              <select
                                id="elig-country"
                                value={targetCountry}
                                onChange={(e) => setTargetCountry(e.target.value as TargetCountry)}
                                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-800"
                              >
                                <option value="UK">UK</option>
                                <option value="Malaysia">Malaysia</option>
                                <option value="Australia">Australia</option>
                                <option value="Canada">Canada</option>
                                <option value="USA">USA</option>
                              </select>
                            </div>

                            <div>
                              <label htmlFor="elig-degree" className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Degree Level
                              </label>
                              <select
                                id="elig-degree"
                                value={degreeLevel}
                                onChange={(e) => setDegreeLevel(e.target.value as DegreeLevel)}
                                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-800"
                              >
                                <option value="Foundation">Foundation</option>
                                <option value="Bachelors">Bachelors</option>
                                <option value="Masters">Masters</option>
                                <option value="PhD">PhD</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      )}

                      {step === 2 && (
                        <div className="mt-5 space-y-4">
                          <div>
                            <label htmlFor="elig-gpa" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Last GPA / Academic Result
                            </label>
                            <input
                              id="elig-gpa"
                              type="text"
                              required
                              value={lastGpa}
                              onChange={(e) => setLastGpa(e.target.value)}
                              placeholder="e.g. HSC GPA 4.50/5.0 or CGPA 3.55/4.0"
                              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-800"
                            />
                            <p className="text-[11px] text-slate-500 mt-1">
                              Accepts Bangladeshi SSC/HSC (5.0 scale), University CGPA (4.0), O/A-Levels, or percentage.
                            </p>
                          </div>

                          <div>
                            <label htmlFor="elig-english" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              English Test Status
                            </label>
                            <select
                              id="elig-english"
                              value={englishTestStatus}
                              onChange={(e) => setEnglishTestStatus(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-800"
                            >
                              <option value="IELTS 7.0">IELTS 7.0+</option>
                              <option value="IELTS 6.5">IELTS 6.5</option>
                              <option value="IELTS 6.0">IELTS 6.0</option>
                              <option value="PTE 65">PTE 65+</option>
                              <option value="Duolingo 120">Duolingo 120+</option>
                              <option value="MOI Letter">MOI (Medium of Instruction) Letter</option>
                              <option value="Booked IELTS">IELTS Test Booked</option>
                              <option value="Planning IELTS">Planning IELTS / No Test Yet</option>
                            </select>
                          </div>
                        </div>
                      )}

                      {step === 3 && (
                        <div className="mt-5 space-y-4">
                          <div>
                            <label htmlFor="elig-budget" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Annual Tuition Budget (USD)
                            </label>
                            <input
                              id="elig-budget"
                              type="number"
                              min={1000}
                              max={100000}
                              step={500}
                              required
                              value={annualBudgetUsd}
                              onChange={(e) => setAnnualBudgetUsd(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-800"
                            />
                            <div className="mt-2 flex flex-wrap gap-2">
                              {[6000, 10000, 15000, 20000, 25000].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setAnnualBudgetUsd(String(preset))}
                                  className={`px-2.5 py-1 text-xs rounded-md border font-mono tabular-nums transition-colors ${
                                    Number(annualBudgetUsd) === preset
                                      ? 'bg-sky-900 text-white border-sky-900'
                                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  ${preset.toLocaleString()}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label htmlFor="elig-intake" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Target Intake
                            </label>
                            <select
                              id="elig-intake"
                              value={targetIntake}
                              onChange={(e) => setTargetIntake(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-800"
                            >
                              <option value="Jan 2027">Jan 2027 (Immediate)</option>
                              <option value="Feb 2027">Feb 2027</option>
                              <option value="May 2027">May 2027</option>
                              <option value="Sep 2027">Sep 2027</option>
                              <option value="Sep 2028">Sep 2028</option>
                            </select>
                          </div>

                          <input type="hidden" name="utm_source" value={utmSource} />
                          <input type="hidden" name="utm_campaign" value={utmCampaign} />
                        </div>
                      )}
                    </div>

                    <div className="space-y-4">
                      <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs text-slate-600 space-y-1">
                        <div className="font-semibold text-slate-800">Included in your 30-second assessment:</div>
                        <div>1. Deterministic 0–100 eligibility score vs. country tuition floor</div>
                        <div>2. Top 3 matched partner universities &amp; scholarship pathways</div>
                        <div>3. Direct magic-link portal for instant visa document checks</div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                        {step > 1 ? (
                          <button
                            key="step-back-btn"
                            type="button"
                            onClick={() => {
                              setErrorMsg(null);
                              setStep((prev) => (prev - 1) as 1 | 2 | 3);
                            }}
                            className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
                          >
                            Back
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">Free evaluation · No application fee</span>
                        )}

                        {step < 3 ? (
                          <button
                            key="step-continue-btn"
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              handleNext();
                            }}
                            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-900 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <span>Continue</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            key="step-submit-btn"
                            type="submit"
                            disabled={submitting}
                            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-900 hover:bg-sky-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <span>{submitting ? 'Evaluating Profile...' : 'Get Instant Eligibility Score'}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col justify-between h-full gap-5" data-testid="eligibility-result">
                    <div>
                      <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{submittedResult.syncMessage}</span>
                      </div>
                      <h2 className="font-display text-xl font-bold text-slate-900 mt-2">
                        {submittedResult.lead.fullName} — Eligibility Score{' '}
                        <span className="font-mono tabular-nums text-sky-900">
                          {submittedResult.lead.aiScore}/100
                        </span>{' '}
                        ({submittedResult.lead.temperature})
                      </h2>
                      <p className="text-xs text-slate-600 mt-1">
                        {submittedResult.lead.scoreBreakdown.rationale}
                      </p>

                      <div className="mt-4 pt-4 border-t border-slate-200 space-y-2.5 text-sm text-slate-700">
                        <p>
                          <strong className="text-slate-900">Academic Fit:</strong>{' '}
                          {submittedResult.lead.aiHandoffBrief.academicFitSummary}
                        </p>
                        <p>
                          <strong className="text-slate-900">Budget Readiness:</strong>{' '}
                          {submittedResult.lead.aiHandoffBrief.budgetReadinessSummary}
                        </p>
                        <div>
                          <strong className="text-slate-900">Recommended Partner Universities:</strong>
                          <ul className="mt-1.5 list-disc list-inside text-slate-700 space-y-0.5">
                            {submittedResult.lead.aiHandoffBrief.recommendedUniversities.map((uni) => (
                              <li key={uni}>{uni}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          to={`/portal/${submittedResult.lead.magicPortalToken}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-900 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <span>Upload Documents Now</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          to={`/leads/${submittedResult.lead.id}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <span>View in Counselor Kanban</span>
                        </Link>
                      </div>
                      <button
                        type="button"
                        onClick={resetForm}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
                      >
                        Check another profile
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Partner Destinations Section */}
        <section id="destinations" className="border-t border-slate-200 bg-white py-14">
          <div className="max-w-6xl mx-auto px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                  Study Destinations &amp; Tuition Floors
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Transparent annual tuition benchmarks in USD and current embassy visa turnaround times.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                2027 Intake Benchmarks
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {COUNTRIES.map((item) => (
                <div
                  key={item.country}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-base text-slate-900">{item.country}</h3>
                      <Globe2 className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                    <p className="mt-2 text-sm font-mono font-semibold tabular-nums text-sky-900">
                      From {item.tuitionFloor}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.popularPrograms}</p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 text-xs text-slate-500 space-y-0.5">
                    <div>Visa: {item.visaTimeline}</div>
                    <div>Intakes: {item.topIntakes}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Advisory Methodology & Proof of Impact */}
        <section id="advisory" className="border-t border-slate-200 bg-slate-50 py-14">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                  From First Inquiry to Visa Stamp Without Spreadsheet Chaos
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  How Apex Global Education runs high-velocity admissions on CounselPilot.
                </p>
              </div>

              <div className="divide-y divide-slate-200 border-y border-slate-200">
                <div className="py-4">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    01. Deterministic Academic &amp; Financial Pre-Screening
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Every inquiry is scored 0–100 against country tuition floors, GPA equivalence, and English
                    proficiency before reaching a counselor desk.
                  </p>
                </div>
                <div className="py-4">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    02. Country-Specific Visa Document Verification
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Students receive a passwordless magic upload link tailored to UKVI 28-day bank rules, Australian
                    Genuine Student statements, or Malaysian EMGS checklists.
                  </p>
                </div>
                <div className="py-4">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    03. 15-Minute Counselor SLA &amp; WhatsApp Continuity
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    AI handles instant qualification while senior counselors take over live WhatsApp threads with a full
                    4-point academic and objection brief.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between gap-6">
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-900">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verified Consultancy Outcomes (2025–2026)</span>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-slate-900">94.6%</div>
                    <div className="text-xs text-slate-500 mt-0.5">Visa Grant Rate (UK &amp; MY)</div>
                  </div>
                  <div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-slate-900">11 sec</div>
                    <div className="text-xs text-slate-500 mt-0.5">Avg AI First Response</div>
                  </div>
                </div>
                <blockquote className="pt-4 border-t border-slate-100 text-sm text-slate-700 leading-relaxed">
                  &ldquo;Moving from manual WhatsApp follow-ups to CounselPilot cut our counselor response lag from 4
                  hours to 9 minutes and doubled our Jan intake CAS conversions.&rdquo;
                </blockquote>
                <div className="text-xs text-slate-500">
                  Nadia Rahman · Senior Admissions Lead, Apex Global Education (Dhaka)
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-900 text-white p-6 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold">Managing an Admissions Team?</div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    Explore the live CounselPilot Executive Command Center &amp; 7-Stage Kanban.
                  </div>
                </div>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Open CRM</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-semibold text-slate-800">Apex Global Education</span>
            <span className="mx-2">·</span>
            <span>Banani Road 11, Dhaka &amp; GEC Circle, Chattogram</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/dashboard" className="hover:text-slate-900">
              Command Center
            </Link>
            <Link to="/pipeline" className="hover:text-slate-900">
              Kanban Pipeline
            </Link>
            <Link to="/settings" className="hover:text-slate-900">
              Integrations
            </Link>
          </div>
        </div>
      </footer>

      <ChatWidget />
    </div>
  );
}
