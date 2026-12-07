-- CounselPilot Multi-Tenant PostgreSQL / Supabase Migration
-- Enforces strict tenant_id isolation across all consultancy tables.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand_display_name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT 'Counsel your students. We handle the rest.',
  primary_country TEXT NOT NULL DEFAULT 'Bangladesh',
  sla_minutes INTEGER NOT NULL DEFAULT 15,
  google_sheet_id TEXT,
  live_sheet_sync BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'senior_counselor', 'counselor', 'visa_specialist')),
  avatar_url TEXT,
  specialty_countries TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, email)
);

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  email TEXT,
  city TEXT DEFAULT 'Dhaka',
  target_country TEXT NOT NULL CHECK (target_country IN ('UK', 'Malaysia', 'Australia', 'Canada', 'USA')),
  degree_level TEXT NOT NULL CHECK (degree_level IN ('Foundation', 'Bachelors', 'Masters', 'PhD')),
  last_gpa TEXT NOT NULL,
  english_test_status TEXT NOT NULL,
  annual_budget_usd INTEGER NOT NULL DEFAULT 0,
  target_intake TEXT NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN (
    'New Inquiry',
    'AI Qualifying',
    'Counselor Assigned',
    'Docs Pending',
    'Offer Applied',
    'Visa Filed',
    'Enrolled'
  )),
  ai_score INTEGER NOT NULL DEFAULT 0 CHECK (ai_score >= 0 AND ai_score <= 100),
  score_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  temperature TEXT NOT NULL CHECK (temperature IN ('Hot', 'Warm', 'Cold')),
  source TEXT NOT NULL CHECK (source IN ('Website Form', 'AI Web Chat', 'WhatsApp', 'Meta Ad')),
  utm_source TEXT,
  utm_campaign TEXT,
  assigned_counselor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  ai_takeover BOOLEAN NOT NULL DEFAULT FALSE,
  ai_handoff_brief JSONB,
  magic_portal_token TEXT NOT NULL UNIQUE,
  sla_deadline_at TIMESTAMPTZ NOT NULL,
  first_contacted_at TIMESTAMPTZ,
  estimated_commission_usd INTEGER NOT NULL DEFAULT 0,
  sheet_row_number INTEGER,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('Student', 'CounselPilot AI', 'Counselor')),
  sender_name TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('WhatsApp', 'Web Chat', 'Portal')),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS country_doc_templates (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  target_country TEXT NOT NULL CHECK (target_country IN ('UK', 'Malaysia', 'Australia', 'Canada', 'USA')),
  degree_level TEXT NOT NULL CHECK (degree_level IN ('Foundation', 'Bachelors', 'Masters', 'PhD')),
  doc_code TEXT NOT NULL,
  doc_title TEXT NOT NULL,
  description TEXT NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS student_documents (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  doc_code TEXT NOT NULL,
  doc_title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Missing', 'Uploaded', 'AI Verified', 'Rejected')),
  file_name TEXT,
  file_mime_type TEXT,
  ai_verification_notes TEXT,
  verified_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sheet_sync_logs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('push', 'pull', 'bidirectional')),
  rows_pushed INTEGER NOT NULL DEFAULT 0,
  rows_pulled INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('success', 'warning', 'error')),
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS integration_settings (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  whatsapp_phone_number_id TEXT NOT NULL DEFAULT '',
  whatsapp_business_account_id TEXT NOT NULL DEFAULT '',
  whatsapp_access_token_encrypted TEXT NOT NULL DEFAULT '',
  whatsapp_verify_token TEXT NOT NULL DEFAULT '',
  google_sheet_id TEXT NOT NULL DEFAULT '',
  google_sheet_tab_name TEXT NOT NULL DEFAULT 'CounselPilot_Leads',
  live_sheet_sync BOOLEAN NOT NULL DEFAULT TRUE,
  sla_response_minutes INTEGER NOT NULL DEFAULT 15,
  sla_auto_escalate BOOLEAN NOT NULL DEFAULT TRUE,
  auto_assign_round_robin BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_tenant_stage ON leads(tenant_id, stage);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_score ON leads(tenant_id, ai_score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_portal_token ON leads(magic_portal_token);
CREATE INDEX IF NOT EXISTS idx_messages_lead ON messages(tenant_id, lead_id, created_at);
CREATE INDEX IF NOT EXISTS idx_docs_lead ON student_documents(tenant_id, lead_id);

-- Row Level Security (Supabase multi-tenant isolation)
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE country_doc_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE sheet_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_users ON users
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_leads ON leads
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_messages ON messages
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_templates ON country_doc_templates
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_docs ON student_documents
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_logs ON sheet_sync_logs
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_settings ON integration_settings
  USING (tenant_id = current_setting('app.current_tenant_id', true));
