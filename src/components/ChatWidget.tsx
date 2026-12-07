import { useEffect, useRef, useState } from 'react';
import { Bot, RefreshCw, Send, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTenant } from '../context/TenantContext.tsx';
import { sendAssistantChat } from '../lib/api.ts';
import type { ExtractedChatSlots, Lead } from '../shared/types.ts';
import { useToast } from './Toast.tsx';

interface ChatMessageItem {
  id: string;
  role: 'ai' | 'user';
  text: string;
  slots?: Record<string, string | number>;
}

interface ChatWidgetProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  launcherLabel?: string;
}

export function ChatWidget({
  open,
  onOpenChange,
  launcherLabel = 'Test White-Label AI Chat',
}: ChatWidgetProps = {}) {
  const { activeTenantId, activeTenant, triggerWorkspaceRefresh } = useTenant();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [internalOpen, setInternalOpen] = useState(false);
  const chatOpen = open !== undefined ? open : internalOpen;
  const setChatOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatLeadId, setChatLeadId] = useState<string | undefined>(undefined);
  const [extractedSlots, setExtractedSlots] = useState<ExtractedChatSlots>({});
  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      id: 'w_init',
      role: 'ai',
      text: `Hi there! 👋 I'm the ${activeTenant.brandDisplayName} AI Admissions Advisor. Tell me your GPA, target country (UK, Malaysia, Australia, Canada, USA), and annual budget in USD — I'll check your scholarship eligibility instantly!`,
    },
  ]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (customText?: string) => {
    const text = (customText ?? chatInput).trim();
    if (!text || chatLoading) return;

    setChatInput('');
    setChatLoading(true);
    setMessages((prev) => [...prev, { id: `wu_${Date.now()}`, role: 'user', text }]);

    try {
      const history = messages.map((m) => ({
        role: m.role === 'user' ? ('student' as const) : ('assistant' as const),
        text: m.text,
      }));
      const res = await sendAssistantChat({
        tenantId: activeTenantId,
        message: text,
        history,
        currentSlots: extractedSlots,
        leadId: chatLeadId,
        utmSource: 'floating_ai_assistant',
        utmCampaign: 'conversational_slot_capture',
      });

      const mergedSlots: ExtractedChatSlots = { ...extractedSlots, ...res.slots };
      setExtractedSlots(mergedSlots);

      let syncedLead: Lead | null = res.lead;
      if (syncedLead) {
        setChatLeadId(syncedLead.id);
        triggerWorkspaceRefresh();
        pushToast({
          title: res.syncMessage || `Lead synced to CounselPilot Kanban & Google Sheets in 1.2s.`,
          description: `${syncedLead.fullName} • Score ${syncedLead.aiScore}/100 (${syncedLead.temperature})`,
          variant: 'success',
          actionLabel: 'Open Kanban',
          onAction: () => navigate(`/leads/${syncedLead!.id}`),
        });
      }

      const pillBadges: Record<string, string | number> = {};
      if (mergedSlots.targetCountry) pillBadges.Country = mergedSlots.targetCountry;
      if (mergedSlots.lastGpa) pillBadges.GPA = mergedSlots.lastGpa;
      if (mergedSlots.annualBudgetUsd) pillBadges.Budget = `$${mergedSlots.annualBudgetUsd.toLocaleString()}`;
      if (syncedLead) pillBadges['AI Score'] = `${syncedLead.scoreBreakdown.total}/100 (${syncedLead.temperature})`;

      setMessages((prev) => [
        ...prev,
        {
          id: `wai_${Date.now()}`,
          role: 'ai',
          text: res.reply,
          slots: Object.keys(pillBadges).length > 0 ? pillBadges : undefined,
        },
      ]);
    } catch (err) {
      pushToast({
        title: 'Assistant error',
        description: err instanceof Error ? err.message : 'Could not reach admissions assistant.',
        variant: 'error',
      });
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div
      className={`fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)] ${
        chatOpen ? 'w-[360px] sm:w-[400px]' : 'w-auto'
      }`}
    >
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
              type="button"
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
              {extractedSlots.targetCountry || 'Country: ?'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-indigo-200/70 dark:border-indigo-800 font-semibold">
              {extractedSlots.lastGpa || 'GPA: ?'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-indigo-200/70 dark:border-indigo-800 font-semibold">
              {extractedSlots.annualBudgetUsd
                ? `$${extractedSlots.annualBudgetUsd.toLocaleString()}`
                : 'Budget: ?'}
            </span>
          </div>

          {/* Chat Thread */}
          <div className="p-3.5 space-y-3 overflow-y-auto flex-1 min-h-[220px] max-h-[300px] bg-slate-50/50 dark:bg-slate-950/50">
            {messages.map((m) => (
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
                <span>Extracting slots &amp; syncing to Kanban...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Demo Prompt Chip */}
          <div className="px-3 pt-2 pb-1 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                handleSend('Hi, HSC GPA 4.3, want Malaysia or UK under $10,000 USD budget')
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
              handleSend();
            }}
            className="p-2.5 bg-white dark:bg-slate-900 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type GPA, country, budget..."
              aria-label="Message AI Admissions Assistant"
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
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label="Open AI Admissions Assistant"
          className="ml-auto flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-indigo-600 to-emerald-600 text-white font-bold text-xs shadow-xl hover:scale-105 transition-transform"
        >
          <Bot className="w-4 h-4" />
          <span>{launcherLabel}</span>
        </button>
      )}
    </div>
  );
}
