import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { Search, Plus, Clock, X, GripVertical } from 'lucide-react';
import { CrmShell } from '../components/CrmShell.tsx';
import { StudentDrawer } from '../components/StudentDrawer.tsx';
import { useToast } from '../components/Toast.tsx';
import { fetchLeads, ingestLead, updateLead } from '../lib/api.ts';
import { computeSlaStatus } from '../shared/scoring.ts';
import {
  LEAD_STAGES,
  type DegreeLevel,
  type Lead,
  type LeadSource,
  type LeadStage,
  type LeadTemperature,
  type TargetCountry,
  type User,
} from '../shared/types.ts';

export function PipelinePage() {
  const { id: routeLeadId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [counselors, setCounselors] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(routeLeadId || null);

  // Filters
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [tempFilter, setTempFilter] = useState<string>('all');
  const [counselorFilter, setCounselorFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');

  // Quick Add Lead modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadCountry, setNewLeadCountry] = useState<TargetCountry>('UK');
  const [newLeadDegree, setNewLeadDegree] = useState<DegreeLevel>('Masters');
  const [newLeadGpa, setNewLeadGpa] = useState('CGPA 3.5/4.0');
  const [newLeadEnglish, setNewLeadEnglish] = useState('IELTS 6.5');
  const [newLeadBudget, setNewLeadBudget] = useState('16000');
  const [newLeadIntake, setNewLeadIntake] = useState('Jan 2027');
  const [newLeadSource, setNewLeadSource] = useState<LeadSource>('WhatsApp');
  const [creatingLead, setCreatingLead] = useState(false);

  const loadPipeline = async () => {
    setLoading(true);
    try {
      const res = await fetchLeads();
      setLeads(res.leads);
      setCounselors(res.counselors);
    } catch (err) {
      pushToast({
        title: 'Failed to load pipeline',
        description: err instanceof Error ? err.message : 'Unable to fetch leads',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPipeline();
  }, []);

  useEffect(() => {
    if (routeLeadId) {
      setSelectedLeadId(routeLeadId);
    }
  }, [routeLeadId]);

  const counselorMap = useMemo(() => {
    const map = new Map<string, User>();
    counselors.forEach((c) => map.set(c.id, c));
    return map;
  }, [counselors]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (q) {
        const matchName = lead.fullName.toLowerCase().includes(q);
        const matchPhone = lead.whatsappNumber.toLowerCase().includes(q);
        const matchCity = lead.city.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchCity) return false;
      }
      if (countryFilter !== 'all' && lead.targetCountry !== countryFilter) return false;
      if (tempFilter !== 'all' && lead.temperature !== (tempFilter as LeadTemperature)) return false;
      if (counselorFilter !== 'all' && lead.assignedCounselorId !== counselorFilter) return false;
      if (sourceFilter !== 'all' && lead.source !== (sourceFilter as LeadSource)) return false;
      return true;
    });
  }, [leads, search, countryFilter, tempFilter, counselorFilter, sourceFilter]);

  const leadsByStage = useMemo(() => {
    const grouped: Record<LeadStage, Lead[]> = {
      'New Inquiry': [],
      'AI Qualifying': [],
      'Counselor Assigned': [],
      'Docs Pending': [],
      'Offer Applied': [],
      'Visa Filed': [],
      Enrolled: [],
    };
    filteredLeads.forEach((l) => {
      grouped[l.stage].push(l);
    });
    return grouped;
  }, [filteredLeads]);

  const handleMoveStage = async (leadId: string, nextStage: LeadStage) => {
    const prevLead = leads.find((l) => l.id === leadId);
    if (!prevLead || prevLead.stage === nextStage) return;

    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, stage: nextStage } : l)));
    try {
      const res = await updateLead(leadId, { stage: nextStage });
      setLeads((prev) => prev.map((l) => (l.id === leadId ? res.lead : l)));
      pushToast({
        title: `Moved ${res.lead.fullName} to ${nextStage}`,
        description: 'Kanban stage & Google Sheet row synchronized.',
      });
    } catch (err) {
      setLeads((prev) => prev.map((l) => (l.id === leadId ? prevLead : l)));
      pushToast({
        title: 'Move failed',
        description: err instanceof Error ? err.message : 'Unable to update stage',
        variant: 'error',
      });
    }
  };

  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const destStage = result.destination.droppableId as LeadStage;
    const sourceStage = result.source.droppableId as LeadStage;
    if (destStage === sourceStage) return;
    void handleMoveStage(result.draggableId, destStage);
  };

  const openLeadDrawer = (id: string) => {
    setSelectedLeadId(id);
    navigate(`/leads/${id}`);
  };

  const closeLeadDrawer = () => {
    setSelectedLeadId(null);
    if (routeLeadId) navigate('/pipeline');
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadName.trim() || newLeadPhone.replace(/\D/g, '').length < 8) {
      pushToast({
        title: 'Name & valid WhatsApp number required',
        variant: 'error',
      });
      return;
    }
    setCreatingLead(true);
    try {
      const res = await ingestLead({
        fullName: newLeadName.trim(),
        whatsappNumber: newLeadPhone.trim(),
        targetCountry: newLeadCountry,
        degreeLevel: newLeadDegree,
        lastGpa: newLeadGpa.trim(),
        englishTestStatus: newLeadEnglish.trim(),
        annualBudgetUsd: Number(newLeadBudget) || 12000,
        targetIntake: newLeadIntake.trim(),
        source: newLeadSource,
      });
      setLeads((prev) => [res.lead, ...prev.filter((l) => l.id !== res.lead.id)]);
      setShowAddModal(false);
      setNewLeadName('');
      setNewLeadPhone('');
      pushToast({ title: res.syncMessage });
    } catch (err) {
      pushToast({
        title: 'Could not add lead',
        description: err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
    } finally {
      setCreatingLead(false);
    }
  };

  const hasActiveFilters =
    search !== '' ||
    countryFilter !== 'all' ||
    tempFilter !== 'all' ||
    counselorFilter !== 'all' ||
    sourceFilter !== 'all';

  return (
    <CrmShell
      breadcrumb="Counselor Kanban Pipeline"
      actions={
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-900 hover:bg-sky-800 dark:bg-sky-700 dark:hover:bg-sky-600 text-white transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Student Lead</span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Filter Bar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="pipeline-search" className="sr-only">
              Search leads by name, phone, or city
            </label>
            <input
              id="pipeline-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name, WhatsApp, or city..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-700"
            />
          </div>

          <select
            aria-label="Filter by Target Country"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Countries</option>
            <option value="UK">UK</option>
            <option value="Malaysia">Malaysia</option>
            <option value="Australia">Australia</option>
            <option value="Canada">Canada</option>
            <option value="USA">USA</option>
          </select>

          <select
            aria-label="Filter by Temperature"
            value={tempFilter}
            onChange={(e) => setTempFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Temperatures</option>
            <option value="Hot">Hot (75+)</option>
            <option value="Warm">Warm (45–74)</option>
            <option value="Cold">Cold (&lt;45)</option>
          </select>

          <select
            aria-label="Filter by Assigned Counselor"
            value={counselorFilter}
            onChange={(e) => setCounselorFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Counselors</option>
            {counselors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Lead Source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Sources</option>
            <option value="Website Form">Website Form</option>
            <option value="AI Web Chat">AI Web Chat</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="Meta Ad">Meta Ad</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCountryFilter('all');
                setTempFilter('all');
                setCounselorFilter('all');
                setSourceFilter('all');
              }}
              className="px-3 py-2 text-xs font-medium text-sky-900 dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              Reset Filters
            </button>
          )}

          <span className="ml-auto text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Showing {filteredLeads.length} of {leads.length}
          </span>
        </div>

        {/* 7-Column Drag & Drop Kanban Board */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-7 gap-3">
            {LEAD_STAGES.map((st) => (
              <div
                key={st}
                className="h-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <DragDropContext onDragEnd={onDragEnd}>
            <div className="flex gap-3.5 overflow-x-auto pb-4 items-start">
              {LEAD_STAGES.map((stage) => {
                const colLeads = leadsByStage[stage];
                return (
                  <Droppable key={stage} droppableId={stage}>
                    {(provided, snapshot) => (
                      <section
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        aria-label={`${stage} column (${colLeads.length})`}
                        data-testid={`kanban-col-${stage}`}
                        className={`w-[280px] shrink-0 rounded-xl border transition-colors flex flex-col max-h-[calc(100vh-220px)] ${
                          snapshot.isDraggingOver
                            ? 'border-sky-700 bg-sky-50/70 dark:bg-sky-950/30'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/70'
                        }`}
                      >
                        <div className="px-3.5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 rounded-t-xl">
                          <h2 className="font-display text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {stage}
                          </h2>
                          <span className="font-mono text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                            {colLeads.length}
                          </span>
                        </div>

                        <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1 min-h-[140px]">
                          {colLeads.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-400 dark:text-slate-500">
                              No leads in {stage}
                            </div>
                          ) : (
                            colLeads.map((lead, index) => {
                              const counselor = lead.assignedCounselorId
                                ? counselorMap.get(lead.assignedCounselorId)
                                : undefined;
                              const sla = computeSlaStatus(lead);

                              return (
                                <Draggable key={lead.id} draggableId={lead.id} index={index}>
                                  {(dragProvided, dragSnapshot) => (
                                    <article
                                      ref={dragProvided.innerRef}
                                      {...dragProvided.draggableProps}
                                      className={`rounded-lg border bg-white dark:bg-slate-950 p-3.5 space-y-2.5 transition-shadow ${
                                        dragSnapshot.isDragging
                                          ? 'border-sky-800 shadow-lg'
                                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-1.5 min-w-0">
                                          <span
                                            {...dragProvided.dragHandleProps}
                                            aria-label={`Reorder ${lead.fullName}`}
                                            className="mt-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab shrink-0"
                                          >
                                            <GripVertical className="w-3.5 h-3.5" />
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => openLeadDrawer(lead.id)}
                                            className="text-left font-display text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-sky-900 dark:hover:text-sky-400 leading-snug"
                                          >
                                            {lead.fullName}
                                          </button>
                                        </div>

                                        <span
                                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                                            lead.temperature === 'Hot'
                                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                              : lead.temperature === 'Warm'
                                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                          }`}
                                        >
                                          {lead.aiScore} {lead.temperature}
                                        </span>
                                      </div>

                                      <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                                          {lead.targetCountry}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                        <span>{lead.degreeLevel}</span>
                                        <span aria-hidden="true">·</span>
                                        <span>{lead.targetIntake}</span>
                                      </div>

                                      <div className="flex items-center justify-between text-xs pt-1">
                                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                          ${lead.annualBudgetUsd.toLocaleString()} USD
                                        </span>
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                          {lead.source}
                                        </span>
                                      </div>

                                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          {counselor ? (
                                            <>
                                              <img
                                                src={counselor.avatarUrl}
                                                alt={counselor.fullName}
                                                referrerPolicy="no-referrer"
                                                className="w-5 h-5 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                                              />
                                              <span className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                                                {counselor.fullName.split(' ')[0]}
                                              </span>
                                            </>
                                          ) : (
                                            <span className="text-[11px] text-slate-400">Unassigned</span>
                                          )}
                                        </div>

                                        {!sla.isResolved && (
                                          <span
                                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums whitespace-nowrap ${
                                              sla.isBreached
                                                ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                            }`}
                                          >
                                            <Clock className="w-2.5 h-2.5" />
                                            {sla.label}
                                          </span>
                                        )}
                                      </div>

                                      {/* Keyboard-accessible stage mover */}
                                      <div className="pt-1 flex items-center justify-between gap-2">
                                        <select
                                          aria-label={`Move ${lead.fullName} to stage`}
                                          value={lead.stage}
                                          onChange={(e) => void handleMoveStage(lead.id, e.target.value as LeadStage)}
                                          className="w-full rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-[11px] text-slate-700 dark:text-slate-300"
                                        >
                                          {LEAD_STAGES.map((st) => (
                                            <option key={st} value={st}>
                                              Move: {st}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </article>
                                  )}
                                </Draggable>
                              );
                            })
                          )}
                          {provided.placeholder}
                        </div>
                      </section>
                    )}
                  </Droppable>
                );
              })}
            </div>
          </DragDropContext>
        )}
      </div>

      {/* Add Student Lead Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setShowAddModal(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add Student Lead"
            className="relative z-10 w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Add Student Lead
              </h2>
              <button
                type="button"
                aria-label="Close add lead modal"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="add-name" className="block text-xs font-semibold mb-1">
                    Full Name
                  </label>
                  <input
                    id="add-name"
                    type="text"
                    required
                    value={newLeadName}
                    onChange={(e) => setNewLeadName(e.target.value)}
                    placeholder="e.g. Tariq Hasan"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="add-phone" className="block text-xs font-semibold mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    id="add-phone"
                    type="tel"
                    required
                    value={newLeadPhone}
                    onChange={(e) => setNewLeadPhone(e.target.value)}
                    placeholder="+88017..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="add-country" className="block text-xs font-semibold mb-1">
                    Target Country
                  </label>
                  <select
                    id="add-country"
                    value={newLeadCountry}
                    onChange={(e) => setNewLeadCountry(e.target.value as TargetCountry)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="UK">UK</option>
                    <option value="Malaysia">Malaysia</option>
                    <option value="Australia">Australia</option>
                    <option value="Canada">Canada</option>
                    <option value="USA">USA</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="add-degree" className="block text-xs font-semibold mb-1">
                    Degree Level
                  </label>
                  <select
                    id="add-degree"
                    value={newLeadDegree}
                    onChange={(e) => setNewLeadDegree(e.target.value as DegreeLevel)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="Foundation">Foundation</option>
                    <option value="Bachelors">Bachelors</option>
                    <option value="Masters">Masters</option>
                    <option value="PhD">PhD</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="add-gpa" className="block text-xs font-semibold mb-1">
                    Last GPA
                  </label>
                  <input
                    id="add-gpa"
                    type="text"
                    value={newLeadGpa}
                    onChange={(e) => setNewLeadGpa(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="add-english" className="block text-xs font-semibold mb-1">
                    English Test
                  </label>
                  <input
                    id="add-english"
                    type="text"
                    value={newLeadEnglish}
                    onChange={(e) => setNewLeadEnglish(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="add-budget" className="block text-xs font-semibold mb-1">
                    Budget (USD)
                  </label>
                  <input
                    id="add-budget"
                    type="number"
                    value={newLeadBudget}
                    onChange={(e) => setNewLeadBudget(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="add-source" className="block text-xs font-semibold mb-1">
                    Source
                  </label>
                  <select
                    id="add-source"
                    value={newLeadSource}
                    onChange={(e) => setNewLeadSource(e.target.value as LeadSource)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Website Form">Website Form</option>
                    <option value="AI Web Chat">AI Web Chat</option>
                    <option value="Meta Ad">Meta Ad</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="add-intake" className="block text-xs font-semibold mb-1">
                  Target Intake
                </label>
                <input
                  id="add-intake"
                  type="text"
                  value={newLeadIntake}
                  onChange={(e) => setNewLeadIntake(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingLead}
                  className="px-4 py-2 text-xs font-semibold text-white bg-sky-900 hover:bg-sky-800 rounded-lg"
                >
                  {creatingLead ? 'Creating...' : 'Create & Score Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slide-Over Student 360° Drawer */}
      {selectedLeadId && (
        <StudentDrawer
          leadId={selectedLeadId}
          counselors={counselors}
          onClose={closeLeadDrawer}
          onLeadUpdated={(updated) => {
            setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
          }}
        />
      )}
    </CrmShell>
  );
}
