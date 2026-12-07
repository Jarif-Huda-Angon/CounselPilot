import 'dotenv/config';
import express, { type Express } from 'express';
import {
  extractChatSlotsAndReply,
  generateCopilotReply,
  generateHandoffBrief,
  verifyUploadedDocument,
} from './gemini.ts';
import { store } from './store.ts';
import {
  LEAD_STAGES,
  type DegreeLevel,
  type ExtractedChatSlots,
  type LeadSource,
  type TargetCountry,
} from '../shared/types.ts';

const VALID_COUNTRIES: TargetCountry[] = ['UK', 'Malaysia', 'Australia', 'Canada', 'USA'];
const VALID_DEGREES: DegreeLevel[] = ['Foundation', 'Bachelors', 'Masters', 'PhD'];
const VALID_SOURCES: LeadSource[] = ['Website Form', 'AI Web Chat', 'WhatsApp', 'Meta Ad'];

export function createApiApp(): Express {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'CounselPilot',
      storageMode: store.isPostgresConfigured() ? 'postgres' : 'in_memory_seed',
    });
  });

  // 1. Webhook Lead Ingestion API (Public Website Form, Meta Lead Ads, WhatsApp Cloud API)
  app.post('/api/v1/leads/ingest', (req, res) => {
    const body = req.body ?? {};
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const whatsappNumber = typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim() : '';

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (!whatsappNumber || whatsappNumber.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Valid WhatsApp number is required (at least 8 digits).' });
      return;
    }

    const targetCountry: TargetCountry = VALID_COUNTRIES.includes(body.targetCountry)
      ? body.targetCountry
      : 'UK';
    const degreeRaw = body.degreeLevel === "Bachelor's" ? 'Bachelors' : body.degreeLevel === "Master's" ? 'Masters' : body.degreeLevel;
    const degreeLevel: DegreeLevel = VALID_DEGREES.includes(degreeRaw)
      ? degreeRaw
      : 'Bachelors';
    const source: LeadSource = VALID_SOURCES.includes(body.source) ? body.source : 'Website Form';
    const annualBudgetUsd = Math.max(0, Number(body.annualBudgetUsd) || 0);
    const tenantId = typeof body.tenantId === 'string' ? body.tenantId : undefined;

    const result = store.ingestLead({
      tenantId,
      leadId: typeof body.leadId === 'string' ? body.leadId : undefined,
      fullName,
      whatsappNumber,
      email: typeof body.email === 'string' ? body.email.trim() : '',
      city: typeof body.city === 'string' ? body.city.trim() : 'Dhaka',
      targetCountry,
      degreeLevel,
      lastGpa: typeof body.lastGpa === 'string' && body.lastGpa.trim() ? body.lastGpa.trim() : 'GPA 4.0/5.0',
      englishTestStatus:
        typeof body.englishTestStatus === 'string' && body.englishTestStatus.trim()
          ? body.englishTestStatus.trim()
          : 'Planning IELTS',
      annualBudgetUsd,
      targetIntake:
        typeof body.targetIntake === 'string' && body.targetIntake.trim()
          ? body.targetIntake.trim()
          : 'Jan 2027',
      source,
      utmSource: typeof body.utmSource === 'string' ? body.utmSource : 'website_hero',
      utmCampaign: typeof body.utmCampaign === 'string' ? body.utmCampaign : 'eligibility_30s',
      notes: typeof body.notes === 'string' ? body.notes : '',
      initialMessage: typeof body.initialMessage === 'string' ? body.initialMessage : undefined,
    });

    const sec = (result.sheetSyncLatencyMs / 1000).toFixed(1);
    res.status(result.isNew ? 201 : 200).json({
      lead: result.lead,
      isNew: result.isNew,
      sheetSyncLatencyMs: result.sheetSyncLatencyMs,
      syncMessage: `Lead synced to CounselPilot Kanban & Google Sheets in ${sec}s.`,
    });
  });

  // 2. Public AI Admissions Assistant Chat Widget (real-time slot extraction + auto Kanban sync)
  app.post('/api/v1/chat/assistant', async (req, res) => {
    try {
      const body = req.body ?? {};
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (!message) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }
      const history = Array.isArray(body.history) ? body.history : [];
      const currentSlots: ExtractedChatSlots =
        body.currentSlots && typeof body.currentSlots === 'object' ? body.currentSlots : {};
      const existingLeadId = typeof body.leadId === 'string' ? body.leadId : undefined;

      const extraction = await extractChatSlotsAndReply({
        userMessage: message,
        history,
        currentSlots,
      });

      const slots = extraction.slots;
      const shouldCreateOrUpdateLead = Boolean(
        slots.targetCountry || slots.lastGpa || slots.annualBudgetUsd || slots.fullName || existingLeadId,
      );

      let syncedLead = null;
      let syncMessage = '';

      if (shouldCreateOrUpdateLead) {
        const displayName = slots.fullName || 'Prospective Student (Web Chat)';
        const displayPhone = slots.whatsappNumber || `+88017${String(Date.now()).slice(-8)}`;
        const chosenCountry: TargetCountry =
          slots.targetCountry === 'UK' && slots.secondaryCountry === 'Malaysia' && (slots.annualBudgetUsd ?? 0) < 12000
            ? 'Malaysia'
            : slots.targetCountry || slots.secondaryCountry || 'Malaysia';

        const tenantId = typeof body.tenantId === 'string' ? body.tenantId : undefined;
        const ingested = store.ingestLead({
          tenantId,
          leadId: existingLeadId,
          fullName: displayName,
          whatsappNumber: displayPhone,
          targetCountry: chosenCountry,
          degreeLevel: slots.degreeLevel || 'Bachelors',
          lastGpa: slots.lastGpa || 'HSC GPA Pending',
          englishTestStatus: slots.englishTestStatus || 'Planning IELTS',
          annualBudgetUsd: slots.annualBudgetUsd ?? 10000,
          targetIntake: slots.targetIntake || 'Jan 2027',
          source: 'AI Web Chat',
          utmSource: typeof body.utmSource === 'string' ? body.utmSource : 'ai_admissions_widget',
          utmCampaign: typeof body.utmCampaign === 'string' ? body.utmCampaign : 'floating_assistant',
          initialMessage: message,
          notes:
            slots.secondaryCountry && slots.secondaryCountry !== chosenCountry
              ? `Also considering ${slots.secondaryCountry}. Extracted via AI Admissions Assistant.`
              : 'Captured via AI Admissions Assistant live chat.',
        });
        syncedLead = ingested.lead;
        syncMessage = `Lead synced to CounselPilot Kanban & Google Sheets in ${(ingested.sheetSyncLatencyMs / 1000).toFixed(1)}s.`;
      }

      res.json({
        reply: extraction.reply,
        slots,
        mode: extraction.mode,
        lead: syncedLead,
        syncMessage,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Assistant processing failed.' });
    }
  });

  // 2b. Tenants directory
  app.get('/api/v1/tenants', (_req, res) => {
    res.json({ tenants: store.getTenants() });
  });

  // 3. Executive Dashboard Metrics
  app.get('/api/v1/dashboard', (req, res) => {
    const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;
    res.json({
      tenant: store.getTenant(tenantId),
      tenants: store.getTenants(),
      metrics: store.getDashboardMetrics(tenantId),
      syncLogs: store.getSheetSyncLogs(tenantId),
    });
  });

  // 4. Leads List & Counselors
  app.get('/api/v1/leads', (req, res) => {
    const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;
    res.json({
      tenant: store.getTenant(tenantId),
      tenants: store.getTenants(),
      leads: store.listLeads(tenantId),
      counselors: store.getCounselors(tenantId),
    });
  });

  // 5. Single Lead 360° Detail
  app.get('/api/v1/leads/:id', (req, res) => {
    const detail = store.getLeadDetail(req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Lead not found.' });
      return;
    }
    res.json(detail);
  });

  // 6. Update Lead (Kanban stage move, profile edit, counselor assignment, AI takeover)
  app.patch('/api/v1/leads/:id', (req, res) => {
    const body = req.body ?? {};
    if (body.stage && !LEAD_STAGES.includes(body.stage)) {
      res.status(400).json({ error: 'Invalid pipeline stage.' });
      return;
    }
    if (body.targetCountry && !VALID_COUNTRIES.includes(body.targetCountry)) {
      res.status(400).json({ error: 'Invalid target country.' });
      return;
    }
    if (body.degreeLevel && !VALID_DEGREES.includes(body.degreeLevel)) {
      res.status(400).json({ error: 'Invalid degree level.' });
      return;
    }

    const updated = store.updateLead(req.params.id, body);
    if (!updated) {
      res.status(404).json({ error: 'Lead not found.' });
      return;
    }
    res.json({ lead: updated, detail: store.getLeadDetail(updated.id) });
  });

  // 7. Regenerate AI Handoff Brief
  app.post('/api/v1/leads/:id/brief/regenerate', async (req, res) => {
    const detail = store.getLeadDetail(req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Lead not found.' });
      return;
    }
    const brief = await generateHandoffBrief(detail.lead);
    const updated = store.setLeadBrief(detail.lead.id, brief);
    res.json({ lead: updated, brief });
  });

  // 8. Omnichannel Chat Message & Live Simulator
  app.post('/api/v1/leads/:id/messages', async (req, res) => {
    const detail = store.getLeadDetail(req.params.id);
    if (!detail) {
      res.status(404).json({ error: 'Lead not found.' });
      return;
    }

    const body = req.body ?? {};
    const text = typeof body.body === 'string' ? body.body.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Message body is required.' });
      return;
    }

    const senderType =
      body.senderType === 'Student' || body.senderType === 'CounselPilot AI' || body.senderType === 'Counselor'
        ? body.senderType
        : 'Counselor';
    const senderName =
      senderType === 'Student'
        ? detail.lead.fullName
        : senderType === 'CounselPilot AI'
          ? 'CounselPilot AI'
          : detail.counselor?.fullName || 'Admissions Counselor';

    const msg = store.addMessage({
      leadId: detail.lead.id,
      senderType,
      senderName,
      channel: body.channel === 'Web Chat' || body.channel === 'Portal' ? body.channel : 'WhatsApp',
      body: text,
    });

    let aiReply = null;
    if (senderType === 'Student' && !detail.lead.aiTakeover) {
      const replyText = await generateCopilotReply(detail.lead, detail.messages, text);
      aiReply = store.addMessage({
        leadId: detail.lead.id,
        senderType: 'CounselPilot AI',
        senderName: 'CounselPilot AI',
        channel: 'WhatsApp',
        body: replyText,
      });
    }

    res.status(201).json({
      message: msg,
      aiReply,
      detail: store.getLeadDetail(detail.lead.id),
    });
  });

  // 9. Student Magic-Link Portal
  app.get('/api/v1/portal/:token', (req, res) => {
    const portal = store.getLeadByPortalToken(req.params.token);
    if (!portal) {
      res.status(404).json({ error: 'Invalid or expired magic upload link.' });
      return;
    }
    res.json(portal);
  });

  app.post('/api/v1/portal/:token/documents/:docId/upload', async (req, res) => {
    const portal = store.getLeadByPortalToken(req.params.token);
    if (!portal) {
      res.status(404).json({ error: 'Invalid or expired magic upload link.' });
      return;
    }
    const targetDoc = portal.documents.find((d) => d.id === req.params.docId);
    if (!targetDoc) {
      res.status(404).json({ error: 'Document item not found.' });
      return;
    }

    const body = req.body ?? {};
    const fileName =
      typeof body.fileName === 'string' && body.fileName.trim() ? body.fileName.trim() : 'document_scan.pdf';
    const fileMimeType = typeof body.fileMimeType === 'string' ? body.fileMimeType : 'application/pdf';
    const base64Data = typeof body.base64Data === 'string' ? body.base64Data : undefined;

    const verification = await verifyUploadedDocument({
      studentName: portal.lead.fullName,
      docCode: targetDoc.docCode,
      docTitle: targetDoc.docTitle,
      fileName,
      mimeType: fileMimeType,
      base64Data,
    });

    const updated = store.updateDocumentVerification({
      token: req.params.token,
      docId: req.params.docId,
      fileName,
      fileMimeType,
      status: verification.status,
      aiVerificationNotes: verification.notes,
    });

    res.json({
      document: updated?.document,
      lead: updated?.lead,
    });
  });

  // 9b. Counselor Manual Verify Document
  app.post('/api/v1/leads/:id/documents/:docId/verify', (req, res) => {
    const result = store.verifyDocumentByCounselor(req.params.id, req.params.docId);
    if (!result) {
      res.status(404).json({ error: 'Lead or document not found.' });
      return;
    }
    res.json({
      document: result.document,
      lead: result.lead,
      detail: store.getLeadDetail(result.lead.id),
    });
  });

  // 10. Settings & Two-Way Google Sheets Bridge
  app.get('/api/v1/settings', (req, res) => {
    const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;
    res.json({
      tenant: store.getTenant(tenantId),
      settings: store.getSettings(tenantId),
      syncLogs: store.getSheetSyncLogs(tenantId),
      sheetRows: store.getSheetRows(tenantId),
    });
  });

  app.patch('/api/v1/settings', (req, res) => {
    const tenantId = typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;
    const updated = store.updateSettings(req.body ?? {}, tenantId);
    res.json({
      tenant: store.getTenant(updated.tenantId),
      settings: updated,
    });
  });

  app.post('/api/v1/integrations/sheets/sync', (req, res) => {
    const tenantId =
      typeof req.query.tenantId === 'string'
        ? req.query.tenantId
        : typeof req.body?.tenantId === 'string'
          ? req.body.tenantId
          : undefined;
    const editedRows = Array.isArray(req.body?.editedRows) ? req.body.editedRows : undefined;
    const result = store.syncSheetsBidirectional(editedRows, tenantId);
    res.json({
      ...result,
      syncLogs: store.getSheetSyncLogs(tenantId),
    });
  });

  return app;
}
