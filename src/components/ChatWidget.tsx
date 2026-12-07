import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, X, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { sendAssistantChat } from '../lib/api.ts';
import { useToast } from './Toast.tsx';
import type { ExtractedChatSlots, Lead } from '../shared/types.ts';

interface ChatTurn {
  id: string;
  role: 'student' | 'assistant';
  text: string;
}

export function ChatWidget() {
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [slots, setSlots] = useState<ExtractedChatSlots>({});
  const [syncedLead, setSyncedLead] = useState<Lead | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! Share your GPA, target countries, and annual budget in USD. I will extract your profile and match universities in seconds.',
    },
  ]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const studentTurn: ChatTurn = {
      id: `s_${Date.now()}`,
      role: 'student',
      text: trimmed,
    };
    const nextHistory = [...turns, studentTurn];
    setTurns(nextHistory);
    setInput('');
    setSending(true);

    try {
      const params = new URLSearchParams(window.location.search);
      const res = await sendAssistantChat({
        message: trimmed,
        history: nextHistory.map((t) => ({ role: t.role, text: t.text })),
        currentSlots: slots,
        leadId: syncedLead?.id,
        utmSource: params.get('utm_source') || 'website_chat',
        utmCampaign: params.get('utm_campaign') || 'ai_admissions_assistant',
      });

      setSlots(res.slots);
      setTurns((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
        },
      ]);

      if (res.lead) {
        setSyncedLead(res.lead);
        pushToast({
          title: res.syncMessage || 'Lead synced to CounselPilot Kanban & Google Sheets in 1.2s.',
          description: `${res.lead.fullName} · ${res.lead.targetCountry} · Score ${res.lead.aiScore}/100 (${res.lead.temperature})`,
        });
      }
    } catch (err) {
      setTurns((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to process message right now. Please try again.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const slotItems: Array<{ label: string; value: string }> = [
    ...(slots.targetCountry
      ? [
          {
            label: 'Country',
            value: slots.secondaryCountry ? `${slots.targetCountry} / ${slots.secondaryCountry}` : slots.targetCountry,
          },
        ]
      : []),
    ...(slots.lastGpa ? [{ label: 'Academics', value: slots.lastGpa }] : []),
    ...(slots.annualBudgetUsd ? [{ label: 'Budget', value: `$${slots.annualBudgetUsd.toLocaleString()} USD` }] : []),
    ...(slots.degreeLevel ? [{ label: 'Degree', value: slots.degreeLevel }] : []),
    ...(slots.englishTestStatus ? [{ label: 'English', value: slots.englishTestStatus }] : []),
    ...(slots.fullName ? [{ label: 'Name', value: slots.fullName }] : []),
  ];

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Admissions Assistant"
          className="inline-flex items-center gap-2.5 rounded-full bg-slate-900 dark:bg-sky-700 text-white px-5 py-3 text-sm font-semibold shadow-lg hover:bg-slate-800 dark:hover:bg-sky-600 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap"
        >
          <MessageSquare className="w-4 h-4 shrink-0" />
          <span>AI Admissions Assistant</span>
        </button>
      ) : (
        <section
          aria-label="AI Admissions Assistant"
          className="w-[calc(100vw-2rem)] sm:w-[390px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-slate-900 text-white">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold truncate">AI Admissions Assistant</h2>
              <p className="text-xs text-slate-300 truncate">Apex Global Education · Instant Evaluation</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI Admissions Assistant"
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {slotItems.length > 0 && (
            <div
              data-testid="extracted-slots"
              className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Extracted Profile Slots
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
                {slotItems.map((item) => (
                  <span key={item.label} className="tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">{item.label}:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{item.value}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1 max-h-72 min-h-[220px] overflow-y-auto p-4 space-y-3 bg-white dark:bg-slate-900">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${turn.role === 'student' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                    turn.role === 'student'
                      ? 'bg-sky-900 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {turn.text}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-lg px-3.5 py-2 text-xs text-slate-500 bg-slate-100 dark:bg-slate-800">
                  Qualifying profile and checking partner floors...
                </div>
              </div>
            )}
          </div>

          {syncedLead && (
            <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/50 border-t border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-medium truncate">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                Kanban Score: <strong className="tabular-nums">{syncedLead.aiScore}/100</strong> ({syncedLead.temperature})
              </span>
              <Link
                to={`/leads/${syncedLead.id}`}
                className="inline-flex items-center gap-1 font-semibold text-sky-900 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
              >
                Open Card <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {turns.length === 1 && (
            <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <button
                type="button"
                onClick={() =>
                  void sendMessage('Hi, HSC GPA 4.3, want Malaysia or UK under $10,000 USD budget')
                }
                className="text-left text-xs text-sky-900 dark:text-sky-400 hover:underline font-medium"
              >
                Try sample: &ldquo;Hi, HSC GPA 4.3, want Malaysia or UK under $10,000 USD budget&rdquo;
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <label htmlFor="ai-assistant-input" className="sr-only">
              Type your study abroad question
            </label>
            <input
              id="ai-assistant-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g. HSC GPA 4.3, Malaysia under $10k..."
              className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-700"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message to AI Admissions Assistant"
              className="inline-flex items-center justify-center rounded-lg bg-sky-900 hover:bg-sky-800 disabled:opacity-50 text-white p-2.5 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
