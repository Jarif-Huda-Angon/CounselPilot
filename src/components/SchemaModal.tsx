import { useState } from 'react';
import { Check, Copy, Database, X } from 'lucide-react';

const POSTGRES_SCHEMA_SQL = `-- CounselPilot Multi-Tenant PostgreSQL / Supabase Schema
-- Enforces strict tenant_id isolation via Row-Level Security (RLS)

CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand_display_name TEXT NOT NULL,
  sla_minutes INT NOT NULL DEFAULT 15,
  google_sheet_id TEXT,
  live_sheet_sync BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT CHECK (role IN ('admin', 'senior_counselor', 'counselor', 'visa_specialist')) DEFAULT 'counselor',
  specialty_countries TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE leads (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  magic_portal_token TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  city TEXT,
  target_country TEXT NOT NULL,
  degree_level TEXT NOT NULL,
  last_gpa TEXT,
  english_test_status TEXT,
  annual_budget_usd INTEGER DEFAULT 0,
  target_intake TEXT,
  source TEXT NOT NULL,
  utm_source TEXT,
  utm_campaign TEXT,
  stage TEXT NOT NULL DEFAULT 'New Inquiry',
  assigned_counselor_id TEXT REFERENCES users(id),
  ai_score INT CHECK (ai_score BETWEEN 0 AND 100),
  temperature TEXT CHECK (temperature IN ('Hot', 'Warm', 'Cold')),
  ai_handoff_brief JSONB,
  sla_deadline_at TIMESTAMPTZ NOT NULL,
  first_contacted_at TIMESTAMPTZ,
  ai_takeover BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  sender_type TEXT CHECK (sender_type IN ('Student', 'CounselPilot AI', 'Counselor')),
  channel TEXT CHECK (channel IN ('WhatsApp', 'Web Chat', 'Portal')),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE student_documents (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  doc_code TEXT NOT NULL,
  doc_title TEXT NOT NULL,
  status TEXT CHECK (status IN ('Missing', 'Uploaded', 'AI Verified', 'Rejected')) DEFAULT 'Missing',
  file_name TEXT,
  ai_verification_notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row-Level Security
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_leads ON leads
  USING (tenant_id = current_setting('app.current_tenant_id', true));`;

export function SchemaModal({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  const handleCopySql = () => {
    navigator.clipboard?.writeText(POSTGRES_SCHEMA_SQL).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="PostgreSQL Multi-Tenant Schema"
    >
      <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              PostgreSQL / Supabase Multi-Tenant Schema &amp; RLS
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied SQL' : 'Copy SQL'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Schema Modal"
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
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
