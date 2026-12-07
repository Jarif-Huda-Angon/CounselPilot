import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Upload,
  FileCheck2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';
import { useToast } from '../components/Toast.tsx';
import { fetchPortal, uploadPortalDocument } from '../lib/api.ts';
import type { Lead, StudentDocument, Tenant, User } from '../shared/types.ts';

export function PortalPage() {
  const { token } = useParams<{ token: string }>();
  const { pushToast } = useToast();

  const [lead, setLead] = useState<Lead | null>(null);
  const [documents, setDocuments] = useState<StudentDocument[]>([]);
  const [counselor, setCounselor] = useState<User | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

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
      pushToast({
        title: `${res.document.docTitle}: ${res.document.status}`,
        description: res.document.aiVerificationNotes || undefined,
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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <div>
            <div className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {tenant?.brandDisplayName || 'Apex Global Education'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Student Magic-Link Document Portal
            </div>
          </div>
          {lead && (
            <Link
              to={`/leads/${lead.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-900 dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Counselor View</span>
            </Link>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {loading ? (
          <div className="h-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        ) : error || !lead ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-6 text-center space-y-3"
          >
            <h1 className="font-display text-lg font-bold text-red-700 dark:text-red-400">
              Portal Link Not Found
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
            <Link
              to="/"
              className="inline-block px-4 py-2 text-xs font-semibold rounded-lg bg-sky-900 text-white"
            >
              Return Home
            </Link>
          </div>
        ) : (
          <>
            {/* Student & Counselor Summary Card */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                    Welcome, {lead.fullName}
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {lead.targetCountry} · {lead.degreeLevel} · Intake {lead.targetIntake} · Budget $
                    {lead.annualBudgetUsd.toLocaleString()} USD
                  </p>
                </div>

                {counselor && (
                  <div className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 shrink-0">
                    <img
                      src={counselor.avatarUrl}
                      alt={counselor.fullName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {counselor.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Assigned Counselor
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    AI Document Verification Progress
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {verifiedCount} of {documents.length} Verified ({progressPct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </section>

            {/* Document Checklist Dropzones */}
            <section aria-label="Required Visa Documents" className="space-y-3">
              {documents.map((doc) => {
                const isUploading = uploadingId === doc.id;
                return (
                  <article
                    key={doc.id}
                    data-testid={`portal-doc-${doc.docCode}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                          {doc.docTitle}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{doc.description}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap shrink-0 self-start ${
                          doc.status === 'AI Verified'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : doc.status === 'Rejected'
                              ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                              : doc.status === 'Uploaded'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {doc.status === 'AI Verified' ? (
                          <FileCheck2 className="w-3.5 h-3.5" />
                        ) : doc.status === 'Rejected' ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>{doc.status}</span>
                      </span>
                    </div>

                    {doc.aiVerificationNotes && (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-slate-100">AI Verification Note:</strong>{' '}
                        {doc.aiVerificationNotes}
                        {doc.fileName && (
                          <span className="block font-mono text-[11px] text-slate-500 mt-1">
                            Uploaded file: {doc.fileName}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="pt-1 flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploading ? 'Verifying with AI...' : 'Choose PDF / Image File'}</span>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          disabled={isUploading}
                          onChange={(e) => handleFileInput(doc.id, e.target.files?.[0])}
                          className="sr-only"
                        />
                      </label>

                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() =>
                          void submitDocument(
                            doc.id,
                            `${lead.fullName.split(' ')[0].toLowerCase()}_${doc.docCode.toLowerCase()}_verified.pdf`,
                            'application/pdf',
                          )
                        }
                        className="px-3 py-2 rounded-lg bg-sky-900 hover:bg-sky-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                      >
                        Simulate Clear Scan Upload
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
