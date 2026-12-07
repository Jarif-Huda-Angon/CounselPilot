import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useToast } from '../components/Toast.tsx';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { useTenant } from '../context/TenantContext.tsx';
import { fetchLeads, fetchPortal, uploadPortalDocument } from '../lib/api.ts';
import type { Lead, StudentDocument, TargetCountry, Tenant, User } from '../shared/types.ts';

const COUNTRY_FLAGS: Record<TargetCountry, string> = {
  UK: '🇬🇧',
  Malaysia: '🇲🇾',
  Australia: '🇦🇺',
  Canada: '🇨🇦',
  USA: '🇺🇸',
};

const DEGREE_DISPLAY: Record<string, string> = {
  Foundation: 'Foundation',
  Bachelors: "Bachelor's",
  Masters: "Master's",
  PhD: 'PhD',
};

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function PortalPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { activeTenantId, triggerWorkspaceRefresh } = useTenant();

  const [lead, setLead] = useState<Lead | null>(null);
  const [documents, setDocuments] = useState<StudentDocument[]>([]);
  const [counselor, setCounselor] = useState<User | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [tenantLeads, setTenantLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  useEffect(() => {
    fetchLeads(activeTenantId)
      .then((res) => setTenantLeads(res.leads))
      .catch(() => {
        // Non-blocking for demo switcher list
      });
  }, [activeTenantId]);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    fetchPortal(token)
      .then((res) => {
        setLead(res.lead);
        setDocuments(res.documents);
        setCounselor(res.counselor);
        setTenant(res.tenant);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load portal.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const submitDocument = async (
    docId: string,
    fileName: string,
    fileMimeType: string,
    base64Data?: string,
  ) => {
    if (!token) return;
    setUploadingId(docId);
    try {
      const res = await uploadPortalDocument(token, docId, {
        fileName,
        fileMimeType,
        base64Data,
      });
      setDocuments((prev) => prev.map((d) => (d.id === docId ? res.document : d)));
      setLead(res.lead);
      triggerWorkspaceRefresh();
      pushToast({
        title:
          res.document.status === 'AI Verified'
            ? `AI Vision Verified: ${res.document.docTitle}`
            : `${res.document.docTitle}: ${res.document.status}`,
        description:
          res.document.aiVerificationNotes ||
          `Counselor ${counselor?.fullName || 'Nusrat'}'s CRM Drawer updated in real time!`,
        variant: res.document.status === 'Rejected' ? 'error' : 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Error verifying document',
        variant: 'error',
      });
    } finally {
      setUploadingId(null);
    }
  };

  const handleFileInput = (docId: string, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : undefined;
      void submitDocument(docId, file.name, file.type || 'application/pdf', result);
    };
    reader.readAsDataURL(file);
  };

  const verifiedCount = documents.filter((d) => d.status === 'AI Verified').length;
  const totalCount = documents.length || 1;
  const progressPct = Math.round((verifiedCount / totalCount) * 100);

  return (
    <WorkspaceShell>
      <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-6 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Demo Switcher Banner */}
          <div className="p-3.5 rounded-2xl bg-indigo-950 text-white flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong>Magic-Link Preview Mode:</strong> Passwordless student view
                {tenant ? ` • ${tenant.brandDisplayName}` : ''}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {tenantLeads.length > 0 && (
                <select
                  aria-label="Switch Student Magic Portal"
                  value={lead?.magicPortalToken || token || ''}
                  onChange={(e) => navigate(`/portal/${e.target.value}`)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white max-w-[230px]"
                >
                  {lead &&
                    !tenantLeads.some((l) => l.magicPortalToken === lead.magicPortalToken) && (
                      <option value={lead.magicPortalToken}>
                        Portal for: {lead.fullName} ({lead.targetCountry})
                      </option>
                    )}
                  {tenantLeads.map((l) => (
                    <option key={l.id} value={l.magicPortalToken}>
                      Portal for: {l.fullName} ({l.targetCountry})
                    </option>
                  ))}
                </select>
              )}
              {lead && (
                <button
                  type="button"
                  onClick={() => navigate(`/leads/${lead.id}`)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 font-bold text-white transition-colors whitespace-nowrap"
                >
                  View in CRM Drawer
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="h-56 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ) : error || !lead ? (
            <div
              role="alert"
              className="rounded-3xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-8 text-center space-y-3"
            >
              <h1 className="text-lg font-extrabold text-rose-700 dark:text-rose-400">
                Portal Link Not Found
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
              <Link
                to="/"
                className="inline-block px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Return Home
              </Link>
            </div>
          ) : (
            <>
              {/* Mobile-First Student Welcome & Counselor Card */}
              <section className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      CounselPilot Secure Upload Portal
                    </span>
                    <h1 className="text-xl sm:text-2xl font-extrabold mt-1 text-slate-900 dark:text-white">
                      Welcome, {lead.fullName} 👋
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                      {COUNTRY_FLAGS[lead.targetCountry]} {lead.targetCountry} •{' '}
                      {DEGREE_DISPLAY[lead.degreeLevel] || lead.degreeLevel} • {lead.targetIntake} Intake
                    </p>
                  </div>

                  {counselor && (
                    <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700">
                      <div className="w-10 h-10 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {getInitials(counselor.fullName)}
                      </div>
                      <div className="text-xs">
                        <p className="text-slate-400">Your Dedicated Counselor</p>
                        <p className="font-bold text-slate-900 dark:text-white">{counselor.fullName}</p>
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
                    <span className="text-slate-700 dark:text-slate-300">Application File Readiness</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                      {verifiedCount} of {documents.length} Verified ({progressPct}%)
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </section>

              {/* Interactive Upload Dropzones */}
              <section aria-label="Required Visa Documents" className="space-y-3">
                {documents.map((doc) => {
                  const isVerifying = uploadingId === doc.id;
                  const isVerified = doc.status === 'AI Verified';
                  const isRejected = doc.status === 'Rejected';

                  return (
                    <article
                      key={doc.id}
                      data-testid={`portal-doc-${doc.docCode}`}
                      className={`p-5 rounded-2xl border transition-all ${
                        isVerified
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/70'
                          : isRejected
                            ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/70'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1 max-w-lg">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                              {doc.docTitle}
                            </h2>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                              Required
                            </span>
                          </div>
                          {doc.aiVerificationNotes ? (
                            <p
                              className={`text-xs font-medium flex items-start gap-1.5 ${
                                isRejected
                                  ? 'text-rose-700 dark:text-rose-300'
                                  : 'text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {isRejected ? (
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                              )}
                              <span>
                                {doc.aiVerificationNotes}
                                {doc.fileName ? ` (${doc.fileName})` : ''}
                              </span>
                            </p>
                          ) : (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {doc.description || 'PDF, JPG, or PNG (Max 15MB) • Instant AI Vision check'}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isVerifying ? (
                            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold">
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              <span>AI Vision Scanning...</span>
                            </div>
                          ) : isVerified ? (
                            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                              <ShieldCheck className="w-4 h-4" />
                              <span>AI Verified</span>
                            </span>
                          ) : (
                            <>
                              <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-all">
                                <Upload className="w-4 h-4" />
                                <span>{isRejected ? 'Re-Upload & AI Verify' : 'Upload & AI Verify'}</span>
                                <input
                                  type="file"
                                  accept=".pdf,image/*"
                                  disabled={isVerifying}
                                  className="sr-only"
                                  onChange={(e) => handleFileInput(doc.id, e.target.files?.[0])}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  void submitDocument(
                                    doc.id,
                                    `${lead.fullName.split(' ')[0].toLowerCase()}_${doc.docCode.toLowerCase()}_verified.pdf`,
                                    'application/pdf',
                                  )
                                }
                                className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                              >
                                Simulate Clear Scan
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </section>
            </>
          )}
        </div>
      </div>
    </WorkspaceShell>
  );
}
