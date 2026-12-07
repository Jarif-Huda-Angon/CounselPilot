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

function withTenant(path: string, tenantId?: string): string {
  if (!tenantId) return path;
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}tenantId=${encodeURIComponent(tenantId)}`;
}

export async function fetchTenants(): Promise<{ tenants: Tenant[] }> {
  const res = await fetch('/api/v1/tenants');
  return handleJson(res);
}

export async function ingestLead(payload: {
  tenantId?: string;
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
  notes?: string;
  initialMessage?: string;
}): Promise<{ lead: Lead; isNew: boolean; sheetSyncLatencyMs: number; syncMessage: string }> {
  const res = await fetch('/api/v1/leads/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function sendAssistantChat(payload: {
  tenantId?: string;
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

export async function fetchDashboard(tenantId?: string): Promise<{
  tenant: Tenant;
  tenants: Tenant[];
  metrics: DashboardMetrics;
  syncLogs: SheetSyncLogEntry[];
}> {
  const res = await fetch(withTenant('/api/v1/dashboard', tenantId));
  return handleJson(res);
}

export async function fetchLeads(tenantId?: string): Promise<{
  tenant: Tenant;
  tenants: Tenant[];
  leads: Lead[];
  counselors: User[];
}> {
  const res = await fetch(withTenant('/api/v1/leads', tenantId));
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

export async function verifyLeadDocument(
  leadId: string,
  docId: string,
): Promise<{ document: StudentDocument; lead: Lead; detail: LeadDetailResponse }> {
  const res = await fetch(
    `/api/v1/leads/${encodeURIComponent(leadId)}/documents/${encodeURIComponent(docId)}/verify`,
    { method: 'POST' },
  );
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

export async function fetchSettings(tenantId?: string): Promise<{
  tenant: Tenant;
  settings: IntegrationSettings;
  syncLogs: SheetSyncLogEntry[];
  sheetRows: SheetRowMirror[];
}> {
  const res = await fetch(withTenant('/api/v1/settings', tenantId));
  return handleJson(res);
}

export async function updateSettings(
  patch: Record<string, unknown>,
  tenantId?: string,
): Promise<{ tenant: Tenant; settings: IntegrationSettings }> {
  const res = await fetch(withTenant('/api/v1/settings', tenantId), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...patch, tenantId }),
  });
  return handleJson(res);
}

export async function syncSheetsNow(
  editedRows?: Array<{ leadId: string; stage?: LeadStage; notes?: string }>,
  tenantId?: string,
): Promise<{
  log: SheetSyncLogEntry;
  sheetRows: SheetRowMirror[];
  updatedLeads: number;
  syncLogs: SheetSyncLogEntry[];
}> {
  const res = await fetch(withTenant('/api/v1/integrations/sheets/sync', tenantId), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ editedRows, tenantId }),
  });
  return handleJson(res);
}
