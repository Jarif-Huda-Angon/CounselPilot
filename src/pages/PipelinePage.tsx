import { useCallback, useEffect, useMemo, useState } from 'react';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, GripVertical, Plus, Search } from 'lucide-react';
import { StudentDrawer } from '../components/StudentDrawer.tsx';
import { useToast } from '../components/Toast.tsx';
import { WorkspaceShell } from '../components/WorkspaceShell.tsx';
import { useTenant } from '../context/TenantContext.tsx';
import { fetchLeads, updateLead } from '../lib/api.ts';
import { LEAD_STAGES, type Lead, type LeadStage, type TargetCountry, type User } from '../shared/types.ts';

const COUNTRY_FLAGS: Record<TargetCountry, string> = {
  UK: '🇬🇧',
  Malaysia: '🇲🇾',
  Australia: '🇦🇺',
  Canada: '🇨🇦',
  USA: '🇺🇸',
};

function formatSlaBadge(lead: Lead, nowTick: number): { label: string; style: string } {
  if (
    lead.firstContactedAt ||
    ['Docs Pending', 'Offer Applied', 'Visa Filed', 'Enrolled'].includes(lead.stage)
  ) {
    return {
      label: 'SLA Met • Contacted',
      style: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    };
  }
  const diffMs = new Date(lead.slaDeadlineAt).getTime() - nowTick;
  if (diffMs <= 0) {
    const overdueMins = Math.max(1, Math.floor(Math.abs(diffMs) / 60000));
    return {
      label: `SLA Breached (${overdueMins}m)`,
      style: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40 animate-pulse',
    };
  }
  const mins = Math.floor(diffMs / 60000);
  const secs = Math.floor((diffMs % 60000) / 1000);
  return {
    label: `${mins}m ${secs.toString().padStart(2, '0')}s left to contact`,
    style:
      mins < 5
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
        : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20',
  };
}

export function PipelinePage() {
  const { id: routeLeadId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { activeTenantId, lastRefreshKey, simulateWebhookIngest, triggerWorkspaceRefresh } = useTenant();
  const { pushToast } = useToast();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [counselors, setCounselors] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [tempFilter, setTempFilter] = useState('ALL');
  const [counselorFilter, setCounselorFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [activeLeadId, setActiveLeadId] = useState<string | null>(routeLeadId || null);

  useEffect(() => {
    setActiveLeadId(routeLeadId || null);
  }, [routeLeadId]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadPipeline = useCallback(async () => {
    try {
      const res = await fetchLeads(activeTenantId);
      setLeads(res.leads);
      setCounselors(res.counselors);
    } catch (err) {
      pushToast({
        title: 'Failed to load pipeline',
        description: err instanceof Error ? err.message : 'Unable to fetch leads.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, pushToast]);

  useEffect(() => {
    loadPipeline();
  }, [loadPipeline, lastRefreshKey]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((l) => {
      if (
        q &&
        !l.fullName.toLowerCase().includes(q) &&
        !l.whatsappNumber.toLowerCase().includes(q) &&
        !l.city.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (countryFilter !== 'ALL' && l.targetCountry !== countryFilter) return false;
      if (tempFilter !== 'ALL' && l.temperature !== tempFilter) return false;
      if (counselorFilter !== 'ALL' && l.assignedCounselorId !== counselorFilter) return false;
      if (sourceFilter !== 'ALL' && l.source !== sourceFilter) return false;
      return true;
    });
  }, [leads, searchQuery, countryFilter, tempFilter, counselorFilter, sourceFilter]);

  const handleMoveStage = async (leadId: string, destinationStage: LeadStage) => {
    const target = leads.find((l) => l.id === leadId);
    if (!target || target.stage === destinationStage) return;

    const prevStage = target.stage;
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, stage: destinationStage } : l)));

    try {
      const res = await updateLead(leadId, { stage: destinationStage });
      setLeads((prev) => prev.map((l) => (l.id === leadId ? res.lead : l)));
      triggerWorkspaceRefresh();
      pushToast({
        title: `Moved ${target.fullName} to "${destinationStage}"`,
        description: 'Two-way Google Sheets row & SLA status updated.',
        variant: 'info',
      });
    } catch (err) {
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, stage: prevStage } : l)));
      pushToast({
        title: 'Stage move failed',
        description: err instanceof Error ? err.message : 'Could not update stage.',
        variant: 'error',
      });
    }
  };

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const destStage = result.destination.droppableId as LeadStage;
    if (!LEAD_STAGES.includes(destStage)) return;
    handleMoveStage(result.draggableId, destStage);
  };

  const handleIngestTestLead = async () => {
    try {
      const res = await simulateWebhookIngest();
      pushToast({
        title: `${res.lead.fullName} added to Kanban!`,
        description: `${res.syncMessage} AI Score: ${res.lead.aiScore}/100`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Failed to ingest test lead',
        description: err instanceof Error ? err.message : 'Error ingesting lead.',
        variant: 'error',
      });
    }
  };

  const openDrawer = (leadId: string) => {
    setActiveLeadId(leadId);
    navigate(`/leads/${leadId}`);
  };

  const closeDrawer = () => {
    setActiveLeadId(null);
    navigate('/pipeline');
  };

  return (
    <WorkspaceShell>
      <div className="flex-1 flex flex-col max-w-full">
        {/* Kanban Header & Filter Toolbar */}
        <div className="px-4 sm:px-6 py-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight flex items-center gap-2">
                <span>Counselor Admissions Kanban</span>
                <span className="px-2 py-0.5 rounded-full text-xs bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-bold">
                  {filteredLeads.length} Students
                </span>
              </h1>
              <p className="text-xs text-slate-500">
                Drag &amp; drop cards across stages (auto-syncs to Google Sheets) or click any card for 360° AI Handoff Brief
              </p>
            </div>

            <button
              type="button"
              onClick={handleIngestTestLead}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Ingest Test Lead</span>
            </button>
          </div>

          {/* Multi-Facet Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student name or phone..."
                aria-label="Search student name or phone"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              aria-label="Filter by Target Country"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
            >
              <option value="ALL">All Target Countries</option>
              <option value="UK">🇬🇧 United Kingdom</option>
              <option value="Malaysia">🇲🇾 Malaysia</option>
              <option value="Australia">🇦🇺 Australia</option>
              <option value="Canada">🇨🇦 Canada</option>
              <option value="USA">🇺🇸 USA</option>
            </select>

            <select
              value={tempFilter}
              onChange={(e) => setTempFilter(e.target.value)}
              aria-label="Filter by AI Temperature"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
            >
              <option value="ALL">All AI Temperatures</option>
              <option value="Hot">🔥 Hot (Score 75+)</option>
              <option value="Warm">⚡ Warm (Score 45–74)</option>
              <option value="Cold">❄️ Cold (Score &lt;45)</option>
            </select>

            <select
              value={counselorFilter}
              onChange={(e) => setCounselorFilter(e.target.value)}
              aria-label="Filter by Assigned Counselor"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
            >
              <option value="ALL">All Assigned Counselors</option>
              {counselors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter by Lead Source"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
            >
              <option value="ALL">All Lead Sources</option>
              <option value="Website Form">Website Form</option>
              <option value="AI Web Chat">AI Web Chat</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Meta Ad">Meta Ad</option>
            </select>
          </div>
        </div>

        {/* 7-COLUMN HORIZONTAL SCROLL KANBAN BOARD */}
        <div className="flex-1 overflow-x-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex gap-4">
              {LEAD_STAGES.map((st) => (
                <div
                  key={st}
                  className="w-[300px] shrink-0 h-[480px] rounded-2xl bg-slate-200/60 dark:bg-slate-900/60 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <DragDropContext onDragEnd={handleDragEnd}>
              <div className="inline-flex gap-4 min-h-[calc(100vh-250px)] items-start">
                {LEAD_STAGES.map((stage) => {
                  const columnLeads = filteredLeads.filter((l) => l.stage === stage);

                  return (
                    <Droppable key={stage} droppableId={stage}>
                      {(dropProvided, dropSnapshot) => (
                        <div
                          ref={dropProvided.innerRef}
                          {...dropProvided.droppableProps}
                          className={`w-[300px] sm:w-[320px] shrink-0 rounded-2xl border transition-all flex flex-col max-h-[calc(100vh-235px)] ${
                            dropSnapshot.isDraggingOver
                              ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/30'
                              : 'border-slate-200/90 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60'
                          }`}
                        >
                          {/* Column Header */}
                          <div className="p-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                              {stage}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 tabular-nums">
                              {columnLeads.length}
                            </span>
                          </div>

                          {/* Cards Stack */}
                          <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                            {columnLeads.length === 0 && (
                              <div className="py-10 text-center text-xs text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                                Drop student card here
                              </div>
                            )}

                            {columnLeads.map((lead, idx) => {
                              const counselor = counselors.find(
                                (c) => c.id === lead.assignedCounselorId,
                              );
                              const sla = formatSlaBadge(lead, nowTick);
                              const initials = counselor
                                ? counselor.fullName
                                    .split(' ')
                                    .map((p) => p[0])
                                    .join('')
                                    .slice(0, 2)
                                : '';

                              const scorePillStyle =
                                lead.aiScore >= 75
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                  : lead.aiScore >= 45
                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                    : 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';

                              return (
                                <Draggable key={lead.id} draggableId={lead.id} index={idx}>
                                  {(dragProvided, dragSnapshot) => (
                                    <article
                                      ref={dragProvided.innerRef}
                                      {...dragProvided.draggableProps}
                                      className={`group p-3.5 rounded-xl bg-white dark:bg-slate-900 border shadow-sm hover:shadow-md transition-all space-y-2.5 ${
                                        dragSnapshot.isDragging
                                          ? 'border-indigo-500 shadow-xl rotate-1'
                                          : activeLeadId === lead.id
                                            ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                                            : 'border-slate-200/90 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500'
                                      }`}
                                    >
                                      {/* Top Row: Drag Handle + Student Name + AI Score Pill */}
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-1.5 min-w-0">
                                          <span
                                            {...dragProvided.dragHandleProps}
                                            aria-label={`Drag ${lead.fullName}`}
                                            className="mt-0.5 text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400 cursor-grab active:cursor-grabbing shrink-0"
                                          >
                                            <GripVertical className="w-4 h-4" />
                                          </span>
                                          <div className="min-w-0">
                                            <button
                                              type="button"
                                              onClick={() => openDrawer(lead.id)}
                                              className="text-left text-sm font-bold text-slate-900 dark:text-white truncate block w-full group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
                                            >
                                              {lead.fullName}
                                            </button>
                                            <p className="text-[11px] text-slate-500 truncate">
                                              {lead.city} • {lead.source}
                                            </p>
                                          </div>
                                        </div>

                                        <span
                                          className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-extrabold border tabular-nums ${scorePillStyle}`}
                                        >
                                          {lead.aiScore} • {lead.temperature}
                                        </span>
                                      </div>

                                      {/* Clickable Body Area for Drawer */}
                                      <div
                                        onClick={() => openDrawer(lead.id)}
                                        className="cursor-pointer space-y-2"
                                      >
                                        {/* Country, Degree & Intake */}
                                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                          <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 font-semibold">
                                            {COUNTRY_FLAGS[lead.targetCountry]} {lead.targetCountry}
                                          </span>
                                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-medium">
                                            {lead.degreeLevel === 'Bachelors'
                                              ? "Bachelor's"
                                              : lead.degreeLevel === 'Masters'
                                                ? "Master's"
                                                : lead.degreeLevel}
                                          </span>
                                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-medium">
                                            {lead.targetIntake}
                                          </span>
                                        </div>

                                        {/* Budget & GPA Row */}
                                        <div className="flex items-center justify-between text-xs pt-0.5">
                                          <span className="text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                                            {lead.lastGpa}
                                          </span>
                                          <span className="font-extrabold text-slate-800 dark:text-slate-200 tabular-nums">
                                            ${lead.annualBudgetUsd.toLocaleString()} USD
                                          </span>
                                        </div>
                                      </div>

                                      {/* Footer: Live SLA Timer Badge + Counselor Avatar */}
                                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                        <span
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border tabular-nums ${sla.style}`}
                                        >
                                          <Clock className="w-3 h-3" />
                                          <span>{sla.label}</span>
                                        </span>

                                        {counselor && (
                                          <div
                                            title={`Assigned: ${counselor.fullName}`}
                                            className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 overflow-hidden"
                                          >
                                            {counselor.avatarUrl ? (
                                              <img
                                                src={counselor.avatarUrl}
                                                alt={counselor.fullName}
                                                className="w-full h-full object-cover"
                                              />
                                            ) : (
                                              initials
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    </article>
                                  )}
                                </Draggable>
                              );
                            })}
                            {dropProvided.placeholder}
                          </div>
                        </div>
                      )}
                    </Droppable>
                  );
                })}
              </div>
            </DragDropContext>
          )}
        </div>

        {/* SLIDE-OVER STUDENT 360° DRAWER */}
        {activeLeadId && (
          <StudentDrawer
            leadId={activeLeadId}
            counselors={counselors}
            onClose={closeDrawer}
            onLeadUpdated={(updatedLead) => {
              setLeads((prev) => prev.map((l) => (l.id === updatedLead.id ? updatedLead : l)));
              triggerWorkspaceRefresh();
            }}
          />
        )}
      </div>
    </WorkspaceShell>
  );
}
