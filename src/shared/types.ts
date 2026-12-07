export type TargetCountry = 'UK' | 'Malaysia' | 'Australia' | 'Canada' | 'USA';

export type DegreeLevel = 'Foundation' | 'Bachelors' | 'Masters' | 'PhD';

export type LeadStage =
  | 'New Inquiry'
  | 'AI Qualifying'
  | 'Counselor Assigned'
  | 'Docs Pending'
  | 'Offer Applied'
  | 'Visa Filed'
  | 'Enrolled';

export const LEAD_STAGES: LeadStage[] = [
  'New Inquiry',
  'AI Qualifying',
  'Counselor Assigned',
  'Docs Pending',
  'Offer Applied',
  'Visa Filed',
  'Enrolled',
];

export type LeadTemperature = 'Hot' | 'Warm' | 'Cold';

export type LeadSource = 'Website Form' | 'AI Web Chat' | 'WhatsApp' | 'Meta Ad';

export type DocumentStatus = 'Missing' | 'Uploaded' | 'AI Verified' | 'Rejected';

export type MessageSenderType = 'Student' | 'CounselPilot AI' | 'Counselor';

export interface Tenant {
  id: string;
  name: string;
  brandDisplayName: string;
  tagline: string;
  city?: string;
  primaryCountry: string;
  slaMinutes: number;
  googleSheetId: string;
  liveSheetSync: boolean;
  whatsappPhoneId?: string;
}

export interface User {
  id: string;
  tenantId: string;
  fullName: string;
  email: string;
  role: 'admin' | 'senior_counselor' | 'counselor' | 'visa_specialist';
  avatarUrl: string;
  specialtyCountries: TargetCountry[];
  isActive: boolean;
}

export interface LeadScoreBreakdown {
  academicFit: number; // max 35
  financialReadiness: number; // max 30
  intakeUrgency: number; // max 20
  engagementVelocity: number; // max 15
  total: number; // 0-100
  rationale: string;
}

export interface RecommendedUniversityDetail {
  name: string;
  program: string;
  tuitionUsd: number;
  scholarship: string;
  estCommissionUsd: number;
}

export interface AiHandoffBrief {
  academicFitSummary: string;
  budgetReadinessSummary: string;
  keyObjections: string;
  recommendedUniversities: string[];
  recommendedUniversityDetails?: RecommendedUniversityDetail[];
  generatedAt: string;
  mode: 'gemini' | 'deterministic_offline';
}

export interface Lead {
  id: string;
  tenantId: string;
  fullName: string;
  whatsappNumber: string;
  email: string;
  city: string;
  targetCountry: TargetCountry;
  degreeLevel: DegreeLevel;
  lastGpa: string;
  englishTestStatus: string;
  annualBudgetUsd: number;
  targetIntake: string;
  stage: LeadStage;
  aiScore: number;
  scoreBreakdown: LeadScoreBreakdown;
  temperature: LeadTemperature;
  source: LeadSource;
  utmSource: string;
  utmCampaign: string;
  assignedCounselorId: string | null;
  aiTakeover: boolean;
  aiHandoffBrief: AiHandoffBrief;
  magicPortalToken: string;
  slaDeadlineAt: string;
  firstContactedAt: string | null;
  estimatedCommissionUsd: number;
  sheetRowNumber: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  tenantId: string;
  leadId: string;
  senderType: MessageSenderType;
  senderName: string;
  channel: 'WhatsApp' | 'Web Chat' | 'Portal';
  body: string;
  createdAt: string;
}

export interface CountryDocTemplate {
  id: string;
  tenantId: string;
  targetCountry: TargetCountry;
  degreeLevel: DegreeLevel;
  docCode: string;
  docTitle: string;
  description: string;
  isRequired: boolean;
  sortOrder: number;
}

export interface StudentDocument {
  id: string;
  tenantId: string;
  leadId: string;
  docCode: string;
  docTitle: string;
  description: string;
  status: DocumentStatus;
  fileName: string | null;
  fileMimeType: string | null;
  aiVerificationNotes: string | null;
  verifiedAt: string | null;
  updatedAt: string;
}

export interface SheetSyncLogEntry {
  id: string;
  tenantId: string;
  direction: 'push' | 'pull' | 'bidirectional';
  rowsPushed: number;
  rowsPulled: number;
  latencyMs: number;
  status: 'success' | 'warning' | 'error';
  summary: string;
  createdAt: string;
}

export interface IntegrationSettings {
  tenantId: string;
  whatsappPhoneNumberId: string;
  whatsappBusinessAccountId: string;
  whatsappAccessTokenMasked: string;
  whatsappHasToken: boolean;
  whatsappWebhookUrl: string;
  whatsappVerifyToken: string;
  googleSheetId: string;
  googleSheetTabName: string;
  liveSheetSync: boolean;
  slaResponseMinutes: number;
  slaAutoEscalate: boolean;
  autoAssignRoundRobin: boolean;
  updatedAt: string;
}

export interface CounselorLeaderboardRow {
  counselor: User;
  assignedCount: number;
  hotLeadsCount: number;
  enrolledCount: number;
  slaCompliancePct: number;
  avgResponseMinutes: number;
  pipelineCommissionUsd: number;
}

export interface FunnelStageMetric {
  stage: string;
  count: number;
  conversionPct: number;
}

export interface DashboardMetrics {
  totalActiveLeads: number;
  avgAiResponseTimeLabel: string;
  hotLeadsCount: number;
  activeSlaBreaches: number;
  projectedCommissionUsd: number;
  funnel: FunnelStageMetric[];
  counselorLeaderboard: CounselorLeaderboardRow[];
}

export interface ExtractedChatSlots {
  fullName?: string;
  whatsappNumber?: string;
  targetCountry?: TargetCountry;
  secondaryCountry?: TargetCountry;
  degreeLevel?: DegreeLevel;
  lastGpa?: string;
  englishTestStatus?: string;
  annualBudgetUsd?: number;
  targetIntake?: string;
}
