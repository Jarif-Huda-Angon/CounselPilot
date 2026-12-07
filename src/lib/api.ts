import type {
  AiHandoffBrief,
  DashboardMetrics,
  DegreeLevel,
  ExtractedChatSlots,
  IntegrationSettings,
  Lead,
  LeadSource,
  LeadStage,
  Message,
  SheetSyncLogEntry,
  StudentDocument,
  TargetCountry,
  Tenant,
  User,
} from '../shared/types.ts';

export interface SheetRowMirror {
  rowNumber: number;
  leadId: string;
  fullName: string;
  whatsappNumber: string;
  targetCountry: TargetCountry;
  degreeLevel: DegreeLevel;
  annualBudgetUsd: number;
  aiScore: number;
  stage: LeadStage;
  counselorName: string;
  notes: string;
  lastSyncedAt: string;
}

export interface LeadDetailResponse {
  lead: Lead;
  messages: Message[];
  documents: StudentDocument[];
  counselor: User | null;
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function ingestLead(payload: {
  fullName: string;
  whatsappNumber: string;
  email?: string;
  city?: string;
  targetCountry: TargetCountry;
  degreeLevel: DegreeLevel;
  lastGpa: string;
  englishTestStatus: string;
  annualBudgetUsd: number;
  targetIntake: string;
  source?: LeadSource;
  utmSource?: string;
  utmCampaign?: string;
}): Promise<{ lead: Lead; isNew: boolean; sheetSyncLatencyMs: number; syncMessage: string }> {
  const res = await fetch('/api/v1/leads/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function sendAssistantChat(payload: {
  message: string;
  history: Array<{ role: 'student' | 'assistant'; text: string }>;
  currentSlots: ExtractedChatSlots;
  leadId?: string;
  utmSource?: string;
  utmCampaign?: string;
}): Promise<{
  reply: string;
  slots: ExtractedChatSlots;
  mode: 'gemini' | 'deterministic_offline';
  lead: Lead | null;
  syncMessage: string;
}> {
  const res = await fetch('/api/v1/chat/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function fetchDashboard(): Promise<{ tenant: Tenant; metrics: DashboardMetrics }> {
  const res = await fetch('/api/v1/dashboard');
  return handleJson(res);
}

export async function fetchLeads(): Promise<{ tenant: Tenant; leads: Lead[]; counselors: User[] }> {
  const res = await fetch('/api/v1/leads');
  return handleJson(res);
}

export async function fetchLeadDetail(id: string): Promise<LeadDetailResponse> {
  const res = await fetch(`/api/v1/leads/${encodeURIComponent(id)}`);
  return handleJson(res);
}

export async function updateLead(
  id: string,
  patch: Partial<{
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
    assignedCounselorId: string | null;
    aiTakeover: boolean;
    notes: string;
  }>,
): Promise<{ lead: Lead; detail: LeadDetailResponse }> {
  const res = await fetch(`/api/v1/leads/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return handleJson(res);
}

export async function regenerateLeadBrief(id: string): Promise<{ lead: Lead; brief: AiHandoffBrief }> {
  const res = await fetch(`/api/v1/leads/${encodeURIComponent(id)}/brief/regenerate`, {
    method: 'POST',
  });
  return handleJson(res);
}

export async function postLeadMessage(
  id: string,
  payload: {
    senderType: 'Student' | 'CounselPilot AI' | 'Counselor';
    channel?: 'WhatsApp' | 'Web Chat' | 'Portal';
    body: string;
  },
): Promise<{ message: Message; aiReply: Message | null; detail: LeadDetailResponse }> {
  const res = await fetch(`/api/v1/leads/${encodeURIComponent(id)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function fetchPortal(token: string): Promise<{
  lead: Lead;
  documents: StudentDocument[];
  counselor: User | null;
  tenant: Tenant;
}> {
  const res = await fetch(`/api/v1/portal/${encodeURIComponent(token)}`);
  return handleJson(res);
}

export async function uploadPortalDocument(
  token: string,
  docId: string,
  payload: { fileName: string; fileMimeType: string; base64Data?: string },
): Promise<{ document: StudentDocument; lead: Lead }> {
  const res = await fetch(
    `/api/v1/portal/${encodeURIComponent(token)}/documents/${encodeURIComponent(docId)}/upload`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return handleJson(res);
}

export async function fetchSettings(): Promise<{
  settings: IntegrationSettings;
  syncLogs: SheetSyncLogEntry[];
  sheetRows: SheetRowMirror[];
}> {
  const res = await fetch('/api/v1/settings');
  return handleJson(res);
}

export async function updateSettings(patch: Record<string, unknown>): Promise<{ settings: IntegrationSettings }> {
  const res = await fetch('/api/v1/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return handleJson(res);
}

export async function syncSheetsNow(
  editedRows?: Array<{ leadId: string; stage?: LeadStage; notes?: string }>,
): Promise<{
  log: SheetSyncLogEntry;
  sheetRows: SheetRowMirror[];
  updatedLeads: number;
  syncLogs: SheetSyncLogEntry[];
}> {
  const res = await fetch('/api/v1/integrations/sheets/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ editedRows }),
  });
  return handleJson(res);
}
