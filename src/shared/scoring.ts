import type {
  AiHandoffBrief,
  DegreeLevel,
  ExtractedChatSlots,
  Lead,
  LeadScoreBreakdown,
  LeadSource,
  LeadTemperature,
  RecommendedUniversityDetail,
  StudentDocument,
  TargetCountry,
} from './types.ts';

export const COUNTRY_BUDGET_FLOOR_USD: Record<TargetCountry, number> = {
  Malaysia: 4500,
  UK: 14000,
  Canada: 15000,
  Australia: 18000,
  USA: 19000,
};

export const COUNTRY_COMMISSION_USD: Record<TargetCountry, number> = {
  Malaysia: 1100,
  UK: 2600,
  Canada: 2400,
  Australia: 3100,
  USA: 2800,
};

export const RECOMMENDED_UNIVERSITIES: Record<TargetCountry, string[]> = {
  UK: ['University of Hertfordshire', 'De Montfort University Leicester', 'University of East London (UEL)'],
  Malaysia: ['Asia Pacific University (APU)', "Taylor's University", 'INTI International University'],
  Australia: ['Macquarie University Sydney', 'Deakin University Melbourne', 'Edith Cowan University (ECU) Perth'],
  Canada: ['University of Windsor', 'Memorial University of Newfoundland', 'Yorkville University Toronto'],
  USA: ['University of North Texas (UNT)', 'Arizona State University (ASU)', 'Webster University St. Louis'],
};

export function getRecommendedUniversityDetails(
  country: TargetCountry,
  degree: DegreeLevel,
): RecommendedUniversityDetail[] {
  const degreeLabel = degree === 'Bachelors' ? "Bachelor's" : degree === 'Masters' ? "Master's" : degree;
  const catalog: Record<TargetCountry, RecommendedUniversityDetail[]> = {
    UK: [
      {
        name: 'University of Hertfordshire',
        program: `${degreeLabel} in Computer Science / Business`,
        tuitionUsd: 16200,
        scholarship: '$2,500 Early Bird Bursary',
        estCommissionUsd: 2430,
      },
      {
        name: 'De Montfort University Leicester',
        program: `${degreeLabel} in Data Analytics & Management`,
        tuitionUsd: 15800,
        scholarship: '$2,000 South Asia Merit Award',
        estCommissionUsd: 2370,
      },
      {
        name: 'University of East London (UEL)',
        program: `${degreeLabel} in International Business`,
        tuitionUsd: 14900,
        scholarship: '$1,500 Vice-Chancellor Grant',
        estCommissionUsd: 2235,
      },
    ],
    Malaysia: [
      {
        name: 'Asia Pacific University (APU)',
        program: `${degreeLabel} in Software Engineering (Dual UK Award)`,
        tuitionUsd: 6800,
        scholarship: '15% Merit Tuition Waiver',
        estCommissionUsd: 1150,
      },
      {
        name: "Taylor's University",
        program: `${degreeLabel} in Business & Finance`,
        tuitionUsd: 8200,
        scholarship: '$1,000 ASEAN/SAARC Grant',
        estCommissionUsd: 1380,
      },
      {
        name: 'INTI International University',
        program: `${degreeLabel} in Information Technology`,
        tuitionUsd: 5600,
        scholarship: '20% Academic Excellence Grant',
        estCommissionUsd: 980,
      },
    ],
    Australia: [
      {
        name: 'Macquarie University Sydney',
        program: `${degreeLabel} in Information Systems`,
        tuitionUsd: 22400,
        scholarship: 'AUD $5,000 SAARC Scholarship',
        estCommissionUsd: 3360,
      },
      {
        name: 'Deakin University Melbourne',
        program: `${degreeLabel} in Business Analytics`,
        tuitionUsd: 21000,
        scholarship: '20% STEM Merit Bursary',
        estCommissionUsd: 3150,
      },
      {
        name: 'Edith Cowan University (ECU) Perth',
        program: `${degreeLabel} in Cyber Security`,
        tuitionUsd: 19200,
        scholarship: '20% International Tuition Reduction',
        estCommissionUsd: 2880,
      },
    ],
    Canada: [
      {
        name: 'University of Windsor',
        program: `${degreeLabel} in Applied Computing`,
        tuitionUsd: 18500,
        scholarship: '$2,000 Entrance Bursary',
        estCommissionUsd: 2590,
      },
      {
        name: 'Memorial University of Newfoundland',
        program: `${degreeLabel} in Engineering & Management`,
        tuitionUsd: 15200,
        scholarship: 'Low-Tuition Public Tier',
        estCommissionUsd: 2120,
      },
      {
        name: 'Yorkville University Toronto',
        program: `${degreeLabel} in Project Management`,
        tuitionUsd: 17400,
        scholarship: '$3,000 Regional Grant',
        estCommissionUsd: 2610,
      },
    ],
    USA: [
      {
        name: 'University of North Texas (UNT)',
        program: `${degreeLabel} in Data Science`,
        tuitionUsd: 17800,
        scholarship: '$3,000 Competitive Scholarship',
        estCommissionUsd: 2490,
      },
      {
        name: 'Arizona State University (ASU)',
        program: `${degreeLabel} in Computer Systems`,
        tuitionUsd: 24500,
        scholarship: '$4,000 New American University Award',
        estCommissionUsd: 3430,
      },
      {
        name: 'Webster University St. Louis',
        program: `${degreeLabel} in MBA / IT Management`,
        tuitionUsd: 16400,
        scholarship: '$2,500 Global Citizen Award',
        estCommissionUsd: 2290,
      },
    ],
  };
  return catalog[country];
}

export interface ScoreLeadInput {
  targetCountry: TargetCountry;
  degreeLevel: DegreeLevel;
  lastGpa: string;
  englishTestStatus: string;
  annualBudgetUsd: number;
  targetIntake: string;
  source: LeadSource;
  messageCount?: number;
  uploadedDocsCount?: number;
}

function parseNumericGpa(raw: string): number {
  const cleaned = raw.trim();
  const match = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!match) return 0;
  const value = parseFloat(match[1]);
  // Normalize 5.0 scale (SSC/HSC) or percentage to 0..1 ratio
  if (cleaned.includes('%') || value > 10) {
    return Math.min(1, Math.max(0, value / 100));
  }
  if (cleaned.includes('/5') || value > 4.0) {
    return Math.min(1, Math.max(0, value / 5.0));
  }
  return Math.min(1, Math.max(0, value / 4.0));
}

function scoreEnglishProficiency(status: string): number {
  const lower = status.toLowerCase();
  const ieltsMatch = lower.match(/ielts\s*[:\-]?\s*(\d(?:\.\d)?)/);
  if (ieltsMatch) {
    const band = parseFloat(ieltsMatch[1]);
    if (band >= 7.0) return 15;
    if (band >= 6.5) return 13;
    if (band >= 6.0) return 10;
    return 6;
  }
  const pteMatch = lower.match(/pte\s*[:\-]?\s*(\d{2})/);
  if (pteMatch) {
    const score = parseInt(pteMatch[1], 10);
    if (score >= 65) return 14;
    if (score >= 58) return 11;
    return 7;
  }
  const duolingoMatch = lower.match(/(?:duolingo|det)\s*[:\-]?\s*(\d{2,3})/);
  if (duolingoMatch) {
    const score = parseInt(duolingoMatch[1], 10);
    if (score >= 120) return 13;
    if (score >= 105) return 10;
    return 6;
  }
  if (lower.includes('moi') || lower.includes('medium of instruction')) {
    return 10;
  }
  if (lower.includes('booked') || lower.includes('scheduled')) {
    return 7;
  }
  if (lower.includes('preparing') || lower.includes('planning')) {
    return 4;
  }
  return 2;
}

export function calculateLeadScore(input: ScoreLeadInput): LeadScoreBreakdown {
  // 1. Academic & English Fit: up to 35 pts (20 academic + 15 English)
  const gpaRatio = parseNumericGpa(input.lastGpa);
  const academicPts = Math.round(
    gpaRatio >= 0.85 ? 20 : gpaRatio >= 0.75 ? 16 : gpaRatio >= 0.65 ? 12 : gpaRatio > 0 ? 8 : 5,
  );
  const englishPts = scoreEnglishProficiency(input.englishTestStatus);
  const academicFit = Math.min(35, academicPts + englishPts);

  // 2. Financial Readiness (Budget in USD matches country floor): up to 30 pts
  const floor = COUNTRY_BUDGET_FLOOR_USD[input.targetCountry] ?? 14000;
  const budget = Math.max(0, Number(input.annualBudgetUsd) || 0);
  const ratio = floor > 0 ? budget / floor : 0;
  let financialReadiness = 5;
  if (ratio >= 1.15) financialReadiness = 30;
  else if (ratio >= 1.0) financialReadiness = 26;
  else if (ratio >= 0.8) financialReadiness = 18;
  else if (ratio >= 0.55) financialReadiness = 11;
  else if (budget > 0) financialReadiness = 6;
  else financialReadiness = 3;

  // 3. Intake Urgency (Immediate next intake): up to 20 pts
  const intakeLower = input.targetIntake.toLowerCase();
  let intakeUrgency = 10;
  if (
    intakeLower.includes('jan') ||
    intakeLower.includes('feb') ||
    intakeLower.includes('mar') ||
    intakeLower.includes('may') ||
    intakeLower.includes('immediate') ||
    intakeLower.includes('2027-01') ||
    intakeLower.includes('2027-02')
  ) {
    intakeUrgency = 20;
  } else if (
    intakeLower.includes('sep') ||
    intakeLower.includes('jul') ||
    intakeLower.includes('oct') ||
    intakeLower.includes('fall')
  ) {
    intakeUrgency = 16;
  } else if (intakeLower.includes('2028') || intakeLower.includes('undecided')) {
    intakeUrgency = 8;
  }

  // 4. Engagement Velocity: up to 15 pts
  let engagementVelocity = 6;
  if (input.source === 'WhatsApp' || input.source === 'AI Web Chat') {
    engagementVelocity += 4;
  } else if (input.source === 'Website Form') {
    engagementVelocity += 3;
  } else {
    engagementVelocity += 2;
  }
  const msgCount = input.messageCount ?? 1;
  if (msgCount >= 4) engagementVelocity += 3;
  else if (msgCount >= 2) engagementVelocity += 2;
  const docsCount = input.uploadedDocsCount ?? 0;
  if (docsCount >= 2) engagementVelocity += 2;
  else if (docsCount >= 1) engagementVelocity += 1;
  engagementVelocity = Math.min(15, engagementVelocity);

  const total = Math.max(0, Math.min(100, academicFit + financialReadiness + intakeUrgency + engagementVelocity));
  const rationale = `${academicFit}/35 Academic & English · ${financialReadiness}/30 Budget vs $${floor.toLocaleString()} floor · ${intakeUrgency}/20 Intake urgency · ${engagementVelocity}/15 Velocity`;

  return {
    academicFit,
    financialReadiness,
    intakeUrgency,
    engagementVelocity,
    total,
    rationale,
  };
}

export function classifyTemperature(score: number): LeadTemperature {
  if (score >= 75) return 'Hot';
  if (score >= 45) return 'Warm';
  return 'Cold';
}

export function estimateCommissionUsd(country: TargetCountry, degree: DegreeLevel): number {
  const base = COUNTRY_COMMISSION_USD[country] ?? 2000;
  if (degree === 'Masters') return Math.round(base * 1.15);
  if (degree === 'PhD') return Math.round(base * 0.9);
  if (degree === 'Foundation') return Math.round(base * 0.85);
  return base;
}

export interface SlaStatus {
  isBreached: boolean;
  isResolved: boolean;
  minutesRemaining: number;
  label: string;
}

export function computeSlaStatus(
  lead: Pick<Lead, 'slaDeadlineAt' | 'firstContactedAt' | 'stage'>,
  nowMs: number = Date.now(),
): SlaStatus {
  if (lead.firstContactedAt || lead.stage === 'Enrolled' || lead.stage === 'Visa Filed' || lead.stage === 'Offer Applied') {
    return {
      isBreached: false,
      isResolved: true,
      minutesRemaining: 0,
      label: 'Contacted on time',
    };
  }
  const deadlineMs = new Date(lead.slaDeadlineAt).getTime();
  const diffMin = Math.round((deadlineMs - nowMs) / 60000);
  if (diffMin <= 0) {
    return {
      isBreached: true,
      isResolved: false,
      minutesRemaining: diffMin,
      label: 'SLA Breached',
    };
  }
  return {
    isBreached: false,
    isResolved: false,
    minutesRemaining: diffMin,
    label: `${diffMin}m left to contact`,
  };
}

export function extractLeadSlotsDeterministic(text: string): ExtractedChatSlots {
  const slots: ExtractedChatSlots = {};
  const lower = text.toLowerCase();

  // Country detection
  const countryMatches: TargetCountry[] = [];
  if (/\b(uk|united kingdom|britain|london|manchester)\b/i.test(text)) countryMatches.push('UK');
  if (/\b(malaysia|kuala lumpur|kl|apu|taylor)\b/i.test(text)) countryMatches.push('Malaysia');
  if (/\b(australia|melbourne|sydney|perth)\b/i.test(text)) countryMatches.push('Australia');
  if (/\b(canada|toronto|vancouver|ontario)\b/i.test(text)) countryMatches.push('Canada');
  if (/\b(usa|united states|america|texas|boston)\b/i.test(text)) countryMatches.push('USA');

  if (countryMatches.length > 0) {
    slots.targetCountry = countryMatches[0];
    if (countryMatches.length > 1) {
      slots.secondaryCountry = countryMatches[1];
    }
  }

  // GPA detection (e.g., "HSC GPA 4.3", "CGPA 3.45", "GPA 4.8/5")
  const gpaMatch = text.match(/(?:hsc|ssc|cgpa|gpa)\s*(?:is|of|:)?\s*(\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?)/i);
  if (gpaMatch) {
    const rawVal = gpaMatch[1].replace(/\s+/g, '');
    const prefix = lower.includes('hsc') ? 'HSC GPA ' : lower.includes('ssc') ? 'SSC GPA ' : lower.includes('cgpa') ? 'CGPA ' : 'GPA ';
    slots.lastGpa = `${prefix}${rawVal}`;
  }

  // Budget detection (e.g. "$10,000", "10000 USD", "10k")
  const budgetKMatch = text.match(/\$?\s*(\d{1,2}(?:\.\d)?)\s*k\b/i);
  const budgetUsdMatch = text.match(/\$\s*(\d{1,3}(?:,\d{3})+|\d{4,5})|\b(\d{4,5})\s*(?:usd|dollars)\b/i);
  if (budgetUsdMatch) {
    const rawNum = (budgetUsdMatch[1] || budgetUsdMatch[2]).replace(/,/g, '');
    slots.annualBudgetUsd = parseInt(rawNum, 10);
  } else if (budgetKMatch) {
    slots.annualBudgetUsd = Math.round(parseFloat(budgetKMatch[1]) * 1000);
  }

  // English test detection
  const ieltsMatch = text.match(/ielts\s*(?:score|band|is|:)?\s*(\d(?:\.\d)?)/i);
  if (ieltsMatch) {
    slots.englishTestStatus = `IELTS ${ieltsMatch[1]}`;
  } else if (/\bmoi\b|medium of instruction/i.test(text)) {
    slots.englishTestStatus = 'MOI Letter';
  } else if (/pte\s*(\d{2})/i.test(text)) {
    const m = text.match(/pte\s*(\d{2})/i);
    if (m) slots.englishTestStatus = `PTE ${m[1]}`;
  } else if (/no ielts|planning ielts|without ielts/i.test(text)) {
    slots.englishTestStatus = 'Planning IELTS';
  }

  // Degree detection
  if (/\b(masters|msc|mba|postgrad|pg)\b/i.test(text)) {
    slots.degreeLevel = 'Masters';
  } else if (/\b(phd|doctorate)\b/i.test(text)) {
    slots.degreeLevel = 'PhD';
  } else if (/\b(foundation|diploma)\b/i.test(text)) {
    slots.degreeLevel = 'Foundation';
  } else if (/\b(bachelors|bsc|bba|undergrad|hsc)\b/i.test(text)) {
    slots.degreeLevel = 'Bachelors';
  }

  // Intake detection
  const intakeMatch = text.match(/\b(jan|feb|mar|may|jul|sep|oct|fall|spring)\s*(?:202[6-8])?\b/i);
  if (intakeMatch) {
    const mon = intakeMatch[1].charAt(0).toUpperCase() + intakeMatch[1].slice(1).toLowerCase();
    const yrMatch = text.match(/202[6-8]/);
    slots.targetIntake = `${mon} ${yrMatch ? yrMatch[0] : '2027'}`;
  }

  // WhatsApp / phone detection (+8801... or 017...)
  const phoneMatch = text.match(/(\+?8801\d{9}|\b01[3-9]\d{8}\b|\+\d{10,14})/);
  if (phoneMatch) {
    slots.whatsappNumber = phoneMatch[1];
  }

  // Name detection ("my name is Rafiq", "I am Nadia")
  const nameMatch = text.match(/(?:my name is|i am|i'm|this is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/);
  if (nameMatch) {
    slots.fullName = nameMatch[1];
  }

  return slots;
}

export function generateDocChecklist(
  tenantId: string,
  leadId: string,
  country: TargetCountry,
  degree: DegreeLevel,
  nowIso: string = new Date().toISOString(),
): StudentDocument[] {
  const baseDocs: Array<{ code: string; title: string; desc: string }> = [
    {
      code: 'PASSPORT',
      title: 'Valid Machine-Readable Passport',
      desc: 'Bio-data page scan with at least 18 months validity remaining.',
    },
    {
      code: 'TRANSCRIPT',
      title:
        degree === 'Masters' || degree === 'PhD'
          ? 'Bachelor Transcript & Provisional Certificate'
          : 'SSC & HSC Academic Transcripts & Certificates',
      desc: 'Official board or university mark sheets with clear grading scale.',
    },
    {
      code: 'ENGLISH',
      title:
        country === 'Malaysia' || country === 'UK'
          ? 'IELTS / PTE / MOI Certificate'
          : 'Official IELTS / PTE / TOEFL Score Report',
      desc: 'Minimum band requirements vary by university (typically IELTS 6.0–6.5).',
    },
  ];

  if (country === 'UK') {
    baseDocs.push(
      {
        code: 'BANK_SOLVENCY',
        title: 'UKVI 28-Day Bank Statement & Solvency',
        desc: 'Liquid funds held continuously for 28 days in student or parent account.',
      },
      {
        code: 'TB_TEST',
        title: 'IOM TB Clearance Certificate',
        desc: 'Mandatory UKVI tuberculosis screening from IOM Dhaka or Sylhet.',
      },
      {
        code: 'SOP',
        title: 'Statement of Purpose (SOP)',
        desc: '500–700 word academic & career progression statement.',
      },
    );
  } else if (country === 'Australia') {
    baseDocs.push(
      {
        code: 'GS_STATEMENT',
        title: 'Genuine Student (GS) Statement & Financials',
        desc: 'Structured GS responses plus 3-month sponsor bank history & FDR.',
      },
      {
        code: 'SOP',
        title: 'Academic SOP & CV / Gap Explanation',
        desc: 'Chronological education and work history.',
      },
    );
  } else if (country === 'Canada') {
    baseDocs.push(
      {
        code: 'GIC_PROOF',
        title: 'CAD $20,635 GIC & Sponsor Bank Solvency',
        desc: 'Liquid tuition + living expense proof with tax return (TIN/e-TIN).',
      },
      {
        code: 'SOP',
        title: 'Study Plan & SOP',
        desc: 'Clear justification for Canadian program and home-country ties.',
      },
    );
  } else if (country === 'Malaysia') {
    baseDocs.push(
      {
        code: 'EMGS_PHOTO',
        title: 'EMGS Passport Photo & Health Declaration',
        desc: 'White-background studio photo (35x45mm) + EMGS medical declaration form.',
      },
    );
  } else {
    baseDocs.push(
      {
        code: 'I20_BANK',
        title: 'I-20 Affidavit of Support & Bank Solvency',
        desc: 'Liquid balance covering first-year tuition + living expenses.',
      },
      {
        code: 'SOP',
        title: 'Personal Statement & Recommendation Letters',
        desc: 'Academic essay and two faculty/employer LORs.',
      },
    );
  }

  return baseDocs.map((d, idx) => ({
    id: `${leadId}_doc_${idx + 1}`,
    tenantId,
    leadId,
    docCode: d.code,
    docTitle: d.title,
    description: d.desc,
    status: 'Missing',
    fileName: null,
    fileMimeType: null,
    aiVerificationNotes: null,
    verifiedAt: null,
    updatedAt: nowIso,
  }));
}

export function buildDeterministicBrief(lead: {
  fullName: string;
  targetCountry: TargetCountry;
  degreeLevel: DegreeLevel;
  lastGpa: string;
  englishTestStatus: string;
  annualBudgetUsd: number;
  targetIntake: string;
}): AiHandoffBrief {
  const floor = COUNTRY_BUDGET_FLOOR_USD[lead.targetCountry] ?? 14000;
  const gap = lead.annualBudgetUsd - floor;
  const budgetNote =
    gap >= 0
      ? `Declared $${lead.annualBudgetUsd.toLocaleString()} USD/yr clears the $${floor.toLocaleString()} USD ${lead.targetCountry} tuition floor (+$${gap.toLocaleString()} headroom for living/deposits).`
      : `Declared $${lead.annualBudgetUsd.toLocaleString()} USD/yr is $${Math.abs(gap).toLocaleString()} below typical ${lead.targetCountry} floor ($${floor.toLocaleString()}); consider scholarship-heavy partners or Malaysia pathway.`;

  const engLower = lead.englishTestStatus.toLowerCase();
  const objectionNote =
    engLower.includes('planning') || engLower.includes('no')
      ? 'English test score pending; confirm IELTS booking date or MOI waiver eligibility before deadline.'
      : gap < 0
        ? 'Tuition budget gap requires merit scholarship matching or installment plan review with sponsor.'
        : 'Confirm 28-day / sponsor bank statement seasoning timeline ahead of CAS/CoE/LOA cutoff.';

  return {
    academicFitSummary: `${lead.lastGpa} aligns with ${lead.degreeLevel} entry criteria in ${lead.targetCountry}; English profile (${lead.englishTestStatus}) is ready for conditional/unconditional assessment.`,
    budgetReadinessSummary: budgetNote,
    keyObjections: objectionNote,
    recommendedUniversities: RECOMMENDED_UNIVERSITIES[lead.targetCountry],
    recommendedUniversityDetails: getRecommendedUniversityDetails(lead.targetCountry, lead.degreeLevel),
    generatedAt: new Date().toISOString(),
    mode: 'deterministic_offline',
  };
}
