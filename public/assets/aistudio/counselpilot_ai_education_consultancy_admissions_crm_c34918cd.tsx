import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  GraduationCap,
  Sparkles,
  LayoutDashboard,
  Kanban,
  Settings,
  Globe,
  MessageSquare,
  FileCheck,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Clock,
  DollarSign,
  Users,
  Search,
  Filter,
  Copy,
  Check,
  Send,
  Bot,
  UserCheck,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  X,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  Sun,
  Moon,
  Menu,
  Phone,
  Calendar,
  Award,
  TrendingUp,
  Database,
  Code2,
  Link2,
  FileText,
  Eye,
  Zap,
  Building2,
  MapPin,
  Star,
  Briefcase,
  SlidersHorizontal,
  Plus,
  Bell
} from 'lucide-react';

// ============================================================================
// 1. TYPESCRIPT INTERFACES & POSTGRESQL / SUPABASE SCHEMA DEFINITIONS
// ============================================================================

export type KanbanStage =
  | 'New Inquiry'
  | 'AI Qualifying'
  | 'Counselor Assigned'
  | 'Docs Pending'
  | 'Offer Applied'
  | 'Visa Filed'
  | 'Enrolled';

export type TargetCountry = 'UK' | 'Malaysia' | 'Australia' | 'Canada' | 'USA';

export type DegreeLevel = 'Foundation' | "Bachelor's" | "Master's" | 'PhD';

export type LeadSource = 'Website Form' | 'AI Web Chat' | 'WhatsApp' | 'Meta Ad';

export type LeadTemperature = 'Hot' | 'Warm' | 'Cold';

export type DocStatus = 'Missing' | 'Uploaded' | 'AI Verified' | 'Rejected';

export interface Tenant {
  id: string;
  name: string;
  brandName: string;
  city: string;
  country: string;
  slaMinutes: number;
  googleSheetId: string;
  googleSyncEnabled: boolean;
  whatsappPhoneId: string;
}

export interface Counselor {
  id: string;
  tenantId: string;
  name: string;
  role: string;
  specialty: TargetCountry[];
  avatar: string;
  color: string;
  activeLeads: number;
  slaCompliance: number;
  avgResponseMins: number;
  conversions: number;
}

export interface ChatMessage {
  id: string;
  sender: 'Student' | 'CounselPilot AI' | 'Counselor';
  senderName: string;
  text: string;
  timestamp: string;
  channel: 'WhatsApp' | 'Web Chat';
  extractedSlots?: Record<string, string | number>;
}

export interface StudentDocument {
  id: string;
  name: string;
  category: 'Identity' | 'Academic' | 'Language' | 'Financial' | 'Statement';
  required: boolean;
  status: DocStatus;
  fileName?: string;
  uploadedAt?: string;
  aiNotes?: string;
  confidence?: number;
}

export interface AIHandoffBrief {
  academicFit: string;
  budgetReadiness: string;
  keyObjections: string;
  recommendedUniversities: {
    name: string;
    program: string;
    tuitionUsd: number;
    scholarship: string;
    estCommissionUsd: number;
  }[];
}

export interface Lead {
  id: string;
  tenantId: string;
  portalToken: string;
  fullName: string;
  whatsapp: string;
  city: string;
  targetCountry: TargetCountry;
  degreeLevel: DegreeLevel;
  lastEducation: string;
  gpa: string;
  gpaNormalized: number; // 0 - 5.0 scale equivalent
  englishTest: string;
  budgetUsd: number;
  targetIntake: string;
  source: LeadSource;
  utmSource: string;
  utmCampaign: string;
  stage: KanbanStage;
  assignedCounselorId: string;
  createdAt: number; // epoch ms
  slaDeadline: number; // epoch ms
  firstContactedAt?: number;
  aiTakeoverPaused: boolean;
  engagementCount: number;
  score: number;
  scoreBreakdown: {
    academic: number;
    financial: number;
    urgency: number;
    engagement: number;
  };
  temperature: LeadTemperature;
  aiBrief: AIHandoffBrief;
  messages: ChatMessage[];
  documents: StudentDocument[];
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  direction: 'PUSH -> Google Sheets' | 'PULL <- Google Sheets' | 'WEBHOOK INGEST';
  leadName: string;
  action: string;
  status: 'Synced' | 'Updated';
}

// ============================================================================
// 2. POSTGRESQL / SUPABASE MULTI-TENANT SQL MIGRATION REFERENCE
// ============================================================================

const POSTGRES_SCHEMA_SQL = `-- CounselPilot Multi-Tenant PostgreSQL / Supabase Schema
-- Enforces strict tenant_id isolation via Row-Level Security (RLS)

CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  sla_minutes INT NOT NULL DEFAULT 15,
  google_sheet_id TEXT,
  google_sync_enabled BOOLEAN DEFAULT TRUE,
  whatsapp_phone_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT CHECK (role IN ('admin', 'counselor', 'manager')) DEFAULT 'counselor',
  specialty_countries TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  portal_token TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  city TEXT,
  target_country TEXT NOT NULL,
  degree_level TEXT NOT NULL,
  gpa TEXT,
  english_test TEXT,
  budget_usd NUMERIC(10,2) DEFAULT 0,
  target_intake TEXT,
  source TEXT NOT NULL,
  utm_source TEXT,
  utm_campaign TEXT,
  stage TEXT NOT NULL DEFAULT 'New Inquiry',
  assigned_counselor_id UUID REFERENCES users(id),
  ai_score INT CHECK (ai_score BETWEEN 0 AND 100),
  temperature TEXT CHECK (temperature IN ('Hot', 'Warm', 'Cold')),
  ai_brief JSONB,
  sla_deadline TIMESTAMPTZ NOT NULL,
  first_contacted_at TIMESTAMPTZ,
  ai_takeover_paused BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  sender TEXT CHECK (sender IN ('Student', 'CounselPilot AI', 'Counselor')),
  channel TEXT CHECK (channel IN ('WhatsApp', 'Web Chat')),
  body TEXT NOT NULL,
  extracted_slots JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE country_doc_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  country TEXT NOT NULL,
  degree_level TEXT NOT NULL,
  doc_name TEXT NOT NULL,
  category TEXT NOT NULL,
  is_required BOOLEAN DEFAULT TRUE
);

CREATE TABLE student_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  doc_name TEXT NOT NULL,
  status TEXT CHECK (status IN ('Missing', 'Uploaded', 'AI Verified', 'Rejected')) DEFAULT 'Missing',
  file_url TEXT,
  ai_verification_notes TEXT,
  confidence_score NUMERIC(4,2),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row-Level Security
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_leads ON leads
  USING (tenant_id = (auth.jwt() ->> 'tenant_id')::UUID);`;

// ============================================================================
// 3. DETERMINISTIC + AI LEAD SCORING & DOCUMENT CHECKLIST ENGINE
// ============================================================================

const COUNTRY_BUDGET_FLOORS: Record<TargetCountry, number> = {
  Malaysia: 5500,
  UK: 14500,
  Australia: 18000,
  Canada: 16500,
  USA: 17000
};

const COUNTRY_FLAGS: Record<TargetCountry, string> = {
  UK: '🇬🇧',
  Malaysia: '🇲🇾',
  Australia: '🇦🇺',
  Canada: '🇨🇦',
  USA: '🇺🇸'
};

const KANBAN_STAGES: KanbanStage[] = [
  'New Inquiry',
  'AI Qualifying',
  'Counselor Assigned',
  'Docs Pending',
  'Offer Applied',
  'Visa Filed',
  'Enrolled'
];

export function calculateLeadScore(params: {
  gpaNormalized: number;
  englishTest: string;
  budgetUsd: number;
  targetCountry: TargetCountry;
  targetIntake: string;
  engagementCount: number;
}): {
  score: number;
  temperature: LeadTemperature;
  breakdown: { academic: number; financial: number; urgency: number; engagement: number };
} {
  // 1. Academic & English Fit (up to 35 pts: 20 GPA + 15 English)
  let gpaPts = 8;
  if (params.gpaNormalized >= 4.6) gpaPts = 20;
  else if (params.gpaNormalized >= 4.2) gpaPts = 17;
  else if (params.gpaNormalized >= 3.7) gpaPts = 13;
  else if (params.gpaNormalized >= 3.2) gpaPts = 10;

  const eng = (params.englishTest || '').toLowerCase();
  let engPts = 3;
  if (eng.includes('7.0') || eng.includes('7.5') || eng.includes('6.5') || eng.includes('pte 6')) {
    engPts = 15;
  } else if (eng.includes('6.0') || eng.includes('duolingo') || eng.includes('pte 5')) {
    engPts = 12;
  } else if (eng.includes('moi')) {
    engPts = 10;
  } else if (eng.includes('booked') || eng.includes('prep')) {
    engPts = 6;
  }
  const academic = Math.min(35, gpaPts + engPts);

  // 2. Financial Readiness (up to 30 pts)
  const floor = COUNTRY_BUDGET_FLOORS[params.targetCountry] || 14000;
  const ratio = params.budgetUsd / floor;
  let financial = 6;
  if (ratio >= 1.05) financial = 30;
  else if (ratio >= 0.9) financial = 25;
  else if (ratio >= 0.72) financial = 18;
  else if (ratio >= 0.55) financial = 11;

  // 3. Intake Urgency (up to 20 pts)
  const intake = (params.targetIntake || '').toLowerCase();
  let urgency = 8;
  if (intake.includes('jan') || intake.includes('feb') || intake.includes('may') || intake.includes('immediate')) {
    urgency = 20;
  } else if (intake.includes('sep') || intake.includes('fall 2027')) {
    urgency = 15;
  }

  // 4. Engagement Velocity (up to 15 pts)
  const engagement = Math.min(15, Math.max(5, params.engagementCount * 3));

  const score = Math.min(100, academic + financial + urgency + engagement);
  const temperature: LeadTemperature = score >= 75 ? 'Hot' : score >= 45 ? 'Warm' : 'Cold';

  return {
    score,
    temperature,
    breakdown: { academic, financial, urgency, engagement }
  };
}

export function generateCountryDocuments(
  country: TargetCountry,
  degree: DegreeLevel,
  preVerifyCount = 0
): StudentDocument[] {
  const baseDocs: Omit<StudentDocument, 'id' | 'status'>[] = [
    {
      name: 'Valid Passport (Bio Page)',
      category: 'Identity',
      required: true
    },
    {
      name: degree === "Master's" || degree === 'PhD'
        ? 'Bachelor Transcript & Provisional/Main Certificate'
        : 'SSC & HSC Academic Marksheets & Certificates',
      category: 'Academic',
      required: true
    },
    {
      name:
        country === 'Malaysia'
          ? 'English Proficiency / MOI Certificate'
          : 'IELTS / PTE / Duolingo Official Scorecard',
      category: 'Language',
      required: true
    },
    {
      name:
        country === 'UK'
          ? 'Bank Solvency + 28-Day Matured Statement (UKVI Compliant)'
          : country === 'Australia' || country === 'Canada'
          ? 'Sponsor Bank Solvency & 6-Month Statement + Income Proof'
          : 'Bank Solvency Certificate ($' + COUNTRY_BUDGET_FLOORS[country].toLocaleString() + '+ USD)',
      category: 'Financial',
      required: true
    },
    {
      name:
        country === 'Australia'
          ? 'Genuine Student (GS) Statement & CV'
          : 'Statement of Purpose (SOP) & Academic CV',
      category: 'Statement',
      required: true
    }
  ];

  if (degree === "Master's" || degree === 'PhD') {
    baseDocs.push({
      name: '2 Academic / Employer Letters of Recommendation (LOR)',
      category: 'Academic',
      required: true
    });
  }

  if (country === 'UK') {
    baseDocs.push({
      name: 'IOM / Approved Clinic TB Screening Certificate',
      category: 'Identity',
      required: false
    });
  }

  return baseDocs.map((doc, idx) => {
    const isVerified = idx < preVerifyCount;
    return {
      ...doc,
      id: `doc_${idx}_${Math.random().toString(36).slice(2, 7)}`,
      status: isVerified ? 'AI Verified' : 'Missing',
      fileName: isVerified ? `${doc.name.split(' ')[0].toLowerCase()}_verified.pdf` : undefined,
      uploadedAt: isVerified ? '2 hours ago' : undefined,
      aiNotes: isVerified
        ? 'OCR & MRZ Verified • Name & Date consistent • High legibility (99.1%)'
        : undefined,
      confidence: isVerified ? 99 : undefined
    };
  });
}

export function generateAIBrief(params: {
  fullName: string;
  targetCountry: TargetCountry;
  degreeLevel: DegreeLevel;
  gpa: string;
  gpaNormalized: number;
  englishTest: string;
  budgetUsd: number;
}): AIHandoffBrief {
  const floor = COUNTRY_BUDGET_FLOORS[params.targetCountry];
  const budgetDiff = params.budgetUsd - floor;

  const uniCatalog: Record<
    TargetCountry,
    { name: string; program: string; tuitionUsd: number; scholarship: string; estCommissionUsd: number }[]
  > = {
    UK: [
      {
        name: 'University of Hertfordshire',
        program: `${params.degreeLevel} in Computer Science / Business`,
        tuitionUsd: 16200,
        scholarship: '$2,500 Early Bird Bursary',
        estCommissionUsd: 2430
      },
      {
        name: 'De Montfort University Leicester',
        program: `${params.degreeLevel} in Data Analytics & Management`,
        tuitionUsd: 15800,
        scholarship: '$2,000 South Asia Merit Award',
        estCommissionUsd: 2370
      },
      {
        name: 'University of East London (UEL)',
        program: `${params.degreeLevel} in International Business`,
        tuitionUsd: 14900,
        scholarship: '$1,500 Vice-Chancellor Grant',
        estCommissionUsd: 2235
      }
    ],
    Malaysia: [
      {
        name: 'Asia Pacific University (APU)',
        program: `${params.degreeLevel} in Software Engineering (Dual UK Award)`,
        tuitionUsd: 6800,
        scholarship: '15% Merit Tuition Waiver',
        estCommissionUsd: 1150
      },
      {
        name: "Taylor's University",
        program: `${params.degreeLevel} in Business & Finance`,
        tuitionUsd: 8200,
        scholarship: '$1,000 ASEAN/SAARC Grant',
        estCommissionUsd: 1380
      },
      {
        name: 'INTI International University',
        program: `${params.degreeLevel} in Information Technology`,
        tuitionUsd: 5600,
        scholarship: '20% Academic Excellence Grant',
        estCommissionUsd: 980
      }
    ],
    Australia: [
      {
        name: 'Macquarie University Sydney',
        program: `${params.degreeLevel} in Information Systems`,
        tuitionUsd: 22400,
        scholarship: 'AUD $5,000 SAARC Scholarship',
        estCommissionUsd: 3360
      },
      {
        name: 'Deakin University Melbourne',
        program: `${params.degreeLevel} in Business Analytics`,
        tuitionUsd: 21000,
        scholarship: '20% STEM Merit Bursary',
        estCommissionUsd: 3150
      },
      {
        name: 'Edith Cowan University (ECU) Perth',
        program: `${params.degreeLevel} in Cyber Security`,
        tuitionUsd: 19200,
        scholarship: '20% International Tuition Reduction',
        estCommissionUsd: 2880
      }
    ],
    Canada: [
      {
        name: 'University of Windsor',
        program: `${params.degreeLevel} in Applied Computing`,
        tuitionUsd: 18500,
        scholarship: '$2,000 Entrance Bursary',
        estCommissionUsd: 2590
      },
      {
        name: 'Memorial University of Newfoundland',
        program: `${params.degreeLevel} in Engineering & Management`,
        tuitionUsd: 15200,
        scholarship: 'Low-Tuition Public Tier',
        estCommissionUsd: 2120
      },
      {
        name: 'Yorkville University Toronto',
        program: `${params.degreeLevel} in Project Management`,
        tuitionUsd: 17400,
        scholarship: '$3,000 Regional Grant',
        estCommissionUsd: 2610
      }
    ],
    USA: [
      {
        name: 'University of North Texas (UNT)',
        program: `${params.degreeLevel} in Data Science`,
        tuitionUsd: 17800,
        scholarship: '$3,000 Competitive Scholarship',
        estCommissionUsd: 2490
      },
      {
        name: 'Arizona State University (ASU)',
        program: `${params.degreeLevel} in Computer Systems`,
        tuitionUsd: 24500,
        scholarship: '$4,000 New American University Award',
        estCommissionUsd: 3430
      },
      {
        name: 'Webster University St. Louis',
        program: `${params.degreeLevel} in MBA / IT Management`,
        tuitionUsd: 16400,
        scholarship: '$2,500 Global Citizen Award',
        estCommissionUsd: 2290
      }
    ]
  };

  return {
    academicFit: `Strong academic profile (${params.gpa}) with ${params.englishTest}. Meets direct entry criteria for partner ${params.targetCountry} ${params.degreeLevel} programs without foundation year delay.`,
    budgetReadiness:
      budgetDiff >= 0
        ? `Declared budget of $${params.budgetUsd.toLocaleString()} USD exceeds ${params.targetCountry} floor ($${floor.toLocaleString()} USD) by +$${budgetDiff.toLocaleString()} USD. Sponsor liquid funds ready.`
        : `Declared budget of $${params.budgetUsd.toLocaleString()} USD is $${Math.abs(budgetDiff).toLocaleString()} USD below standard ${params.targetCountry} tuition floor ($${floor.toLocaleString()} USD). Recommend scholarship tier or Malaysia dual-degree pathway.`,
    keyObjections:
      budgetDiff < 0
        ? 'Primary concern is upfront tuition deposit & living expense proof; prioritize universities offering installment plans & 15–20% merit scholarships.'
        : 'Needs clarity on dependent/work-hour regulations and fast CAS/COE turnaround before intake deadline.',
    recommendedUniversities: uniCatalog[params.targetCountry]
  };
}

// ============================================================================
// 4. REALISTIC MULTI-TENANT SEED DATA (16 SOUTH ASIAN / BANGLADESHI LEADS)
// ============================================================================

const INITIAL_TENANTS: Tenant[] = [
  {
    id: 'ten_apex_bd',
    name: 'Apex Global Education (Dhaka HQ)',
    brandName: 'Apex Global Education',
    city: 'Banani, Dhaka',
    country: 'Bangladesh',
    slaMinutes: 15,
    googleSheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
    googleSyncEnabled: true,
    whatsappPhoneId: '109482716450912'
  },
  {
    id: 'ten_bridge_ctg',
    name: 'Scholars Bridge International (Chattogram)',
    brandName: 'Scholars Bridge Intl',
    city: 'GEC Circle, Chattogram',
    country: 'Bangladesh',
    slaMinutes: 15,
    googleSheetId: '19xKLo982PqR7mNBvCdXZyhmPPqstlbs99ZgvE1kLmN',
    googleSyncEnabled: true,
    whatsappPhoneId: '109482716499831'
  }
];

const INITIAL_COUNSELORS: Counselor[] = [
  {
    id: 'cns_nusrat',
    tenantId: 'ten_apex_bd',
    name: 'Nusrat Jahan',
    role: 'Senior UK & Europe Lead',
    specialty: ['UK', 'Malaysia'],
    avatar: 'NJ',
    color: 'bg-indigo-600',
    activeLeads: 6,
    slaCompliance: 96,
    avgResponseMins: 6,
    conversions: 19
  },
  {
    id: 'cns_tanvir',
    tenantId: 'ten_apex_bd',
    name: 'Tanvir Ahmed',
    role: 'Australia & Canada Specialist',
    specialty: ['Australia', 'Canada'],
    avatar: 'TA',
    color: 'bg-emerald-600',
    activeLeads: 5,
    slaCompliance: 92,
    avgResponseMins: 9,
    conversions: 15
  },
  {
    id: 'cns_farhana',
    tenantId: 'ten_apex_bd',
    name: 'Farhana Rahman',
    role: 'USA & STEM Admissions Advisor',
    specialty: ['USA', 'UK'],
    avatar: 'FR',
    color: 'bg-amber-600',
    activeLeads: 4,
    slaCompliance: 89,
    avgResponseMins: 11,
    conversions: 12
  },
  {
    id: 'cns_rafiq',
    tenantId: 'ten_bridge_ctg',
    name: 'Rafiqul Islam',
    role: 'Branch Director & Senior Counselor',
    specialty: ['UK', 'Australia', 'Malaysia'],
    avatar: 'RI',
    color: 'bg-sky-600',
    activeLeads: 3,
    slaCompliance: 98,
    avgResponseMins: 5,
    conversions: 22
  }
];

function createSeedLeads(): Lead[] {
  const now = Date.now();
  const min = 60 * 1000;

  const rawSeeds: Array<{
    id: string;
    tenantId: string;
    fullName: string;
    whatsapp: string;
    city: string;
    targetCountry: TargetCountry;
    degreeLevel: DegreeLevel;
    lastEducation: string;
    gpa: string;
    gpaNormalized: number;
    englishTest: string;
    budgetUsd: number;
    targetIntake: string;
    source: LeadSource;
    utmSource: string;
    utmCampaign: string;
    stage: KanbanStage;
    assignedCounselorId: string;
    createdOffsetMins: number;
    slaOffsetMins: number; // positive = mins left, negative = breached
    contacted: boolean;
    engagementCount: number;
    verifiedDocs: number;
  }> = [
    {
      id: 'ld_101',
      tenantId: 'ten_apex_bd',
      fullName: 'Tahmid Hasan Chowdhury',
      whatsapp: '+880 1711-482910',
      city: 'Uttara, Dhaka',
      targetCountry: 'UK',
      degreeLevel: "Master's",
      lastEducation: 'BSc in CSE, BRAC University',
      gpa: 'CGPA 3.68 / 4.00',
      gpaNormalized: 4.6,
      englishTest: 'IELTS 7.0 (No band < 6.5)',
      budgetUsd: 18500,
      targetIntake: 'May 2027',
      source: 'Website Form',
      utmSource: 'apex_web_hero',
      utmCampaign: 'uk_masters_2027',
      stage: 'New Inquiry',
      assignedCounselorId: 'cns_nusrat',
      createdOffsetMins: 3,
      slaOffsetMins: 12,
      contacted: false,
      engagementCount: 4,
      verifiedDocs: 0
    },
    {
      id: 'ld_102',
      tenantId: 'ten_apex_bd',
      fullName: 'Sadia Afrin Mim',
      whatsapp: '+880 1819-773412',
      city: 'Sylhet',
      targetCountry: 'UK',
      degreeLevel: "Bachelor's",
      lastEducation: 'HSC Science, Sylhet Govt. Women’s College',
      gpa: 'HSC GPA 4.83 / 5.00',
      gpaNormalized: 4.83,
      englishTest: 'IELTS 6.5',
      budgetUsd: 16000,
      targetIntake: 'May 2027',
      source: 'AI Web Chat',
      utmSource: 'ai_concierge',
      utmCampaign: 'sylhet_uk_ug',
      stage: 'AI Qualifying',
      assignedCounselorId: 'cns_nusrat',
      createdOffsetMins: 6,
      slaOffsetMins: 9,
      contacted: false,
      engagementCount: 5,
      verifiedDocs: 1
    },
    {
      id: 'ld_103',
      tenantId: 'ten_apex_bd',
      fullName: 'Ariful Islam Shakil',
      whatsapp: '+880 1675-902341',
      city: 'Khulna',
      targetCountry: 'Malaysia',
      degreeLevel: "Bachelor's",
      lastEducation: 'HSC Business Studies, Govt. MM City College',
      gpa: 'HSC GPA 4.30 / 5.00',
      gpaNormalized: 4.3,
      englishTest: 'MOI Certificate Available',
      budgetUsd: 7800,
      targetIntake: 'May 2027',
      source: 'WhatsApp',
      utmSource: 'wa_click_to_chat',
      utmCampaign: 'malaysia_budget_2027',
      stage: 'Counselor Assigned',
      assignedCounselorId: 'cns_nusrat',
      createdOffsetMins: 19,
      slaOffsetMins: -4, // Breached!
      contacted: false,
      engagementCount: 4,
      verifiedDocs: 1
    },
    {
      id: 'ld_104',
      tenantId: 'ten_apex_bd',
      fullName: 'Nafisa Tabassum Oishi',
      whatsapp: '+880 1715-610294',
      city: 'Dhanmondi, Dhaka',
      targetCountry: 'Australia',
      degreeLevel: "Master's",
      lastEducation: 'BBA in Finance, North South University',
      gpa: 'CGPA 3.74 / 4.00',
      gpaNormalized: 4.68,
      englishTest: 'PTE 65 (IELTS 7.0 eq)',
      budgetUsd: 24500,
      targetIntake: 'May 2027',
      source: 'Meta Ad',
      utmSource: 'meta_lead_ad',
      utmCampaign: 'aus_sydney_melbourne_2027',
      stage: 'Docs Pending',
      assignedCounselorId: 'cns_tanvir',
      createdOffsetMins: 140,
      slaOffsetMins: 0,
      contacted: true,
      engagementCount: 5,
      verifiedDocs: 3
    },
    {
      id: 'ld_105',
      tenantId: 'ten_apex_bd',
      fullName: 'Mahmudul Hasan Rifat',
      whatsapp: '+880 1912-338471',
      city: 'Mirpur, Dhaka',
      targetCountry: 'Canada',
      degreeLevel: "Master's",
      lastEducation: 'BSc in EEE, Ahsanullah University (AUST)',
      gpa: 'CGPA 3.55 / 4.00',
      gpaNormalized: 4.44,
      englishTest: 'IELTS 6.5',
      budgetUsd: 19500,
      targetIntake: 'Sep 2027',
      source: 'Website Form',
      utmSource: 'google_organic',
      utmCampaign: 'canada_stem_2027',
      stage: 'Offer Applied',
      assignedCounselorId: 'cns_tanvir',
      createdOffsetMins: 480,
      slaOffsetMins: 0,
      contacted: true,
      engagementCount: 5,
      verifiedDocs: 5
    },
    {
      id: 'ld_106',
      tenantId: 'ten_apex_bd',
      fullName: 'Jannatul Ferdous Bristy',
      whatsapp: '+880 1788-551920',
      city: 'Rajshahi',
      targetCountry: 'USA',
      degreeLevel: "Master's",
      lastEducation: 'BSc in Biotechnology, RU',
      gpa: 'CGPA 3.82 / 4.00',
      gpaNormalized: 4.78,
      englishTest: 'IELTS 7.5 + GRE 316',
      budgetUsd: 26000,
      targetIntake: 'Sep 2027',
      source: 'AI Web Chat',
      utmSource: 'ai_concierge',
      utmCampaign: 'usa_stem_scholarship',
      stage: 'Visa Filed',
      assignedCounselorId: 'cns_farhana',
      createdOffsetMins: 1440,
      slaOffsetMins: 0,
      contacted: true,
      engagementCount: 5,
      verifiedDocs: 6
    },
    {
      id: 'ld_107',
      tenantId: 'ten_apex_bd',
      fullName: 'Samiul Karim Chowdhury',
      whatsapp: '+880 1552-889120',
      city: 'Gulshan, Dhaka',
      targetCountry: 'UK',
      degreeLevel: "Master's",
      lastEducation: 'BBA, Independent University Bangladesh (IUB)',
      gpa: 'CGPA 3.42 / 4.00',
      gpaNormalized: 4.28,
      englishTest: 'MOI Letter (IUB)',
      budgetUsd: 17500,
      targetIntake: 'May 2027',
      source: 'WhatsApp',
      utmSource: 'whatsapp_referral',
      utmCampaign: 'uk_moi_accepted',
      stage: 'Enrolled',
      assignedCounselorId: 'cns_nusrat',
      createdOffsetMins: 4320,
      slaOffsetMins: 0,
      contacted: true,
      engagementCount: 5,
      verifiedDocs: 6
    },
    {
      id: 'ld_108',
      tenantId: 'ten_apex_bd',
      fullName: 'Farhan Sadik Nayeem',
      whatsapp: '+880 1732-119044',
      city: 'Cumilla',
      targetCountry: 'UK',
      degreeLevel: "Bachelor's",
      lastEducation: 'HSC Science, Cumilla Victoria College',
      gpa: 'HSC GPA 4.50 / 5.00',
      gpaNormalized: 4.5,
      englishTest: 'IELTS Booked (Next Week)',
      budgetUsd: 13500,
      targetIntake: 'Sep 2027',
      source: 'Meta Ad',
      utmSource: 'meta_lead_ad',
      utmCampaign: 'hsc_2026_uk_bursary',
      stage: 'New Inquiry',
      assignedCounselorId: 'cns_nusrat',
      createdOffsetMins: 22,
      slaOffsetMins: -7, // Breached!
      contacted: false,
      engagementCount: 2,
      verifiedDocs: 0
    },
    {
      id: 'ld_109',
      tenantId: 'ten_apex_bd',
      fullName: 'Tasnim Jahan Prova',
      whatsapp: '+880 1841-662918',
      city: 'Bashundhara, Dhaka',
      targetCountry: 'Australia',
      degreeLevel: "Bachelor's",
      lastEducation: 'A-Levels (AAB), Scholastica Dhaka',
      gpa: 'A-Level AAB (4.70 eq)',
      gpaNormalized: 4.7,
      englishTest: 'IELTS 7.0',
      budgetUsd: 27000,
      targetIntake: 'May 2027',
      source: 'Website Form',
      utmSource: 'apex_web_hero',
      utmCampaign: 'aus_go8_direct',
      stage: 'Offer Applied',
      assignedCounselorId: 'cns_tanvir',
      createdOffsetMins: 620,
      slaOffsetMins: 0,
      contacted: true,
      engagementCount: 5,
      verifiedDocs: 5
    },
    {
      id: 'ld_110',
      tenantId: 'ten_apex_bd',
      fullName: 'Mehedi Hasan Limon',
      whatsapp: '+880 1764-209381',
      city: 'Bogura',
      targetCountry: 'Malaysia',
      degreeLevel: "Bachelor's",
      lastEducation: 'HSC Science, Govt. Azizul Haque College',
      gpa: 'HSC GPA 4.17 / 5.00',
      gpaNormalized: 4.17,
      englishTest: 'Yet to Take',
      budgetUsd: 6500,
      targetIntake: 'May 2027',
      source: 'Meta Ad',
      utmSource: 'meta_lead_ad',
      utmCampaign: 'malaysia_no_ielts',
      stage: 'AI Qualifying',
      assignedCounselorId: 'cns_nusrat',
      createdOffsetMins: 4,
      slaOffsetMins: 11,
      contacted: false,
      engagementCount: 3,
      verifiedDocs: 0
    },
    {
      id: 'ld_111',
      tenantId: 'ten_apex_bd',
      fullName: 'Raisa Anjum Chowdhury',
      whatsapp: '+880 1711-940281',
      city: 'Mohammadpur, Dhaka',
      targetCountry: 'Canada',
      degreeLevel: "Bachelor's",
      lastEducation: 'HSC Science, Holy Cross College',
      gpa: 'HSC GPA 5.00 / 5.00',
      gpaNormalized: 5.0,
      englishTest: 'IELTS 6.5',
      budgetUsd: 18000,
      targetIntake: 'Sep 2027',
      source: 'Website Form',
      utmSource: 'apex_web_hero',
      utmCampaign: 'canada_ug_2027',
      stage: 'Docs Pending',
      assignedCounselorId: 'cns_tanvir',
      createdOffsetMins: 210,
      slaOffsetMins: 0,
      contacted: true,
      engagementCount: 4,
      verifiedDocs: 2
    },
    {
      id: 'ld_112',
      tenantId: 'ten_apex_bd',
      fullName: 'Tanmoy Debnath',
      whatsapp: '+880 1823-447190',
      city: 'Sylhet',
      targetCountry: 'UK',
      degreeLevel: "Master's",
      lastEducation: 'BSc in Civil Engineering, SUST',
      gpa: 'CGPA 3.48 / 4.00',
      gpaNormalized: 4.35,
      englishTest: 'IELTS 6.0',
      budgetUsd: 15200,
      targetIntake: 'May 2027',
      source: 'WhatsApp',
      utmSource: 'wa_campaign',
      utmCampaign: 'uk_may_intake',
      stage: 'Counselor Assigned',
      assignedCounselorId: 'cns_nusrat',
      createdOffsetMins: 8,
      slaOffsetMins: 7,
      contacted: false,
      engagementCount: 4,
      verifiedDocs: 1
    },
    {
      id: 'ld_113',
      tenantId: 'ten_apex_bd',
      fullName: 'Zubair Al Mahmud',
      whatsapp: '+880 1920-771234',
      city: 'Khulna',
      targetCountry: 'USA',
      degreeLevel: "Bachelor's",
      lastEducation: 'HSC Science, Khulna Public College',
      gpa: 'HSC GPA 4.67 / 5.00',
      gpaNormalized: 4.67,
      englishTest: 'Duolingo 115',
      budgetUsd: 12000,
      targetIntake: 'Sep 2027',
      source: 'AI Web Chat',
      utmSource: 'ai_concierge',
      utmCampaign: 'usa_duolingo_2027',
      stage: 'Docs Pending',
      assignedCounselorId: 'cns_farhana',
      createdOffsetMins: 310,
      slaOffsetMins: 0,
      contacted: true,
      engagementCount: 4,
      verifiedDocs: 2
    },
    {
      id: 'ld_114',
      tenantId: 'ten_apex_bd',
      fullName: 'Sumaiya Akter Mim',
      whatsapp: '+880 1682-510932',
      city: 'Narayanganj',
      targetCountry: 'Australia',
      degreeLevel: "Master's",
      lastEducation: 'BPharm, East West University',
      gpa: 'CGPA 3.30 / 4.00',
      gpaNormalized: 4.12,
      englishTest: 'Yet to Take',
      budgetUsd: 11000,
      targetIntake: 'Sep 2027',
      source: 'Meta Ad',
      utmSource: 'meta_lead_ad',
      utmCampaign: 'aus_health_2027',
      stage: 'New Inquiry',
      assignedCounselorId: 'cns_tanvir',
      createdOffsetMins: 2,
      slaOffsetMins: 13,
      contacted: false,
      engagementCount: 2,
      verifiedDocs: 0
    },
    {
      id: 'ld_115',
      tenantId: 'ten_apex_bd',
      fullName: 'Shafqat Rahman Khan',
      whatsapp: '+880 1713-882011',
      city: 'Banani, Dhaka',
      targetCountry: 'UK',
      degreeLevel: "Master's",
      lastEducation: 'BBA, IBA University of Dhaka',
      gpa: 'CGPA 3.79 / 4.00',
      gpaNormalized: 4.74,
      englishTest: 'IELTS 7.5',
      budgetUsd: 22000,
      targetIntake: 'May 2027',
      source: 'Website Form',
      utmSource: 'apex_web_hero',
      utmCampaign: 'uk_russell_group',
      stage: 'Visa Filed',
      assignedCounselorId: 'cns_farhana',
      createdOffsetMins: 2100,
      slaOffsetMins: 0,
      contacted: true,
      engagementCount: 5,
      verifiedDocs: 6
    },
    {
      id: 'ld_116',
      tenantId: 'ten_bridge_ctg',
      fullName: 'Abrar Faiyaz Chowdhury',
      whatsapp: '+880 1817-990122',
      city: 'Nasirabad, Chattogram',
      targetCountry: 'UK',
      degreeLevel: "Master's",
      lastEducation: 'BSc in Mechanical Eng, CUET',
      gpa: 'CGPA 3.61 / 4.00',
      gpaNormalized: 4.51,
      englishTest: 'IELTS 6.5',
      budgetUsd: 17000,
      targetIntake: 'May 2027',
      source: 'Website Form',
      utmSource: 'bridge_ctg_web',
      utmCampaign: 'ctg_uk_expo',
      stage: 'Docs Pending',
      assignedCounselorId: 'cns_rafiq',
      createdOffsetMins: 95,
      slaOffsetMins: 0,
      contacted: true,
      engagementCount: 5,
      verifiedDocs: 3
    }
  ];

  return rawSeeds.map((seed) => {
    const scored = calculateLeadScore({
      gpaNormalized: seed.gpaNormalized,
      englishTest: seed.englishTest,
      budgetUsd: seed.budgetUsd,
      targetCountry: seed.targetCountry,
      targetIntake: seed.targetIntake,
      engagementCount: seed.engagementCount
    });

    const brief = generateAIBrief({
      fullName: seed.fullName,
      targetCountry: seed.targetCountry,
      degreeLevel: seed.degreeLevel,
      gpa: seed.gpa,
      gpaNormalized: seed.gpaNormalized,
      englishTest: seed.englishTest,
      budgetUsd: seed.budgetUsd
    });

    const docs = generateCountryDocuments(
      seed.targetCountry,
      seed.degreeLevel,
      seed.verifiedDocs
    );

    const counselor = INITIAL_COUNSELORS.find((c) => c.id === seed.assignedCounselorId);

    const initialMessages: ChatMessage[] = [
      {
        id: `msg_${seed.id}_1`,
        sender: 'Student',
        senderName: seed.fullName,
        text: `Assalamu Alaikum! I completed ${seed.lastEducation} (${seed.gpa}) and want to apply for ${seed.degreeLevel} in ${seed.targetCountry} for ${seed.targetIntake}. My family budget is around $${seed.budgetUsd.toLocaleString()} USD/year.`,
        timestamp: '10:14 AM',
        channel: seed.source === 'WhatsApp' ? 'WhatsApp' : 'Web Chat',
        extractedSlots: {
          Country: seed.targetCountry,
          Degree: seed.degreeLevel,
          GPA: seed.gpa,
          Budget: `$${seed.budgetUsd.toLocaleString()}`
        }
      },
      {
        id: `msg_${seed.id}_2`,
        sender: 'CounselPilot AI',
        senderName: 'CounselPilot AI Concierge',
        text: `Welcome ${seed.fullName.split(' ')[0]}! Based on your ${seed.gpa} and $${seed.budgetUsd.toLocaleString()} USD budget, you qualify for top ${seed.targetCountry} partner universities including ${brief.recommendedUniversities[0].name} (with ${brief.recommendedUniversities[0].scholarship}). I've assigned Senior Counselor ${counselor?.name || 'Nusrat Jahan'} and unlocked your Magic Document Upload Portal!`,
        timestamp: '10:14 AM',
        channel: seed.source === 'WhatsApp' ? 'WhatsApp' : 'Web Chat'
      }
    ];

    if (seed.contacted) {
      initialMessages.push({
        id: `msg_${seed.id}_3`,
        sender: 'Counselor',
        senderName: counselor?.name || 'Counselor',
        text: `Hi ${seed.fullName.split(' ')[0]}, I reviewed your AI qualification brief! Your profile looks great for ${brief.recommendedUniversities[0].name}. Please upload your passport and academic transcripts via the magic link so we can submit your application this week.`,
        timestamp: '10:21 AM',
        channel: 'WhatsApp'
      });
    }

    return {
      id: seed.id,
      tenantId: seed.tenantId,
      portalToken: `cp_magic_${seed.id}_tok`,
      fullName: seed.fullName,
      whatsapp: seed.whatsapp,
      city: seed.city,
      targetCountry: seed.targetCountry,
      degreeLevel: seed.degreeLevel,
      lastEducation: seed.lastEducation,
      gpa: seed.gpa,
      gpaNormalized: seed.gpaNormalized,
      englishTest: seed.englishTest,
      budgetUsd: seed.budgetUsd,
      targetIntake: seed.targetIntake,
      source: seed.source,
      utmSource: seed.utmSource,
      utmCampaign: seed.utmCampaign,
      stage: seed.stage,
      assignedCounselorId: seed.assignedCounselorId,
      createdAt: now - seed.createdOffsetMins * min,
      slaDeadline: now + seed.slaOffsetMins * min,
      firstContactedAt: seed.contacted ? now - (seed.createdOffsetMins - 6) * min : undefined,
      aiTakeoverPaused: seed.contacted,
      engagementCount: seed.engagementCount,
      score: scored.score,
      scoreBreakdown: scored.breakdown,
      temperature: scored.temperature,
      aiBrief: brief,
      messages: initialMessages,
      documents: docs
    };
  });
}

// ============================================================================
// 5. GEMINI AI SERVICE (STRUCTURED EXTRACTION + NATURAL REPLIES + FALLBACK)
// ============================================================================

async function callGeminiWithBackoff(payload: Record<string, unknown>, retries = 2): Promise<any> {
  const apiKey = '';
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } catch {
      if (attempt === retries) return null;
      await new Promise((res) => setTimeout(res, 1000 * Math.pow(2, attempt)));
    }
  }
  return null;
}

function deterministicSlotExtractor(text: string, existing: Partial<Lead>): {
  slots: {
    fullName?: string;
    whatsapp?: string;
    targetCountry?: TargetCountry;
    degreeLevel?: DegreeLevel;
    gpa?: string;
    gpaNormalized?: number;
    englishTest?: string;
    budgetUsd?: number;
    targetIntake?: string;
  };
  reply: string;
} {
  const lower = text.toLowerCase();
  const slots: any = {};

  // Country detection
  if (lower.includes('malaysia')) slots.targetCountry = 'Malaysia';
  else if (lower.includes('uk') || lower.includes('united kingdom') || lower.includes('london')) slots.targetCountry = 'UK';
  else if (lower.includes('australia') || lower.includes('sydney') || lower.includes('melbourne')) slots.targetCountry = 'Australia';
  else if (lower.includes('canada') || lower.includes('toronto')) slots.targetCountry = 'Canada';
  else if (lower.includes('usa') || lower.includes('america')) slots.targetCountry = 'USA';

  // Degree detection
  if (lower.includes('master') || lower.includes('msc') || lower.includes('mba') || lower.includes('bsc completed')) {
    slots.degreeLevel = "Master's";
  } else if (lower.includes('bachelor') || lower.includes('hsc') || lower.includes('undergrad') || lower.includes('bsc')) {
    slots.degreeLevel = "Bachelor's";
  } else if (lower.includes('foundation')) {
    slots.degreeLevel = 'Foundation';
  }

  // GPA detection
  const gpaMatch = text.match(/(?:gpa|cgpa)\s*[:\-]?\s*(\d(?:\.\d{1,2})?)/i);
  if (gpaMatch) {
    const val = parseFloat(gpaMatch[1]);
    if (val <= 4.0) {
      slots.gpa = `CGPA ${val.toFixed(2)} / 4.00`;
      slots.gpaNormalized = Number(((val / 4.0) * 5.0).toFixed(2));
    } else {
      slots.gpa = `HSC GPA ${val.toFixed(2)} / 5.00`;
      slots.gpaNormalized = Math.min(5.0, val);
    }
  }

  // Budget detection
  const budgetMatch = text.match(/\$?\s*(\d{1,2})[,\s]?(\d{3})\s*(?:usd|\$)?/i) || text.match(/under\s*\$?\s*(\d+)\s*k/i);
  if (budgetMatch) {
    if (budgetMatch[2]) {
      slots.budgetUsd = parseInt(`${budgetMatch[1]}${budgetMatch[2]}`, 10);
    } else if (budgetMatch[1]) {
      slots.budgetUsd = parseInt(budgetMatch[1], 10) * 1000;
    }
  }

  // English test detection
  const ieltsMatch = text.match(/ielts\s*(\d(?:\.\d)?)/i);
  if (ieltsMatch) {
    slots.englishTest = `IELTS ${ieltsMatch[1]}`;
  } else if (lower.includes('moi')) {
    slots.englishTest = 'MOI Certificate Available';
  } else if (lower.includes('duolingo')) {
    slots.englishTest = 'Duolingo 115';
  } else if (lower.includes('pte')) {
    slots.englishTest = 'PTE 60';
  }

  // Intake detection
  if (lower.includes('jan') || lower.includes('feb')) slots.targetIntake = 'Jan/Feb 2027';
  else if (lower.includes('may')) slots.targetIntake = 'May 2027';
  else if (lower.includes('sep') || lower.includes('fall')) slots.targetIntake = 'Sep 2027';

  // Phone detection
  const phoneMatch = text.match(/(?:\+?88)?01[3-9]\d{2}[\-\s]?\d{6}/);
  if (phoneMatch) slots.whatsapp = phoneMatch[0];

  // Name detection
  const nameMatch = text.match(/(?:i am|i'm|my name is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/i);
  if (nameMatch) slots.fullName = nameMatch[1];

  const mergedCountry: TargetCountry = slots.targetCountry || existing.targetCountry || 'Malaysia';
  const mergedBudget = slots.budgetUsd || existing.budgetUsd || 9500;
  const mergedGpa = slots.gpa || existing.gpa || 'HSC GPA 4.30 / 5.00';

  const budgetNote =
    mergedCountry === 'UK' && mergedBudget < 14500
      ? `For UK, standard tuition starts around $14,500 USD, whereas Malaysia fits your $${mergedBudget.toLocaleString()} USD budget comfortably with dual UK degrees at APU or Taylor's!`
      : `Your $${mergedBudget.toLocaleString()} USD budget and ${mergedGpa} match strong partner options in ${mergedCountry}!`;

  const reply = `${budgetNote} I've updated your live qualification profile and synced your card to our Counselor Kanban board. Share your WhatsApp number or preferred intake if you'd like a 1-on-1 scholarship breakdown!`;

  return { slots, reply };
}

// ============================================================================
// 6. MAIN APPLICATION COMPONENT (`App`)
// ============================================================================

type ActiveRoute = 'public' | 'dashboard' | 'pipeline' | 'portal' | 'settings';

export default function App() {
  // Theme & Layout State
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [route, setRoute] = useState<ActiveRoute>('public');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Multi-Tenant State
  const [tenants, setTenants] = useState<Tenant[]>(INITIAL_TENANTS);
  const [activeTenantId, setActiveTenantId] = useState<string>('ten_apex_bd');
  const activeTenant = useMemo(
    () => tenants.find((t) => t.id === activeTenantId) || tenants[0],
    [tenants, activeTenantId]
  );

  // Core CRM State
  const [counselors] = useState<Counselor[]>(INITIAL_COUNSELORS);
  const [leads, setLeads] = useState<Lead[]>(() => createSeedLeads());
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [portalLeadId, setPortalLeadId] = useState<string>('ld_104');
  const [showSchemaModal, setShowSchemaModal] = useState<boolean>(false);

  // Live Clock Tick for SLA Countdown Timers
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Toast Notification Queue (Replaces alert/confirm)
  const [toasts, setToasts] = useState<
    { id: string; title: string; subtitle?: string; type: 'success' | 'info' | 'warning'; actionLabel?: string; onAction?: () => void }[]
  >([]);

  const pushToast = (
    title: string,
    subtitle?: string,
    type: 'success' | 'info' | 'warning' = 'success',
    actionLabel?: string,
    onAction?: () => void
  ) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, subtitle, type, actionLabel, onAction }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  };

  // Google Sheets Sync Audit Log
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([
    {
      id: 'sl_1',
      timestamp: '2 mins ago',
      direction: 'WEBHOOK INGEST',
      leadName: 'Sumaiya Akter Mim',
      action: 'POST /api/v1/leads/ingest (Meta Lead Ad) -> Score 51 (Warm)',
      status: 'Synced'
    },
    {
      id: 'sl_2',
      timestamp: '6 mins ago',
      direction: 'PUSH -> Google Sheets',
      leadName: 'Sadia Afrin Mim',
      action: 'Appended Row #142 • AI Score 88 (Hot) • Stage: AI Qualifying',
      status: 'Synced'
    },
    {
      id: 'sl_3',
      timestamp: '18 mins ago',
      direction: 'PULL <- Google Sheets',
      leadName: 'Nafisa Tabassum Oishi',
      action: 'Counselor updated Stage -> Docs Pending via Sheet sync',
      status: 'Updated'
    }
  ]);

  const appendSyncLog = (
    direction: SyncLogEntry['direction'],
    leadName: string,
    action: string,
    status: 'Synced' | 'Updated' = 'Synced'
  ) => {
    setSyncLogs((prev) => [
      {
        id: `sl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: 'Just now',
        direction,
        leadName,
        action,
        status
      },
      ...prev.slice(0, 19)
    ]);
  };

  // Tenant-isolated Leads & Counselors
  const tenantLeads = useMemo(
    () => leads.filter((l) => l.tenantId === activeTenantId),
    [leads, activeTenantId]
  );

  const tenantCounselors = useMemo(
    () => counselors.filter((c) => c.tenantId === activeTenantId),
    [counselors, activeTenantId]
  );

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) || null,
    [leads, selectedLeadId]
  );

  // ==========================================================================
  // CORE BACKEND API SIMULATION: POST /api/v1/leads/ingest
  // ==========================================================================
  const ingestLeadAPI = (payload: {
    id?: string;
    fullName: string;
    whatsapp: string;
    city?: string;
    targetCountry: TargetCountry;
    degreeLevel: DegreeLevel;
    lastEducation?: string;
    gpa: string;
    gpaNormalized: number;
    englishTest: string;
    budgetUsd: number;
    targetIntake: string;
    source: LeadSource;
    utmSource?: string;
    utmCampaign?: string;
    initialMessage?: string;
    aiReply?: string;
    extractedSlots?: Record<string, string | number>;
  }): Lead => {
    const existing = payload.id ? leads.find((l) => l.id === payload.id) : undefined;
    const engagementCount = (existing?.engagementCount || 2) + 1;

    const scored = calculateLeadScore({
      gpaNormalized: payload.gpaNormalized,
      englishTest: payload.englishTest,
      budgetUsd: payload.budgetUsd,
      targetCountry: payload.targetCountry,
      targetIntake: payload.targetIntake,
      engagementCount
    });

    const brief = generateAIBrief({
      fullName: payload.fullName,
      targetCountry: payload.targetCountry,
      degreeLevel: payload.degreeLevel,
      gpa: payload.gpa,
      gpaNormalized: payload.gpaNormalized,
      englishTest: payload.englishTest,
      budgetUsd: payload.budgetUsd
    });

    // Route to best specialty counselor for tenant
    const specialist =
      tenantCounselors.find((c) => c.specialty.includes(payload.targetCountry)) ||
      tenantCounselors[0] ||
      counselors[0];

    const now = Date.now();
    const leadId = existing?.id || `ld_${Date.now().toString().slice(-5)}`;

    const newMessages: ChatMessage[] = existing ? [...existing.messages] : [];
    if (payload.initialMessage) {
      newMessages.push({
        id: `m_${Date.now()}_u`,
        sender: 'Student',
        senderName: payload.fullName,
        text: payload.initialMessage,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        channel: payload.source === 'WhatsApp' ? 'WhatsApp' : 'Web Chat',
        extractedSlots: payload.extractedSlots
      });
    }
    if (payload.aiReply) {
      newMessages.push({
        id: `m_${Date.now()}_ai`,
        sender: 'CounselPilot AI',
        senderName: 'CounselPilot AI Concierge',
        text: payload.aiReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        channel: payload.source === 'WhatsApp' ? 'WhatsApp' : 'Web Chat'
      });
    } else if (!existing) {
      newMessages.push({
        id: `m_${Date.now()}_ai_init`,
        sender: 'CounselPilot AI',
        senderName: 'CounselPilot AI Concierge',
        text: `Hi ${payload.fullName.split(' ')[0]}! Your eligibility check for ${payload.targetCountry} (${payload.degreeLevel}) is complete. Score: ${scored.score}/100 (${scored.temperature}). Top match: ${brief.recommendedUniversities[0].name}. Senior Counselor ${specialist.name} will connect with you shortly!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        channel: 'Web Chat'
      });
    }

    const upsertedLead: Lead = {
      id: leadId,
      tenantId: activeTenantId,
      portalToken: existing?.portalToken || `cp_magic_${leadId}_tok`,
      fullName: payload.fullName,
      whatsapp: payload.whatsapp,
      city: payload.city || 'Dhaka, Bangladesh',
      targetCountry: payload.targetCountry,
      degreeLevel: payload.degreeLevel,
      lastEducation: payload.lastEducation || 'HSC / Bachelor Academic Record',
      gpa: payload.gpa,
      gpaNormalized: payload.gpaNormalized,
      englishTest: payload.englishTest,
      budgetUsd: payload.budgetUsd,
      targetIntake: payload.targetIntake,
      source: payload.source,
      utmSource: payload.utmSource || 'direct_web',
      utmCampaign: payload.utmCampaign || 'counselpilot_2027',
      stage: existing?.stage || (payload.source === 'AI Web Chat' ? 'AI Qualifying' : 'New Inquiry'),
      assignedCounselorId: existing?.assignedCounselorId || specialist.id,
      createdAt: existing?.createdAt || now,
      slaDeadline: existing?.slaDeadline || now + activeTenant.slaMinutes * 60 * 1000,
      firstContactedAt: existing?.firstContactedAt,
      aiTakeoverPaused: existing?.aiTakeoverPaused || false,
      engagementCount,
      score: scored.score,
      scoreBreakdown: scored.breakdown,
      temperature: scored.temperature,
      aiBrief: brief,
      messages: newMessages,
      documents:
        existing?.documents ||
        generateCountryDocuments(payload.targetCountry, payload.degreeLevel, 0)
    };

    setLeads((prev) => {
      const idx = prev.findIndex((item) => item.id === leadId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = upsertedLead;
        return copy;
      }
      return [upsertedLead, ...prev];
    });

    setPortalLeadId(leadId);

    appendSyncLog(
      'WEBHOOK INGEST',
      upsertedLead.fullName,
      `POST /api/v1/leads/ingest (${payload.source}) -> Score ${scored.score} (${scored.temperature})`
    );
    if (activeTenant.googleSyncEnabled) {
      appendSyncLog(
        'PUSH -> Google Sheets',
        upsertedLead.fullName,
        `Synced to Sheet [${activeTenant.googleSheetId.slice(0, 10)}...] • Stage: ${upsertedLead.stage}`
      );
    }

    pushToast(
      'Lead synced to CounselPilot Kanban & Google Sheets in 1.2s.',
      `${upsertedLead.fullName} • AI Score ${scored.score}/100 (${scored.temperature})`,
      'success',
      'Open Kanban',
      () => {
        setRoute('pipeline');
        setSelectedLeadId(upsertedLead.id);
      }
    );

    return upsertedLead;
  };

  // Move Kanban Stage Handler
  const handleMoveLeadStage = (leadId: string, newStage: KanbanStage) => {
    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== leadId) return lead;
        const contacted =
          lead.firstContactedAt ||
          (newStage !== 'New Inquiry' && newStage !== 'AI Qualifying' ? Date.now() : undefined);
        return {
          ...lead,
          stage: newStage,
          firstContactedAt: contacted
        };
      })
    );

    const target = leads.find((l) => l.id === leadId);
    if (target) {
      appendSyncLog(
        'PUSH -> Google Sheets',
        target.fullName,
        `Stage moved: ${target.stage} -> ${newStage}`
      );
      pushToast(
        `Moved ${target.fullName} to "${newStage}"`,
        'Two-way Google Sheets row & SLA status updated.',
        'info'
      );
    }
  };

  // Update Lead Profile & Recalculate AI Score
  const handleUpdateLead = (leadId: string, updates: Partial<Lead>) => {
    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== leadId) return lead;
        const merged = { ...lead, ...updates };
        const scored = calculateLeadScore({
          gpaNormalized: merged.gpaNormalized,
          englishTest: merged.englishTest,
          budgetUsd: merged.budgetUsd,
          targetCountry: merged.targetCountry,
          targetIntake: merged.targetIntake,
          engagementCount: merged.engagementCount
        });
        const brief = generateAIBrief({
          fullName: merged.fullName,
          targetCountry: merged.targetCountry,
          degreeLevel: merged.degreeLevel,
          gpa: merged.gpa,
          gpaNormalized: merged.gpaNormalized,
          englishTest: merged.englishTest,
          budgetUsd: merged.budgetUsd
        });
        const docs =
          updates.targetCountry || updates.degreeLevel
            ? generateCountryDocuments(merged.targetCountry, merged.degreeLevel, 1)
            : merged.documents;

        return {
          ...merged,
          score: scored.score,
          scoreBreakdown: scored.breakdown,
          temperature: scored.temperature,
          aiBrief: brief,
          documents: docs
        };
      })
    );
  };

  // Simulate Incoming Meta Ad / WhatsApp Webhook from Top Bar
  const handleSimulateWebhook = () => {
    const sampleWebhooks = [
      {
        fullName: 'Rafiul Alam Siddiqui',
        whatsapp: '+880 1712-904511',
        city: 'Mirpur DOHS, Dhaka',
        targetCountry: 'UK' as TargetCountry,
        degreeLevel: "Master's" as DegreeLevel,
        lastEducation: 'BSc in Software Engineering, DIU',
        gpa: 'CGPA 3.71 / 4.00',
        gpaNormalized: 4.64,
        englishTest: 'IELTS 6.5',
        budgetUsd: 16800,
        targetIntake: 'May 2027',
        source: 'Meta Ad' as LeadSource,
        utmSource: 'meta_lead_ad',
        utmCampaign: 'dhaka_uk_may_2027'
      },
      {
        fullName: 'Maliha Tasnim Chowdhury',
        whatsapp: '+880 1819-442019',
        city: 'Sylhet',
        targetCountry: 'Australia' as TargetCountry,
        degreeLevel: "Bachelor's" as DegreeLevel,
        lastEducation: 'HSC Science, MC College Sylhet',
        gpa: 'HSC GPA 4.92 / 5.00',
        gpaNormalized: 4.92,
        englishTest: 'PTE 62',
        budgetUsd: 22500,
        targetIntake: 'May 2027',
        source: 'WhatsApp' as LeadSource,
        utmSource: 'whatsapp_cloud_api',
        utmCampaign: 'aus_scholarship_2027'
      }
    ];
    const pick = sampleWebhooks[Math.floor(Math.random() * sampleWebhooks.length)];
    ingestLeadAPI(pick);
  };

  // ==========================================================================
  // RENDER ROOT CONTAINER
  // ==========================================================================
  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200 flex flex-col font-sans">
        {/* TOP GLOBAL NAVIGATION & DEMO SWITCHER BAR */}
        <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
          <div className="max-w-[1600px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
            {/* Brand Identity */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Toggle Menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                onClick={() => setRoute('public')}
                className="flex items-center gap-2.5 text-left group"
              >
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-base sm:text-lg tracking-tight">
                      CounselPilot
                    </span>
                    <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800">
                      AI CRM
                    </span>
                  </div>
                  <p className="hidden md:block text-[11px] text-slate-500 dark:text-slate-400 leading-none">
                    Counsel your students. We handle the rest.
                  </p>
                </div>
              </button>
            </div>

            {/* Primary Workspace Route Tabs */}
            <nav className="hidden lg:flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
              <NavTab
                active={route === 'public'}
                onClick={() => setRoute('public')}
                icon={<Globe className="w-4 h-4" />}
                label="Public Website (/)"
                badge="Live"
              />
              <NavTab
                active={route === 'dashboard'}
                onClick={() => setRoute('dashboard')}
                icon={<LayoutDashboard className="w-4 h-4" />}
                label="Command Center"
              />
              <NavTab
                active={route === 'pipeline'}
                onClick={() => setRoute('pipeline')}
                icon={<Kanban className="w-4 h-4" />}
                label="Counselor Kanban"
                count={tenantLeads.length}
              />
              <NavTab
                active={route === 'portal'}
                onClick={() => setRoute('portal')}
                icon={<Upload className="w-4 h-4" />}
                label="Student Magic Portal"
              />
              <NavTab
                active={route === 'settings'}
                onClick={() => setRoute('settings')}
                icon={<Settings className="w-4 h-4" />}
                label="Sheets & APIs"
              />
            </nav>

            {/* Right Controls: Tenant Switcher, Webhook Sim, SQL Schema, Theme */}
            <div className="flex items-center gap-2">
              {/* Multi-Tenant Isolation Selector */}
              <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <select
                  value={activeTenantId}
                  onChange={(e) => setActiveTenantId(e.target.value)}
                  className="bg-transparent font-medium focus:outline-none cursor-pointer pr-1"
                  aria-label="Select Tenant"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id} className="dark:bg-slate-900">
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleSimulateWebhook}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all active:scale-95"
                title="Simulate Incoming Meta Ad / WhatsApp Webhook"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Simulate Lead Webhook</span>
              </button>

              <button
                onClick={() => setShowSchemaModal(true)}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="View PostgreSQL Multi-Tenant Schema"
              >
                <Database className="w-3.5 h-3.5 text-indigo-500" />
                <span>SQL Schema</span>
              </button>

              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Toggle Dark Mode"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Drawer */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <NavTab
                  active={route === 'public'}
                  onClick={() => {
                    setRoute('public');
                    setMobileMenuOpen(false);
                  }}
                  icon={<Globe className="w-4 h-4" />}
                  label="Public Website"
                />
                <NavTab
                  active={route === 'dashboard'}
                  onClick={() => {
                    setRoute('dashboard');
                    setMobileMenuOpen(false);
                  }}
                  icon={<LayoutDashboard className="w-4 h-4" />}
                  label="Dashboard"
                />
                <NavTab
                  active={route === 'pipeline'}
                  onClick={() => {
                    setRoute('pipeline');
                    setMobileMenuOpen(false);
                  }}
                  icon={<Kanban className="w-4 h-4" />}
                  label="Kanban Pipeline"
                  count={tenantLeads.length}
                />
                <NavTab
                  active={route === 'portal'}
                  onClick={() => {
                    setRoute('portal');
                    setMobileMenuOpen(false);
                  }}
                  icon={<Upload className="w-4 h-4" />}
                  label="Magic Portal"
                />
                <NavTab
                  active={route === 'settings'}
                  onClick={() => {
                    setRoute('settings');
                    setMobileMenuOpen(false);
                  }}
                  icon={<Settings className="w-4 h-4" />}
                  label="Integrations"
                />
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <select
                  value={activeTenantId}
                  onChange={(e) => setActiveTenantId(e.target.value)}
                  className="text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg w-full"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      Tenant: {t.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleSimulateWebhook}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white"
                >
                  + Webhook
                </button>
              </div>
            </div>
          )}
        </header>

        {/* MAIN VIEWPORT ROUTER */}
        <main className="flex-1 flex flex-col">
          {route === 'public' && (
            <PublicConsultancyWebsite
              tenant={activeTenant}
              onIngestLead={ingestLeadAPI}
              onNavigate={setRoute}
              onOpenLeadDrawer={(id) => {
                setRoute('pipeline');
                setSelectedLeadId(id);
              }}
            />
          )}

          {route === 'dashboard' && (
            <ExecutiveDashboardView
              tenant={activeTenant}
              leads={tenantLeads}
              counselors={tenantCounselors}
              syncLogs={syncLogs}
              nowTick={nowTick}
              onOpenLead={(id) => {
                setSelectedLeadId(id);
              }}
              onNavigate={setRoute}
            />
          )}

          {route === 'pipeline' && (
            <CounselorKanbanView
              leads={tenantLeads}
              counselors={tenantCounselors}
              nowTick={nowTick}
              onMoveStage={handleMoveLeadStage}
              onSelectLead={(id) => setSelectedLeadId(id)}
              onSimulateWebhook={handleSimulateWebhook}
            />
          )}

          {route === 'portal' && (
            <StudentMagicUploadPortal
              leads={tenantLeads}
              counselors={counselors}
              selectedPortalLeadId={portalLeadId}
              onSelectPortalLead={setPortalLeadId}
              onUpdateLead={handleUpdateLead}
              onPushToast={pushToast}
              onAppendSyncLog={appendSyncLog}
              onBackToCrm={(id) => {
                setRoute('pipeline');
                setSelectedLeadId(id);
              }}
            />
          )}

          {route === 'settings' && (
            <IntegrationsSettingsView
              tenant={activeTenant}
              onUpdateTenant={(updates) => {
                setTenants((prev) =>
                  prev.map((t) => (t.id === activeTenant.id ? { ...t, ...updates } : t))
                );
                pushToast('Integration settings saved', 'Configuration applied across tenant workspace.', 'success');
              }}
              syncLogs={syncLogs}
              onTriggerManualSync={() => {
                appendSyncLog(
                  'PUSH -> Google Sheets',
                  `Batch Sync (${tenantLeads.length} leads)`,
                  `Synced all ${tenantLeads.length} active student rows & AI scores to Google Sheet`
                );
                pushToast(
                  'Two-Way Google Sheets Sync Complete',
                  `${tenantLeads.length} leads synchronized in 0.9s.`,
                  'success'
                );
              }}
              onSimulateWebhook={handleSimulateWebhook}
              onOpenSchema={() => setShowSchemaModal(true)}
            />
          )}
        </main>

        {/* SLIDE-OVER STUDENT 360° DRAWER */}
        {selectedLead && (
          <Student360Drawer
            lead={selectedLead}
            counselors={tenantCounselors}
            nowTick={nowTick}
            onClose={() => setSelectedLeadId(null)}
            onMoveStage={handleMoveLeadStage}
            onUpdateLead={handleUpdateLead}
            onPushToast={pushToast}
            onAppendSyncLog={appendSyncLog}
            onOpenPortal={(leadId) => {
              setSelectedLeadId(null);
              setPortalLeadId(leadId);
              setRoute('portal');
            }}
          />
        )}

        {/* SQL SCHEMA & SCORING SPECIFICATION MODAL */}
        {showSchemaModal && (
          <SchemaModal onClose={() => setShowSchemaModal(false)} />
        )}

        {/* TOAST NOTIFICATION STACK */}
        <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-md pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white shadow-xl border border-slate-700/80 animate-in fade-in slide-in-from-bottom-3"
            >
              <div className="mt-0.5">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                ) : toast.type === 'warning' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-400" />
                ) : (
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-semibold leading-snug">{toast.title}</p>
                {toast.subtitle && (
                  <p className="text-xs text-slate-300 mt-0.5 truncate">{toast.subtitle}</p>
                )}
                {toast.actionLabel && toast.onAction && (
                  <button
                    onClick={toast.onAction}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    <span>{toast.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// NAVIGATION TAB HELPER COMPONENT
// ============================================================================

function NavTab({
  active,
  onClick,
  icon,
  label,
  badge,
  count
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: string;
  count?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
        active
          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
      {badge && (
        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          {badge}
        </span>
      )}
      {typeof count === 'number' && (
        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
          {count}
        </span>
      )}
    </button>
  );
}

// ============================================================================
// 7. PUBLIC FRONTEND WEBSITE + EMBEDDED AI PIPELINE (ROUTE: `/`)
// ============================================================================

function PublicConsultancyWebsite({
  tenant,
  onIngestLead,
  onNavigate,
  onOpenLeadDrawer
}: {
  tenant: Tenant;
  onIngestLead: (payload: any) => Lead;
  onNavigate: (r: ActiveRoute) => void;
  onOpenLeadDrawer: (id: string) => void;
}) {
  // Multi-Step Eligibility Form State
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [targetCountry, setTargetCountry] = useState<TargetCountry>('UK');
  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel>("Master's");
  const [targetIntake, setTargetIntake] = useState<string>('May 2027');
  const [gpa, setGpa] = useState<string>('CGPA 3.65 / 4.00');
  const [gpaNormalized, setGpaNormalized] = useState<number>(4.56);
  const [englishTest, setEnglishTest] = useState<string>('IELTS 6.5');
  const [budgetUsd, setBudgetUsd] = useState<number>(16500);
  const [fullName, setFullName] = useState<string>('');
  const [whatsapp, setWhatsapp] = useState<string>('');
  const [submittedLead, setSubmittedLead] = useState<Lead | null>(null);
  const [formError, setFormError] = useState<string>('');

  // Floating Bottom-Right AI Admissions Assistant Chat State
  const [chatOpen, setChatOpen] = useState<boolean>(true);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatLoading, setChatLoading] = useState<boolean>(false);
  const [chatLeadId, setChatLeadId] = useState<string | undefined>(undefined);
  const [extractedState, setExtractedState] = useState<{
    fullName: string;
    whatsapp: string;
    targetCountry?: TargetCountry;
    degreeLevel?: DegreeLevel;
    gpa?: string;
    gpaNormalized?: number;
    englishTest?: string;
    budgetUsd?: number;
    targetIntake?: string;
  }>({
    fullName: 'Prospective Web Student',
    whatsapp: '+880 1700-000000'
  });

  const [widgetMessages, setWidgetMessages] = useState<
    { id: string; role: 'ai' | 'user'; text: string; slots?: Record<string, string | number> }[]
  >([
    {
      id: 'w_init',
      role: 'ai',
      text: `Hi there! 👋 I'm the ${tenant.brandName} AI Admissions Advisor. Tell me your GPA, target country (UK, Malaysia, Australia, Canada, USA), and annual budget in USD — I'll check your scholarship eligibility instantly!`
    }
  ]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [widgetMessages]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !whatsapp.trim()) {
      setFormError('Please enter your Full Name and WhatsApp Number to unlock your eligibility report.');
      return;
    }
    setFormError('');

    const lead = onIngestLead({
      fullName: fullName.trim(),
      whatsapp: whatsapp.trim(),
      targetCountry,
      degreeLevel,
      gpa,
      gpaNormalized,
      englishTest,
      budgetUsd,
      targetIntake,
      source: 'Website Form',
      utmSource: 'apex_web_hero',
      utmCampaign: 'eligibility_30sec_2027'
    });
    setSubmittedLead(lead);
  };

  const handleSendChatMessage = async (customText?: string) => {
    const text = (customText ?? chatInput).trim();
    if (!text || chatLoading) return;

    setChatInput('');
    setChatLoading(true);
    setWidgetMessages((prev) => [
      ...prev,
      { id: `wu_${Date.now()}`, role: 'user', text }
    ]);

    // Try Gemini 3 Flash structured extraction first, seamlessly falling back to deterministic extractor
    let extractedSlots: any = null;
    let aiReply = '';

    const geminiPayload = {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `You are an Education Consultancy AI Admissions Assistant for ${tenant.brandName} in Bangladesh. Extract student slots from: "${text}". Current known slots: ${JSON.stringify(extractedState)}. Reply warmly in 2 concise sentences with university/budget guidance.`
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            fullName: { type: 'STRING' },
            whatsapp: { type: 'STRING' },
            targetCountry: { type: 'STRING' },
            degreeLevel: { type: 'STRING' },
            gpa: { type: 'STRING' },
            gpaNormalized: { type: 'NUMBER' },
            englishTest: { type: 'STRING' },
            budgetUsd: { type: 'NUMBER' },
            targetIntake: { type: 'STRING' },
            reply: { type: 'STRING' }
          }
        }
      }
    };

    const geminiRes = await callGeminiWithBackoff(geminiPayload, 1);
    const rawJson = geminiRes?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (rawJson) {
      try {
        const parsed = JSON.parse(rawJson);
        extractedSlots = parsed;
        aiReply = parsed.reply;
      } catch {
        // Fallback below
      }
    }

    if (!extractedSlots || !aiReply) {
      const fallback = deterministicSlotExtractor(text, extractedState as any);
      extractedSlots = fallback.slots;
      aiReply = fallback.reply;
    }

    const validCountries: TargetCountry[] = ['UK', 'Malaysia', 'Australia', 'Canada', 'USA'];
    const validDegrees: DegreeLevel[] = ['Foundation', "Bachelor's", "Master's", 'PhD'];

    const merged = {
      ...extractedState,
      ...(extractedSlots.fullName ? { fullName: extractedSlots.fullName } : {}),
      ...(extractedSlots.whatsapp ? { whatsapp: extractedSlots.whatsapp } : {}),
      ...(validCountries.includes(extractedSlots.targetCountry)
        ? { targetCountry: extractedSlots.targetCountry as TargetCountry }
        : {}),
      ...(validDegrees.includes(extractedSlots.degreeLevel)
        ? { degreeLevel: extractedSlots.degreeLevel as DegreeLevel }
        : {}),
      ...(extractedSlots.gpa ? { gpa: extractedSlots.gpa } : {}),
      ...(extractedSlots.gpaNormalized ? { gpaNormalized: Number(extractedSlots.gpaNormalized) } : {}),
      ...(extractedSlots.englishTest ? { englishTest: extractedSlots.englishTest } : {}),
      ...(extractedSlots.budgetUsd ? { budgetUsd: Number(extractedSlots.budgetUsd) } : {}),
      ...(extractedSlots.targetIntake ? { targetIntake: extractedSlots.targetIntake } : {})
    };

    setExtractedState(merged);

    // Sync directly to CounselPilot CRM Kanban Board!
    const createdOrUpdated = onIngestLead({
      id: chatLeadId,
      fullName:
        merged.fullName !== 'Prospective Web Student'
          ? merged.fullName
          : `Web Chat Prospect (${merged.targetCountry || 'Global'})`,
      whatsapp: merged.whatsapp,
      targetCountry: merged.targetCountry || 'Malaysia',
      degreeLevel: merged.degreeLevel || "Bachelor's",
      gpa: merged.gpa || 'HSC GPA 4.30 / 5.00',
      gpaNormalized: merged.gpaNormalized || 4.3,
      englishTest: merged.englishTest || 'MOI / IELTS Pending',
      budgetUsd: merged.budgetUsd || 10000,
      targetIntake: merged.targetIntake || 'May 2027',
      source: 'AI Web Chat',
      utmSource: 'floating_ai_assistant',
      utmCampaign: 'conversational_slot_capture',
      initialMessage: text,
      aiReply,
      extractedSlots: {
        Country: merged.targetCountry || 'Malaysia',
        GPA: merged.gpa || '4.30',
        Budget: `$${(merged.budgetUsd || 10000).toLocaleString()}`
      }
    });

    setChatLeadId(createdOrUpdated.id);

    const pillBadges: Record<string, string | number> = {};
    if (merged.targetCountry) pillBadges.Country = merged.targetCountry;
    if (merged.gpa) pillBadges.GPA = merged.gpa;
    if (merged.budgetUsd) pillBadges.Budget = `$${merged.budgetUsd.toLocaleString()}`;
    pillBadges['AI Score'] = `${createdOrUpdated.score}/100 (${createdOrUpdated.temperature})`;

    setWidgetMessages((prev) => [
      ...prev,
      {
        id: `wai_${Date.now()}`,
        role: 'ai',
        text: aiReply,
        slots: pillBadges
      }
    ]);

    setChatLoading(false);
  };

  return (
    <div className="relative flex-1 bg-gradient-to-b from-indigo-50/60 via-white to-slate-50 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
      {/* Agency Sub-Header Banner */}
      <div className="bg-indigo-950 text-indigo-100 text-xs py-2 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
              <Sparkles className="w-3 h-3" /> {tenant.brandName}
            </span>
            <span>May & September 2027 Admissions Open — Up to 25% Merit Scholarships</span>
          </div>
          <button
            onClick={() => onNavigate('pipeline')}
            className="text-emerald-300 hover:text-emerald-200 font-semibold inline-flex items-center gap-1"
          >
            <span>Switch to Counselor CRM View</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* HERO SECTION + 30-SECOND ELIGIBILITY ENGINE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-20 lg:pt-16 lg:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Value Proposition */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-100/80 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-200 dark:border-indigo-800">
              <Award className="w-3.5 h-3.5" />
              <span>Trusted by 4,800+ Bangladeshi & South Asian Students</span>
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
                Popular Destinations & Annual Tuition Floors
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
                    <span className="opacity-75">(${(COUNTRY_BUDGET_FLOORS[c] / 1000).toFixed(1)}k+)</span>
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
                <span className="px-2.5 py-1 rounded-full bg-white/15 text-xs font-semibold">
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
                          <CheckCircle2 className="w-5 h-5" />
                          <span>Eligibility Verified & Synced to CounselPilot CRM!</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                          {submittedLead.aiBrief.academicFit}
                        </p>
                      </div>
                      <div className="text-center shrink-0 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800">
                        <span className="text-lg font-extrabold text-emerald-600">
                          {submittedLead.score}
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
                        {submittedLead.aiBrief.recommendedUniversities.map((u, idx) => (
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
                        onClick={() => onOpenLeadDrawer(submittedLead.id)}
                        className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md"
                      >
                        <Kanban className="w-4 h-4" />
                        <span>Inspect Lead Card on Counselor Kanban</span>
                      </button>
                      <button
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
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                            1. Select Target Study Destination
                          </label>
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
                              )
                            )}
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                            2. Desired Degree Level
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {(['Foundation', "Bachelor's", "Master's", 'PhD'] as DegreeLevel[]).map(
                              (deg) => (
                                <button
                                  type="button"
                                  key={deg}
                                  onClick={() => setDegreeLevel(deg)}
                                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all ${
                                    degreeLevel === deg
                                      ? 'border-indigo-600 bg-indigo-600 text-white'
                                      : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                                  }`}
                                >
                                  {deg}
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                            3. Target Intake
                          </label>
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
                          type="button"
                          onClick={() => setStep(2)}
                          className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md transition-all"
                        >
                          <span>Next: Academic & Budget Fit</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {step === 2 && (
                      <div className="space-y-4">
                        <div className="grid sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                              Last Academic GPA / CGPA
                            </label>
                            <select
                              value={gpa}
                              onChange={(e) => {
                                const val = e.target.value;
                                setGpa(val);
                                if (val.includes('4.85')) setGpaNormalized(4.85);
                                else if (val.includes('4.35')) setGpaNormalized(4.35);
                                else if (val.includes('3.65')) setGpaNormalized(4.56);
                                else if (val.includes('3.25')) setGpaNormalized(4.06);
                                else setGpaNormalized(3.6);
                              }}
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
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                              English Test Status
                            </label>
                            <select
                              value={englishTest}
                              onChange={(e) => setEnglishTest(e.target.value)}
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
                            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                              Annual Tuition Budget (USD)
                            </label>
                            <span className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                              ${budgetUsd.toLocaleString()} USD / yr
                            </span>
                          </div>
                          <input
                            type="range"
                            min={5000}
                            max={32000}
                            step={500}
                            value={budgetUsd}
                            onChange={(e) => setBudgetUsd(Number(e.target.value))}
                            className="w-full accent-indigo-600 cursor-pointer"
                          />
                          <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                            <span>$5,000 (Malaysia)</span>
                            <span>
                              {targetCountry} Floor: ${COUNTRY_BUDGET_FLOORS[targetCountry].toLocaleString()}
                            </span>
                            <span>$32,000+</span>
                          </div>
                        </div>

                        <div className="flex gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setStep(1)}
                            className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                          >
                            <ChevronLeft className="w-4 h-4" />
                            <span>Back</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setStep(3)}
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
                          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            Student Full Name
                          </label>
                          <input
                            type="text"
                            placeholder="e.g., Tanvir Hasan Chowdhury"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                            WhatsApp Number (For Instant PDF & Counselor Link)
                          </label>
                          <input
                            type="tel"
                            placeholder="e.g., +880 1711-XXXXXX"
                            value={whatsapp}
                            onChange={(e) => setWhatsapp(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>

                        {/* Hidden UTM Capture Indicator */}
                        <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
                          <span>Webhook Endpoint: POST /api/v1/leads/ingest</span>
                          <span className="font-mono">utm_source=apex_web_hero</span>
                        </div>

                        {formError && (
                          <p className="text-xs text-rose-600 font-medium">{formError}</p>
                        )}

                        <div className="flex gap-2.5">
                          <button
                            type="button"
                            onClick={() => setStep(2)}
                            className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                          >
                            <ChevronLeft className="w-4 h-4" />
                            <span>Back</span>
                          </button>
                          <button
                            type="submit"
                            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
                          >
                            <Sparkles className="w-4 h-4" />
                            <span>Get Instant AI Eligibility & Sync</span>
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

      {/* FLOATING BOTTOM-RIGHT AI ADMISSIONS ASSISTANT CHAT WIDGET */}
      <div className="fixed bottom-4 right-4 z-40 w-[360px] sm:w-[400px] max-w-[calc(100vw-2rem)]">
        {chatOpen ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[540px]">
            {/* Widget Header */}
            <div className="px-4 py-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold">AI Admissions Assistant</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  </div>
                  <p className="text-[10px] text-slate-300">
                    Live Slot Extraction &rarr; Counselor Kanban
                  </p>
                </div>
              </div>
              <button
                onClick={() => setChatOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
                aria-label="Minimize AI Chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Real-Time Slot Extraction Bar */}
            <div className="px-3 py-2 bg-indigo-50/90 dark:bg-indigo-950/50 border-b border-indigo-100 dark:border-indigo-900/60 flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
                Extracted Slots:
              </span>
              <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-indigo-200/70 dark:border-indigo-800 font-semibold">
                {extractedState.targetCountry || 'Country: ?'}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-indigo-200/70 dark:border-indigo-800 font-semibold">
                {extractedState.gpa || 'GPA: ?'}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-indigo-200/70 dark:border-indigo-800 font-semibold">
                {extractedState.budgetUsd
                  ? `$${extractedState.budgetUsd.toLocaleString()}`
                  : 'Budget: ?'}
              </span>
            </div>

            {/* Chat Thread */}
            <div className="p-3.5 space-y-3 overflow-y-auto flex-1 min-h-[220px] max-h-[300px] bg-slate-50/50 dark:bg-slate-950/50">
              {widgetMessages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[86%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm shadow-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.slots && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {Object.entries(m.slots).map(([k, v]) => (
                        <span
                          key={k}
                          className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold"
                        >
                          {k}: {v}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {chatLoading && (
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                  <span>Extracting slots & syncing to Kanban...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Demo Prompt Chip */}
            <div className="px-3 pt-2 pb-1 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() =>
                  handleSendChatMessage(
                    'Hi, HSC GPA 4.3, want Malaysia or UK under $10,000 USD budget'
                  )
                }
                className="w-full text-left px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 border border-amber-200/80 dark:border-amber-800/70 text-[11px] text-amber-800 dark:text-amber-200 font-medium truncate transition-colors"
              >
                ✨ Try: &ldquo;Hi, HSC GPA 4.3, want Malaysia or UK under $10,000 USD budget&rdquo;
              </button>
            </div>

            {/* Message Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChatMessage();
              }}
              className="p-2.5 bg-white dark:bg-slate-900 flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type GPA, country, budget..."
                className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={chatLoading}
                className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
                aria-label="Send Message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        ) : (
          <button
            onClick={() => setChatOpen(true)}
            className="ml-auto flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-indigo-600 to-emerald-600 text-white font-bold text-xs shadow-xl hover:scale-105 transition-transform"
          >
            <Bot className="w-4 h-4" />
            <span>AI Admissions Assistant</span>
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 8. EXECUTIVE COMMAND CENTER (ROUTE: `/dashboard`)
// ============================================================================

function ExecutiveDashboardView({
  tenant,
  leads,
  counselors,
  syncLogs,
  nowTick,
  onOpenLead,
  onNavigate
}: {
  tenant: Tenant;
  leads: Lead[];
  counselors: Counselor[];
  syncLogs: SyncLogEntry[];
  nowTick: number;
  onOpenLead: (id: string) => void;
  onNavigate: (r: ActiveRoute) => void;
}) {
  const hotLeads = leads.filter((l) => l.score >= 75);
  const slaBreaches = leads.filter(
    (l) =>
      !l.firstContactedAt &&
      (l.stage === 'New Inquiry' || l.stage === 'AI Qualifying' || l.stage === 'Counselor Assigned') &&
      l.slaDeadline < nowTick
  );

  const projectedCommissionUsd = useMemo(() => {
    return leads.reduce((acc, l) => {
      const topUniComm = l.aiBrief.recommendedUniversities[0]?.estCommissionUsd || 1800;
      const stageWeight: Record<KanbanStage, number> = {
        'New Inquiry': 0.15,
        'AI Qualifying': 0.25,
        'Counselor Assigned': 0.35,
        'Docs Pending': 0.5,
        'Offer Applied': 0.7,
        'Visa Filed': 0.85,
        Enrolled: 1.0
      };
      return acc + Math.round(topUniComm * (stageWeight[l.stage] || 0.25));
    }, 0);
  }, [leads]);

  const funnelStages = [
    { label: 'Inquiry', count: leads.length, pct: 100, color: 'bg-indigo-500' },
    {
      label: 'AI Qualified',
      count: leads.filter((l) => l.stage !== 'New Inquiry').length,
      pct: Math.round(
        (leads.filter((l) => l.stage !== 'New Inquiry').length / Math.max(1, leads.length)) * 100
      ),
      color: 'bg-violet-500'
    },
    {
      label: 'Counseling Booked',
      count: leads.filter((l) =>
        ['Counselor Assigned', 'Docs Pending', 'Offer Applied', 'Visa Filed', 'Enrolled'].includes(
          l.stage
        )
      ).length,
      pct: Math.round(
        (leads.filter((l) =>
          ['Counselor Assigned', 'Docs Pending', 'Offer Applied', 'Visa Filed', 'Enrolled'].includes(
            l.stage
          )
        ).length /
          Math.max(1, leads.length)) *
          100
      ),
      color: 'bg-sky-500'
    },
    {
      label: 'Docs Verified',
      count: leads.filter((l) =>
        ['Docs Pending', 'Offer Applied', 'Visa Filed', 'Enrolled'].includes(l.stage)
      ).length,
      pct: Math.round(
        (leads.filter((l) =>
          ['Docs Pending', 'Offer Applied', 'Visa Filed', 'Enrolled'].includes(l.stage)
        ).length /
          Math.max(1, leads.length)) *
          100
      ),
      color: 'bg-amber-500'
    },
    {
      label: 'Offer Letter',
      count: leads.filter((l) => ['Offer Applied', 'Visa Filed', 'Enrolled'].includes(l.stage))
        .length,
      pct: Math.round(
        (leads.filter((l) => ['Offer Applied', 'Visa Filed', 'Enrolled'].includes(l.stage)).length /
          Math.max(1, leads.length)) *
          100
      ),
      color: 'bg-emerald-500'
    },
    {
      label: 'Visa Approved',
      count: leads.filter((l) => ['Visa Filed', 'Enrolled'].includes(l.stage)).length,
      pct: Math.round(
        (leads.filter((l) => ['Visa Filed', 'Enrolled'].includes(l.stage)).length /
          Math.max(1, leads.length)) *
          100
      ),
      color: 'bg-teal-600'
    }
  ];

  return (
    <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Executive Command Center
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Real-time admissions velocity, SLA compliance & commission forecast for{' '}
            <strong className="text-slate-800 dark:text-slate-200">{tenant.name}</strong>
          </p>
        </div>

        <button
          onClick={() => onNavigate('pipeline')}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm"
        >
          <Kanban className="w-4 h-4" />
          <span>Open Counselor Kanban Board</span>
        </button>
      </div>

      {/* 5 TOP KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          title="Total Active Leads"
          value={leads.length.toString()}
          trend="+18.4% vs last week"
          icon={<Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />}
          accent="indigo"
        />
        <KpiCard
          title="Avg AI Response Time"
          value="11 sec"
          trend="99.2% faster than manual"
          icon={<Zap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
          accent="emerald"
        />
        <KpiCard
          title="Hot Leads (Score 75+)"
          value={hotLeads.length.toString()}
          trend={`${Math.round((hotLeads.length / Math.max(1, leads.length)) * 100)}% of pipeline`}
          icon={<Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
          accent="amber"
        />
        <KpiCard
          title="Active SLA Breaches"
          value={slaBreaches.length.toString()}
          trend={slaBreaches.length > 0 ? 'Immediate takeover needed' : '100% within 15m SLA'}
          icon={<AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
          accent={slaBreaches.length > 0 ? 'rose' : 'emerald'}
        />
        <KpiCard
          title="Projected Commission"
          value={`$${projectedCommissionUsd.toLocaleString()}`}
          trend="Weighted USD partner payout"
          icon={<DollarSign className="w-5 h-5 text-teal-600 dark:text-teal-400" />}
          accent="teal"
        />
      </div>

      {/* FUNNEL CONVERSION CHART + LIVE GOOGLE SHEETS & WEBHOOK AUDIT */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Funnel Chart */}
        <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold">Admissions Funnel Conversion</h2>
              <p className="text-xs text-slate-500">
                Inquiry &rarr; AI Qualified &rarr; Counseling Booked &rarr; Docs Verified &rarr; Offer Letter &rarr; Visa Approved
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 text-xs font-semibold">
              May & Sep 2027 Intakes
            </span>
          </div>

          <div className="space-y-3.5">
            {funnelStages.map((stage) => (
              <div key={stage.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{stage.label}</span>
                  <span className="text-slate-500">
                    <strong className="text-slate-900 dark:text-white">{stage.count}</strong> students ({stage.pct}%)
                  </span>
                </div>
                <div className="w-full h-3.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${stage.color} rounded-full transition-all duration-500`}
                    style={{ width: `${Math.max(8, stage.pct)}%` }}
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
              <h2 className="text-base font-bold">Live Ingestion & Sheets Bridge</h2>
              <p className="text-xs text-slate-500">Real-time webhook & bi-directional sync stream</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              Live
            </span>
          </div>

          <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[280px]">
            {syncLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-semibold">
                    {log.direction}
                  </span>
                  <span className="text-[11px] text-slate-400">{log.timestamp}</span>
                </div>
                <p className="font-bold mt-1">{log.leadName}</p>
                <p className="text-slate-600 dark:text-slate-300 text-[11px] mt-0.5">
                  {log.action}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* COUNSELOR LEADERBOARD & SLA COMPLIANCE TABLE */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold">Counselor Leaderboard & SLA Compliance</h2>
            <p className="text-xs text-slate-500">
              15-minute first-response SLA tracking across regional country specialists
            </p>
          </div>
          {slaBreaches.length > 0 && (
            <button
              onClick={() => onOpenLead(slaBreaches[0].id)}
              className="px-3 py-1.5 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Resolve Breached Lead: {slaBreaches[0].fullName}</span>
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
            {counselors.map((c) => {
              const assignedCount = leads.filter((l) => l.assignedCounselorId === c.id).length;
              return (
                <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-full ${c.color} text-white font-bold text-xs flex items-center justify-center`}
                      >
                        {c.avatar}
                      </div>
                      <div>
                        <p className="font-bold">{c.name}</p>
                        <p className="text-[11px] text-slate-500">{c.role}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex gap-1">
                      {c.specialty.map((sp) => (
                        <span
                          key={sp}
                          className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-medium"
                        >
                          {COUNTRY_FLAGS[sp]} {sp}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-semibold">{assignedCount} active</td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                      {c.avgResponseMins} mins
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500"
                          style={{ width: `${c.slaCompliance}%` }}
                        />
                      </div>
                      <span className="font-bold text-xs">{c.slaCompliance}%</span>
                    </div>
                  </td>
                  <td className="py-3.5 pl-4 text-right font-extrabold text-indigo-600 dark:text-indigo-400">
                    {c.conversions} Visas
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  trend,
  icon,
  accent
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
    teal: 'border-teal-200/70 dark:border-teal-900/50'
  };

  return (
    <div
      className={`p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border ${ringMap[accent]} shadow-sm`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</span>
        <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">{icon}</div>
      </div>
      <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2">{value}</p>
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">{trend}</p>
    </div>
  );
}

// ============================================================================
// 9. COUNSELOR KANBAN PIPELINE (ROUTE: `/pipeline`)
// ============================================================================

function CounselorKanbanView({
  leads,
  counselors,
  nowTick,
  onMoveStage,
  onSelectLead,
  onSimulateWebhook
}: {
  leads: Lead[];
  counselors: Counselor[];
  nowTick: number;
  onMoveStage: (leadId: string, stage: KanbanStage) => void;
  onSelectLead: (leadId: string) => void;
  onSimulateWebhook: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [tempFilter, setTempFilter] = useState<string>('ALL');
  const [counselorFilter, setCounselorFilter] = useState<string>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<KanbanStage | null>(null);

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      if (
        searchQuery.trim() &&
        !l.fullName.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !l.whatsapp.includes(searchQuery)
      ) {
        return false;
      }
      if (countryFilter !== 'ALL' && l.targetCountry !== countryFilter) return false;
      if (tempFilter !== 'ALL' && l.temperature !== tempFilter) return false;
      if (counselorFilter !== 'ALL' && l.assignedCounselorId !== counselorFilter) return false;
      if (sourceFilter !== 'ALL' && l.source !== sourceFilter) return false;
      return true;
    });
  }, [leads, searchQuery, countryFilter, tempFilter, counselorFilter, sourceFilter]);

  const formatSlaBadge = (lead: Lead) => {
    if (
      lead.firstContactedAt ||
      ['Docs Pending', 'Offer Applied', 'Visa Filed', 'Enrolled'].includes(lead.stage)
    ) {
      return {
        label: 'SLA Met • Contacted',
        style:
          'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
      };
    }
    const diffMs = lead.slaDeadline - nowTick;
    if (diffMs <= 0) {
      const overdueMins = Math.max(1, Math.floor(Math.abs(diffMs) / 60000));
      return {
        label: `SLA Breached (${overdueMins}m)`,
        style:
          'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40 animate-pulse'
      };
    }
    const mins = Math.floor(diffMs / 60000);
    const secs = Math.floor((diffMs % 60000) / 1000);
    return {
      label: `${mins}m ${secs.toString().padStart(2, '0')}s left to contact`,
      style:
        mins < 5
          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
          : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20'
    };
  };

  return (
    <div className="flex-1 flex flex-col max-w-full">
      {/* Kanban Header & Filter Toolbar */}
      <div className="px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight flex items-center gap-2">
              <span>Counselor Admissions Kanban</span>
              <span className="px-2 py-0.5 rounded-full text-xs bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-bold">
                {filteredLeads.length} Students
              </span>
            </h1>
            <p className="text-xs text-slate-500">
              Drag & drop cards across stages (auto-syncs to Google Sheets) or click any card for 360° AI Handoff Brief
            </p>
          </div>

          <button
            onClick={onSimulateWebhook}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Ingest Test Lead</span>
          </button>
        </div>

        {/* Multi-Facet Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student name or phone..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            <option value="ALL">All Target Countries</option>
            <option value="UK">🇬🇧 United Kingdom</option>
            <option value="Malaysia">🇲🇾 Malaysia</option>
            <option value="Australia">🇦🇺 Australia</option>
            <option value="Canada">🇨🇦 Canada</option>
            <option value="USA">🇺🇸 USA</option>
          </select>

          <select
            value={tempFilter}
            onChange={(e) => setTempFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            <option value="ALL">All AI Temperatures</option>
            <option value="Hot">🔥 Hot (Score 75+)</option>
            <option value="Warm">⚡ Warm (Score 45–74)</option>
            <option value="Cold">❄️ Cold (Score &lt;45)</option>
          </select>

          <select
            value={counselorFilter}
            onChange={(e) => setCounselorFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            <option value="ALL">All Assigned Counselors</option>
            {counselors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            <option value="ALL">All Lead Sources</option>
            <option value="Website Form">Website Form</option>
            <option value="AI Web Chat">AI Web Chat</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="Meta Ad">Meta Ad</option>
          </select>
        </div>
      </div>

      {/* 7-COLUMN HORIZONTAL SCROLL KANBAN BOARD */}
      <div className="flex-1 overflow-x-auto p-4 sm:p-6">
        <div className="inline-flex gap-4 min-h-[calc(100vh-250px)] items-start">
          {KANBAN_STAGES.map((stage) => {
            const columnLeads = filteredLeads.filter((l) => l.stage === stage);
            const isOver = dragOverStage === stage;

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStage(stage);
                }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain') || draggedLeadId;
                  if (id) {
                    onMoveStage(id, stage);
                  }
                  setDraggedLeadId(null);
                  setDragOverStage(null);
                }}
                className={`w-[300px] sm:w-[320px] shrink-0 rounded-2xl border transition-all flex flex-col max-h-[calc(100vh-235px)] ${
                  isOver
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                    : 'border-slate-200/90 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60'
                }`}
              >
                {/* Column Header */}
                <div className="p-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      {stage}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    {columnLeads.length}
                  </span>
                </div>

                {/* Cards Stack */}
                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {columnLeads.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      Drop student card here
                    </div>
                  ) : (
                    columnLeads.map((lead) => {
                      const counselor = counselors.find(
                        (c) => c.id === lead.assignedCounselorId
                      );
                      const sla = formatSlaBadge(lead);

                      const scorePillStyle =
                        lead.score >= 75
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          : lead.score >= 45
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                          : 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';

                      return (
                        <div
                          key={lead.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedLeadId(lead.id);
                            e.dataTransfer.setData('text/plain', lead.id);
                          }}
                          onDragEnd={() => {
                            setDraggedLeadId(null);
                            setDragOverStage(null);
                          }}
                          onClick={() => onSelectLead(lead.id)}
                          className="group p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 shadow-sm hover:shadow-md transition-all cursor-pointer space-y-2.5"
                        >
                          {/* Top Row: Student Name + AI Score Pill */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                                {lead.fullName}
                              </h3>
                              <p className="text-[11px] text-slate-500 truncate">
                                {lead.city} • {lead.source}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${scorePillStyle}`}
                            >
                              {lead.score} • {lead.temperature}
                            </span>
                          </div>

                          {/* Country, Degree & Intake */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 font-semibold">
                              {COUNTRY_FLAGS[lead.targetCountry]} {lead.targetCountry}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-medium">
                              {lead.degreeLevel}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-medium">
                              {lead.targetIntake}
                            </span>
                          </div>

                          {/* Budget & GPA Row */}
                          <div className="flex items-center justify-between text-xs pt-0.5">
                            <span className="text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                              {lead.gpa}
                            </span>
                            <span className="font-extrabold text-slate-800 dark:text-slate-200">
                              ${lead.budgetUsd.toLocaleString()} USD
                            </span>
                          </div>

                          {/* Footer: Live SLA Timer Badge + Counselor Avatar */}
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${sla.style}`}
                            >
                              <Clock className="w-3 h-3" />
                              <span>{sla.label}</span>
                            </span>

                            {counselor && (
                              <div
                                className={`w-6 h-6 rounded-full ${counselor.color} text-white text-[10px] font-bold flex items-center justify-center shrink-0`}
                                title={`Assigned: ${counselor.name}`}
                              >
                                {counselor.avatar}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 10. SLIDE-OVER STUDENT 360° DRAWER (AI BRIEF, OMNICHANNEL CHAT, DOCS)
// ============================================================================

function Student360Drawer({
  lead,
  counselors,
  nowTick,
  onClose,
  onMoveStage,
  onUpdateLead,
  onPushToast,
  onAppendSyncLog,
  onOpenPortal
}: {
  lead: Lead;
  counselors: Counselor[];
  nowTick: number;
  onClose: () => void;
  onMoveStage: (leadId: string, stage: KanbanStage) => void;
  onUpdateLead: (leadId: string, updates: Partial<Lead>) => void;
  onPushToast: (
    title: string,
    subtitle?: string,
    type?: 'success' | 'info' | 'warning'
  ) => void;
  onAppendSyncLog: (
    direction: SyncLogEntry['direction'],
    leadName: string,
    action: string
  ) => void;
  onOpenPortal: (leadId: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<'brief' | 'chat' | 'docs'>('brief');
  const [simMessage, setSimMessage] = useState<string>('');
  const [simLoading, setSimLoading] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const counselor = counselors.find((c) => c.id === lead.assignedCounselorId) || counselors[0];

  const handleCopyMagicLink = () => {
    const fakeUrl = `https://portal.counselpilot.io/portal/${lead.portalToken}`;
    navigator.clipboard?.writeText(fakeUrl).catch(() => {});
    setCopiedLink(true);
    onPushToast(
      'Magic Upload Link Copied!',
      `${fakeUrl} — Ready to paste in WhatsApp`,
      'success'
    );
    setTimeout(() => setCopiedLink(false), 3000);
  };

  // Live Omnichannel Simulator (Tests AI Replies vs Counselor Takeover)
  const handleSimulateStudentOrCounselorMsg = async (
    text: string,
    asCounselor = false
  ) => {
    if (!text.trim() || simLoading) return;
    setSimMessage('');

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (asCounselor) {
      const counselorMsg: ChatMessage = {
        id: `m_${Date.now()}_cns`,
        sender: 'Counselor',
        senderName: counselor?.name || 'Senior Counselor',
        text: text.trim(),
        timestamp: timeStr,
        channel: 'WhatsApp'
      };
      onUpdateLead(lead.id, {
        messages: [...lead.messages, counselorMsg],
        firstContactedAt: lead.firstContactedAt || Date.now(),
        aiTakeoverPaused: true
      });
      onPushToast('WhatsApp reply sent by Counselor', 'SLA marked met & AI Autopilot paused.', 'info');
      return;
    }

    // Student message arrives
    setSimLoading(true);
    const studentMsg: ChatMessage = {
      id: `m_${Date.now()}_stu`,
      sender: 'Student',
      senderName: lead.fullName,
      text: text.trim(),
      timestamp: timeStr,
      channel: 'WhatsApp'
    };

    const updatedMessages = [...lead.messages, studentMsg];
    onUpdateLead(lead.id, {
      messages: updatedMessages,
      engagementCount: lead.engagementCount + 1
    });

    if (lead.aiTakeoverPaused) {
      setSimLoading(false);
      onPushToast(
        'New Student Message Received',
        'AI Autopilot is paused (Counselor Takeover active).',
        'warning'
      );
      return;
    }

    // AI Autopilot generates instant reply
    const fallback = deterministicSlotExtractor(text, lead);
    let replyText = fallback.reply;

    const geminiRes = await callGeminiWithBackoff(
      {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `You are CounselPilot AI Co-Pilot replying on WhatsApp to ${lead.fullName} (Target: ${lead.targetCountry} ${lead.degreeLevel}, GPA: ${lead.gpa}, Budget: $${lead.budgetUsd}). Student just asked: "${text}". Reply helpfully in 2 sentences.`
              }
            ]
          }
        ]
      },
      1
    );
    const aiText = geminiRes?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (aiText) replyText = aiText;

    const aiMsg: ChatMessage = {
      id: `m_${Date.now()}_ai`,
      sender: 'CounselPilot AI',
      senderName: 'CounselPilot AI Concierge',
      text: replyText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      channel: 'WhatsApp'
    };

    onUpdateLead(lead.id, {
      ...fallback.slots,
      messages: [...updatedMessages, aiMsg],
      engagementCount: lead.engagementCount + 2
    });
    setSimLoading(false);
  };

  const verifiedCount = lead.documents.filter((d) => d.status === 'AI Verified').length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 bg-slate-50/80 dark:bg-slate-900">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold">{lead.fullName}</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                  lead.score >= 75
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : lead.score >= 45
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                }`}
              >
                AI Score: {lead.score}/100 ({lead.temperature})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" /> {lead.whatsapp}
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
            <span className="font-bold text-slate-500">Pipeline Stage:</span>
            <select
              value={lead.stage}
              onChange={(e) => onMoveStage(lead.id, e.target.value as KanbanStage)}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-indigo-600 dark:text-indigo-400"
            >
              {KANBAN_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => onOpenPortal(lead.id)}
            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview Student Upload Portal</span>
          </button>
        </div>

        {/* 360° Tabs */}
        <div className="px-5 border-b border-slate-200 dark:border-slate-800 flex gap-4 bg-white dark:bg-slate-900">
          <button
            onClick={() => setActiveTab('brief')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'brief'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>AI Handoff Brief & Profile</span>
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'chat'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Omnichannel Chat & AI Co-Pilot</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px]">
              {lead.messages.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('docs')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'docs'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileCheck className="w-4 h-4" />
            <span>Visa Docs Checklist</span>
            <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]">
              {verifiedCount}/{lead.documents.length}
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
                  <span className="text-indigo-600 dark:text-indigo-400">{lead.score} / 100 pts</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-400 block">Academic & English</span>
                    <strong className="text-sm">{lead.scoreBreakdown.academic} / 35</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-400 block">Financial Fit (USD)</span>
                    <strong className="text-sm">{lead.scoreBreakdown.financial} / 30</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-400 block">Intake Urgency</span>
                    <strong className="text-sm">{lead.scoreBreakdown.urgency} / 20</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-400 block">Engagement Velocity</span>
                    <strong className="text-sm">{lead.scoreBreakdown.engagement} / 15</strong>
                  </div>
                </div>
              </div>

              {/* 4-Bullet Executive AI Handoff Summary */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/80 to-emerald-50/50 dark:from-indigo-950/40 dark:to-emerald-950/20 border border-indigo-200/70 dark:border-indigo-800/60 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  <Bot className="w-4 h-4" />
                  <span>4-Point AI Counselor Handoff Brief</span>
                </div>

                <ul className="space-y-2.5 text-xs leading-relaxed">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Academic & English Fit:</strong> {lead.aiBrief.academicFit}
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <DollarSign className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Budget Readiness (USD):</strong> {lead.aiBrief.budgetReadiness}
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Key Objections & Risk Notes:</strong> {lead.aiBrief.keyObjections}
                    </div>
                  </li>
                  <li className="flex items-start gap-2">
                    <GraduationCap className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
                    <div className="w-full">
                      <strong>Top 3 Recommended Partner Universities:</strong>
                      <div className="mt-2 space-y-1.5">
                        {lead.aiBrief.recommendedUniversities.map((uni, i) => (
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
                    <label className="block font-semibold text-slate-500 mb-1">Target Country</label>
                    <select
                      value={lead.targetCountry}
                      onChange={(e) =>
                        onUpdateLead(lead.id, { targetCountry: e.target.value as TargetCountry })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                    >
                      {(['UK', 'Malaysia', 'Australia', 'Canada', 'USA'] as TargetCountry[]).map(
                        (c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Degree Level</label>
                    <select
                      value={lead.degreeLevel}
                      onChange={(e) =>
                        onUpdateLead(lead.id, { degreeLevel: e.target.value as DegreeLevel })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                    >
                      {(['Foundation', "Bachelor's", "Master's", 'PhD'] as DegreeLevel[]).map(
                        (d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">
                      Annual Tuition Budget (USD)
                    </label>
                    <input
                      type="number"
                      step={500}
                      value={lead.budgetUsd}
                      onChange={(e) =>
                        onUpdateLead(lead.id, { budgetUsd: Number(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">
                      English Test Status
                    </label>
                    <input
                      type="text"
                      value={lead.englishTest}
                      onChange={(e) => onUpdateLead(lead.id, { englishTest: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">Target Intake</label>
                    <select
                      value={lead.targetIntake}
                      onChange={(e) => onUpdateLead(lead.id, { targetIntake: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                    >
                      <option value="Jan/Feb 2027">Jan/Feb 2027</option>
                      <option value="May 2027">May 2027</option>
                      <option value="Sep 2027">Sep 2027</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-500 mb-1">
                      Assigned Counselor
                    </label>
                    <select
                      value={lead.assignedCounselorId}
                      onChange={(e) =>
                        onUpdateLead(lead.id, { assignedCounselorId: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                    >
                      {counselors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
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
                    {lead.aiTakeoverPaused
                      ? 'Paused (Human Counselor Active)'
                      : 'Active (Auto-qualifying on WhatsApp)'}
                  </span>
                </div>
                <button
                  onClick={() =>
                    onUpdateLead(lead.id, {
                      aiTakeoverPaused: !lead.aiTakeoverPaused,
                      firstContactedAt: lead.firstContactedAt || Date.now()
                    })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    lead.aiTakeoverPaused
                      ? 'bg-emerald-600 text-white'
                      : 'bg-indigo-600 text-white'
                  }`}
                >
                  {lead.aiTakeoverPaused ? 'Resume AI Autopilot' : 'Take Over from AI'}
                </button>
              </div>

              {/* Message Thread */}
              <div className="flex-1 space-y-3 overflow-y-auto p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 min-h-[260px]">
                {lead.messages.map((m) => {
                  const isStudent = m.sender === 'Student';
                  const isAI = m.sender === 'CounselPilot AI';

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isStudent ? 'items-start' : 'items-end'}`}
                    >
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-1">
                        <span className="font-bold">
                          {isAI ? '🤖 CounselPilot AI' : isStudent ? `🎓 ${m.senderName}` : `👤 ${m.senderName}`}
                        </span>
                        <span>• {m.channel}</span>
                        <span>• {m.timestamp}</span>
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
                        {m.text}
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
                  `Hi ${lead.fullName.split(' ')[0]}, please upload your Passport & Transcripts here: https://portal.counselpilot.io/portal/${lead.portalToken}`,
                  `Great news! ${lead.aiBrief.recommendedUniversities[0].name} offers ${lead.aiBrief.recommendedUniversities[0].scholarship} for ${lead.targetIntake}.`,
                  `Are you free today at 5:00 PM BST for a quick 10-min Zoom counseling call?`
                ].map((tpl, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleSimulateStudentOrCounselorMsg(tpl, true)}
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
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleSimulateStudentOrCounselorMsg(simMessage, false)}
                    className="px-3 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 text-white text-xs font-bold"
                    title="Simulate Student Sending This Message"
                  >
                    As Student
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulateStudentOrCounselorMsg(simMessage, true)}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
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
                    https://portal.counselpilot.io/portal/{lead.portalToken}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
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
                {lead.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1 max-w-md">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold">{doc.name}</span>
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-500">
                          {doc.category}
                        </span>
                      </div>
                      {doc.aiNotes ? (
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                          ✓ {doc.aiNotes}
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
                          onClick={() => {
                            const updatedDocs = lead.documents.map((d) =>
                              d.id === doc.id
                                ? {
                                    ...d,
                                    status: 'AI Verified' as DocStatus,
                                    aiNotes:
                                      'Counselor + AI Vision Verified • Authentic & Legible (99.4%)',
                                    confidence: 99
                                  }
                                : d
                            );
                            onUpdateLead(lead.id, { documents: updatedDocs });
                            onAppendSyncLog(
                              'PUSH -> Google Sheets',
                              lead.fullName,
                              `Document verified: ${doc.name}`
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 text-[11px] font-bold"
                        >
                          Verify
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 11. STUDENT MAGIC-LINK UPLOAD PORTAL (ROUTE: `/portal/:token`)
// ============================================================================

function StudentMagicUploadPortal({
  leads,
  counselors,
  selectedPortalLeadId,
  onSelectPortalLead,
  onUpdateLead,
  onPushToast,
  onAppendSyncLog,
  onBackToCrm
}: {
  leads: Lead[];
  counselors: Counselor[];
  selectedPortalLeadId: string;
  onSelectPortalLead: (id: string) => void;
  onUpdateLead: (leadId: string, updates: Partial<Lead>) => void;
  onPushToast: (
    title: string,
    subtitle?: string,
    type?: 'success' | 'info' | 'warning'
  ) => void;
  onAppendSyncLog: (
    direction: SyncLogEntry['direction'],
    leadName: string,
    action: string
  ) => void;
  onBackToCrm: (leadId: string) => void;
}) {
  const [verifyingDocId, setVerifyingDocId] = useState<string | null>(null);

  const studentLead =
    leads.find((l) => l.id === selectedPortalLeadId) || leads[0];

  if (!studentLead) return null;

  const counselor =
    counselors.find((c) => c.id === studentLead.assignedCounselorId) || counselors[0];

  const verifiedCount = studentLead.documents.filter((d) => d.status === 'AI Verified').length;
  const progressPct = Math.round((verifiedCount / Math.max(1, studentLead.documents.length)) * 100);

  const handleSimulatedUpload = (doc: StudentDocument, fileName?: string) => {
    setVerifyingDocId(doc.id);

    setTimeout(() => {
      const notesByCategory: Record<StudentDocument['category'], string> = {
        Identity: 'Passport valid until 2031-06-18 • Name & DOB matched 100% - Passed',
        Academic: `Academic GPA (${studentLead.gpa}) extracted & verified against board seal - Passed`,
        Language: `Language proficiency (${studentLead.englishTest}) TRF checksum verified - Passed`,
        Financial: `Solvency balance exceeds $${COUNTRY_BUDGET_FLOORS[studentLead.targetCountry].toLocaleString()} USD requirement - Passed`,
        Statement: 'SOP originality & target university alignment verified - Passed'
      };

      const updatedDocs = studentLead.documents.map((d) =>
        d.id === doc.id
          ? {
              ...d,
              status: 'AI Verified' as DocStatus,
              fileName: fileName || `${doc.name.split(' ')[0].toLowerCase()}_scan.pdf`,
              uploadedAt: 'Just now',
              aiNotes: notesByCategory[doc.category],
              confidence: 98.8
            }
          : d
      );

      onUpdateLead(studentLead.id, {
        documents: updatedDocs,
        engagementCount: studentLead.engagementCount + 1
      });

      onAppendSyncLog(
        'PUSH -> Google Sheets',
        studentLead.fullName,
        `AI Vision verified "${doc.name}" via Magic Link Portal`
      );

      pushPortalSuccess(doc.name);
      setVerifyingDocId(null);
    }, 1100);
  };

  const pushPortalSuccess = (docName: string) => {
    onPushToast(
      `AI Vision Verified: ${docName}`,
      `Counselor ${counselor?.name || 'Nusrat'}'s CRM Drawer updated in real time!`,
      'success'
    );
  };

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-6 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Demo Switcher Banner */}
        <div className="p-3.5 rounded-2xl bg-indigo-950 text-white flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>
              <strong>Magic-Link Preview Mode:</strong> Passwordless student view
            </span>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={studentLead.id}
              onChange={(e) => onSelectPortalLead(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold"
            >
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  Portal for: {l.fullName} ({l.targetCountry})
                </option>
              ))}
            </select>
            <button
              onClick={() => onBackToCrm(studentLead.id)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 font-bold"
            >
              View in CRM Drawer
            </button>
          </div>
        </div>

        {/* Mobile-First Student Welcome & Counselor Card */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                CounselPilot Secure Upload Portal
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold mt-1">
                Welcome, {studentLead.fullName} 👋
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {COUNTRY_FLAGS[studentLead.targetCountry]} {studentLead.targetCountry} •{' '}
                {studentLead.degreeLevel} • {studentLead.targetIntake} Intake
              </p>
            </div>

            {counselor && (
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700">
                <div
                  className={`w-10 h-10 rounded-full ${counselor.color} text-white font-bold text-xs flex items-center justify-center`}
                >
                  {counselor.avatar}
                </div>
                <div className="text-xs">
                  <p className="text-slate-400">Your Dedicated Counselor</p>
                  <p className="font-bold">{counselor.name}</p>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    ● Online on WhatsApp
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Overall Document Completion Progress */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Application File Readiness</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                {verifiedCount} of {studentLead.documents.length} Verified ({progressPct}%)
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Interactive Upload Dropzones */}
        <div className="space-y-3">
          {studentLead.documents.map((doc) => {
            const isVerifying = verifyingDocId === doc.id;
            const isVerified = doc.status === 'AI Verified';

            return (
              <div
                key={doc.id}
                className={`p-5 rounded-2xl border transition-all ${
                  isVerified
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/70'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{doc.name}</span>
                      {doc.required && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                          Required
                        </span>
                      )}
                    </div>
                    {doc.aiNotes ? (
                      <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{doc.aiNotes}</span>
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500">
                        PDF, JPG, or PNG (Max 15MB) • Instant AI Vision check for expiry & clarity
                      </p>
                    )}
                  </div>

                  <div>
                    {isVerifying ? (
                      <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>AI Vision Scanning...</span>
                      </div>
                    ) : isVerified ? (
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                        <ShieldCheck className="w-4 h-4" />
                        <span>AI Verified ({doc.confidence}%)</span>
                      </span>
                    ) : (
                      <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-all">
                        <Upload className="w-4 h-4" />
                        <span>Upload & AI Verify</span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            handleSimulatedUpload(doc, f?.name);
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 12. INTEGRATIONS & TWO-WAY GOOGLE SHEETS BRIDGE (ROUTE: `/settings`)
// ============================================================================

function IntegrationsSettingsView({
  tenant,
  onUpdateTenant,
  syncLogs,
  onTriggerManualSync,
  onSimulateWebhook,
  onOpenSchema
}: {
  tenant: Tenant;
  onUpdateTenant: (updates: Partial<Tenant>) => void;
  syncLogs: SyncLogEntry[];
  onTriggerManualSync: () => void;
  onSimulateWebhook: () => void;
  onOpenSchema: () => void;
}) {
  const [sheetIdInput, setSheetIdInput] = useState<string>(tenant.googleSheetId);
  const [phoneIdInput, setPhoneIdInput] = useState<string>(tenant.whatsappPhoneId);
  const [slaInput, setSlaInput] = useState<number>(tenant.slaMinutes);
  const [copiedWebhook, setCopiedWebhook] = useState<boolean>(false);

  const webhookUrl = 'https://api.counselpilot.io/api/v1/leads/ingest';

  const handleCopyWebhook = () => {
    navigator.clipboard?.writeText(webhookUrl).catch(() => {});
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2500);
  };

  return (
    <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Integrations, Webhooks & Two-Way Google Sheets Bridge
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Tenant Isolation ID: <code className="font-mono text-indigo-600">{tenant.id}</code>
          </p>
        </div>

        <button
          onClick={onOpenSchema}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold flex items-center gap-2 hover:bg-slate-50"
        >
          <Code2 className="w-4 h-4 text-indigo-600" />
          <span>View PostgreSQL & RLS Schema</span>
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Card 1: Two-Way Google Sheets Sync */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center font-extrabold">
                GS
              </div>
              <div>
                <h2 className="text-base font-bold">Two-Way Google Sheets Sync</h2>
                <p className="text-xs text-slate-500">
                  Pushes new leads, AI scores & Kanban moves; pulls manual sheet edits
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold">
              <input
                type="checkbox"
                checked={tenant.googleSyncEnabled}
                onChange={(e) => onUpdateTenant({ googleSyncEnabled: e.target.checked })}
                className="accent-emerald-600 w-4 h-4"
              />
              <span>Live Sync</span>
            </label>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-500 mb-1">Google Spreadsheet ID</label>
              <input
                type="text"
                value={sheetIdInput}
                onChange={(e) => setSheetIdInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => onUpdateTenant({ googleSheetId: sheetIdInput })}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              >
                Save Sheet ID
              </button>
              <button
                onClick={onTriggerManualSync}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync Now</span>
              </button>
            </div>
          </div>
        </div>

        {/* Card 2: Meta WhatsApp Cloud API & Lead Ingestion Webhook */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Meta WhatsApp Cloud API & Webhook</h2>
              <p className="text-xs text-slate-500">
                Ingests Website Forms, Meta Lead Ads & WhatsApp messages
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-500 mb-1">
                Unified Lead Ingestion Webhook URL
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={webhookUrl}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[11px]"
                />
                <button
                  onClick={handleCopyWebhook}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                >
                  {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-500 mb-1">WhatsApp Phone ID</label>
                <input
                  type="text"
                  value={phoneIdInput}
                  onChange={(e) => setPhoneIdInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-500 mb-1">First-Contact SLA (Mins)</label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={slaInput}
                  onChange={(e) => setSlaInput(Number(e.target.value) || 15)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() =>
                  onUpdateTenant({ whatsappPhoneId: phoneIdInput, slaMinutes: slaInput })
                }
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              >
                Save API & SLA Rules
              </button>
              <button
                onClick={onSimulateWebhook}
                className="px-4 py-2 rounded-xl border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Send Test Webhook Payload</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Sync Audit Table */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <h3 className="text-sm font-bold mb-3">Two-Way Google Sheets & Webhook Sync Log</h3>
        <div className="space-y-2">
          {syncLogs.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-mono text-[10px] font-bold">
                  {log.direction}
                </span>
                <span className="font-bold">{log.leadName}</span>
                <span className="text-slate-500">{log.action}</span>
              </div>
              <span className="text-[11px] text-slate-400">{log.timestamp}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 13. POSTGRESQL / SUPABASE SCHEMA & SCORING SPECIFICATION MODAL
// ============================================================================

function SchemaModal({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  const handleCopySql = () => {
    navigator.clipboard?.writeText(POSTGRES_SCHEMA_SQL).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-extrabold">
              PostgreSQL / Supabase Multi-Tenant Schema & RLS
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopySql}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied SQL' : 'Copy SQL'}</span>
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto bg-slate-950 text-emerald-300 font-mono text-xs leading-relaxed">
          <pre>{POSTGRES_SCHEMA_SQL}</pre>
        </div>
      </div>
    </div>
  );
}