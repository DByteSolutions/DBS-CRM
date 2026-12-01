'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, FolderKanban, Search, Loader2, Link2 } from 'lucide-react';
import {
  createProject,
  createProjectTask,
  createProjectActivity,
  assignProjectResource,
} from '@/lib/projectsApi';
import { fetchClients, fetchClientById } from '@/lib/clientsApi';
import { fetchDeals, fetchDealById, DealRecord } from '@/lib/dealsApi';
import { fetchEmployeesList } from '@/lib/leadsApi';
import { IClientAccount } from '@/types/clients';
import { formatINR } from '@/lib/currency';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  prefill?: {
    clientId?: string;
    clientName?: string;
    originatingDealId?: string;
    title?: string;
    description?: string;
    budgetRupees?: number;
  };
}

interface SelectedClient {
  id: string;
  name: string;
  code?: string;
}

interface EmployeeOption {
  _id: string;
  fullName: string;
  designation?: string;
}

const PROJECT_TYPE_OPTIONS = [
  'Web Development',
  'Mobile Applications',
  'CRM Implementation',
  'IT Consulting',
  'Maintenance & Support',
  'Others',
];

const PROJECT_STATUS_OPTIONS = ['Planning', 'In Progress', 'At Risk', 'Completed', 'On Hold'];
const PROJECT_PRIORITY_OPTIONS = ['High', 'Medium', 'Low'];

function toISODate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function CreateProjectModal({ isOpen, onClose, onSuccess, prefill }: CreateProjectModalProps) {
  const [title, setTitle] = useState('');
  const [selectedClient, setSelectedClient] = useState<SelectedClient | null>(null);
  const [clientQuery, setClientQuery] = useState('');
  const [clientOptions, setClientOptions] = useState<IClientAccount[]>([]);
  const [clientsTotal, setClientsTotal] = useState(0);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientsError, setClientsError] = useState<string | null>(null);
  const [showClientList, setShowClientList] = useState(false);
  const clientRequestSeq = useRef(0);

  const [originatingDealId, setOriginatingDealId] = useState<string | undefined>();
  const [originatingDeal, setOriginatingDeal] = useState<DealRecord | null>(null);
  const [wonDeals, setWonDeals] = useState<DealRecord[]>([]);
  const [dealsLoading, setDealsLoading] = useState(false);

  const [projectType, setProjectType] = useState('Web Development');
  const [projectManagerId, setProjectManagerId] = useState('');
  const [projectManagerName, setProjectManagerName] = useState('');
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [status, setStatus] = useState('Planning');
  const [priority, setPriority] = useState('Medium');
  const [budgetRupees, setBudgetRupees] = useState<number | ''>('');
  const [startDate, setStartDate] = useState(toISODate(0));
  const [deadline, setDeadline] = useState(toISODate(60));
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const prefillClientId = prefill?.clientId;
  const prefillClientName = prefill?.clientName;
  const prefillDealId = prefill?.originatingDealId;
  const prefillTitle = prefill?.title;
  const prefillDescription = prefill?.description;
  const prefillBudget = prefill?.budgetRupees;

  // Reset + hydrate whenever the modal opens.
  useEffect(() => {
    if (!isOpen) return;
    setTitle(prefillTitle || '');
    setDescription(prefillDescription || '');
    setBudgetRupees(prefillBudget ?? '');
    setProjectType('Web Development');
    setStatus('Planning');
    setPriority('Medium');
    setStartDate(toISODate(0));
    setDeadline(toISODate(60));
    setSelectedClient(null);
    setClientQuery('');
    setClientOptions([]);
    setClientsError(null);
    setShowClientList(false);
    setOriginatingDealId(prefillDealId);
    setOriginatingDeal(null);
    setProjectManagerId('');
    setProjectManagerName('');
    setSubmitting(false);
    setError(null);

    fetchEmployeesList()
      .then((list) => {
        setEmployees(list);
        if (list.length > 0) {
          setProjectManagerId((prev) => prev || list[0]._id);
          setProjectManagerName((prev) => prev || list[0].fullName);
        }
      })
      .catch(() => setEmployees([]));

    setDealsLoading(true);
    fetchDeals({ status: 'Won', limit: 100 })
      .then((res) => {
        const linked = (res.deals || []).filter(
          (d) => d.clientId || (d as any).convertedClientId
        );
        setWonDeals(linked);
      })
      .catch(() => setWonDeals([]))
      .finally(() => setDealsLoading(false));

    if (prefillClientId) {
      fetchClientById(prefillClientId)
        .then((c) =>
          setSelectedClient({ id: String(c._id), name: c.companyName, code: c.clientCode })
        )
        .catch(() => {
          if (prefillClientName) {
            setSelectedClient({ id: prefillClientId, name: prefillClientName });
          }
        });
    }

    if (prefillDealId) {
      fetchDealById(prefillDealId)
        .then((res) => setOriginatingDeal(res.deal))
        .catch(() => setOriginatingDeal(null));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Server-side client search (debounced).
  useEffect(() => {
    if (!isOpen) return;
    const seq = ++clientRequestSeq.current;
    const q = clientQuery.trim();
    setClientsLoading(true);
    setClientsError(null);
    const timer = setTimeout(() => {
      fetchClients({
        search: q || undefined,
        limit: 20,
        sortBy: 'companyName',
        sortOrder: 'asc',
      })
        .then((res) => {
          if (seq !== clientRequestSeq.current) return;
          setClientOptions(res.clients || []);
          setClientsTotal(res.pagination?.total ?? (res.clients || []).length);
        })
        .catch((err) => {
          if (seq !== clientRequestSeq.current) return;
          setClientsError(err?.message || 'Failed to load client accounts.');
          setClientOptions([]);
          setClientsTotal(0);
        })
        .finally(() => {
          if (seq === clientRequestSeq.current) setClientsLoading(false);
        });
    }, q ? 300 : 0);
    return () => clearTimeout(timer);
  }, [isOpen, clientQuery]);

  const selectClient = (client: IClientAccount) => {
    setSelectedClient({
      id: String(client._id),
      name: client.companyName,
      code: client.clientCode,
    });
    setClientQuery('');
    setShowClientList(false);
  };

  const clearClient = () => {
    setSelectedClient(null);
    setClientQuery('');
  };

  const handleDealChange = async (dealId: string) => {
    if (!dealId) {
      setOriginatingDealId(undefined);
      setOriginatingDeal(null);
      return;
    }
    const deal = wonDeals.find((d) => String(d._id) === dealId) || null;
    setOriginatingDealId(dealId || undefined);
    setOriginatingDeal(deal);
    if (!deal) return;

    const dealClientId = deal.clientId || (deal as any).convertedClientId;
    if (dealClientId) {
      try {
        const c = await fetchClientById(String(dealClientId));
        setSelectedClient({ id: String(c._id), name: c.companyName, code: c.clientCode });
        setClientQuery('');
      } catch {
        // Client lookup failed — user can still pick manually; backend validates.
      }
    }
    if (deal.dealValueRupees) {
      setBudgetRupees(deal.dealValueRupees);
    }
    if (!title.trim()) {
      setTitle(deal.title);
    }
  };

  const clearOriginatingDeal = () => {
    setOriginatingDealId(undefined);
    setOriginatingDeal(null);
  };

  const handleManagerChange = (employeeId: string) => {
    setProjectManagerId(employeeId);
    const emp = employees.find((e) => e._id === employeeId);
    setProjectManagerName(emp?.fullName || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!title.trim()) {
      setError('Project title is required.');
      return;
    }
    if (!selectedClient) {
      setError('Please select a client account from Client Management.');
      return;
    }
    if (!projectManagerId) {
      setError('Please select a Project Manager.');
      return;
    }
    if (!startDate) {
      setError('Start date is required.');
      return;
    }
    if (!deadline) {
      setError('Due date is required.');
      return;
    }
    if (deadline < startDate) {
      setError('Due date cannot be earlier than the start date.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await createProject({
        title: title.trim(),
        clientId: selectedClient.id,
        clientName: selectedClient.name,
        originatingDealId: originatingDealId || undefined,
        projectType,
        projectManagerId,
        projectManagerName,
        status,
        priority,
        budgetPaise:
          budgetRupees === '' ? 0 : Math.round(Number(budgetRupees) * 100),
        startDate,
        deadline,
        description: description.trim() || undefined,
        requirements: description.trim() ? [description.trim()] : [],
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create project. Please verify inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Add New Project</h3>
              <p className="text-[11px] text-slate-500">Initialize a client project and allocate team resources.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-200 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <X className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Originating Won Opportunity (optional) */}
          {originatingDeal ? (
            <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 className="w-4 h-4 text-indigo-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-indigo-900 truncate">
                    {originatingDeal.dealCode}: {originatingDeal.title}
                  </p>
                  <p className="text-[10px] text-indigo-600">
                    Won opportunity{originatingDeal.companyName ? ` • ${originatingDeal.companyName}` : ''}
                    {originatingDeal.dealValueRupees ? ` • ${formatINR(originatingDeal.dealValueRupees)}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearOriginatingDeal}
                className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-800 shrink-0"
              >
                Remove
              </button>
            </div>
          ) : (
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Originating Won Opportunity (optional)
              </label>
              <select
                value={originatingDealId || ''}
                onChange={(e) => handleDealChange(e.target.value)}
                disabled={dealsLoading}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:opacity-60"
              >
                <option value="">
                  {dealsLoading ? 'Loading won opportunities…' : '-- No originating opportunity (Direct Project) --'}
                </option>
                {originatingDealId &&
                  !wonDeals.some((d) => String(d._id) === originatingDealId) && (
                    <option value={originatingDealId}>
                      Linked opportunity (details unavailable)
                    </option>
                  )}
                {wonDeals.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.dealCode}: {d.title} ({d.companyName || 'Client'}) — {formatINR(d.dealValueRupees)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Project Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Enterprise CRM Implementation"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="relative">
              <label className="block text-slate-700 font-semibold mb-1">Client Company *</label>
              {selectedClient && (
                <div className="mb-1.5 inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold max-w-full">
                  <span className="truncate">
                    {selectedClient.name}
                    {selectedClient.code ? ` (${selectedClient.code})` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={clearClient}
                    className="text-emerald-600 hover:text-emerald-800 font-bold"
                    aria-label="Clear selected client"
                  >
                    ×
                  </button>
                </div>
              )}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={clientQuery}
                  onChange={(e) => {
                    setClientQuery(e.target.value);
                    setShowClientList(true);
                  }}
                  onFocus={() => setShowClientList(true)}
                  onBlur={() => setTimeout(() => setShowClientList(false), 150)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowClientList(false);
                  }}
                  placeholder={
                    selectedClient ? 'Search to change client…' : 'Search client accounts…'
                  }
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              {showClientList && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-56 overflow-y-auto">
                  {clientsLoading ? (
                    <div className="px-3 py-3 text-slate-400 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Loading client accounts…</span>
                    </div>
                  ) : clientsError ? (
                    <div className="px-3 py-3 text-rose-600">{clientsError}</div>
                  ) : clientOptions.length === 0 ? (
                    <div className="px-3 py-3 text-slate-400">
                      No client accounts found{clientQuery.trim() ? ` for "${clientQuery.trim()}"` : ''}.
                    </div>
                  ) : (
                    <>
                      {clientOptions.map((c) => (
                        <button
                          key={c._id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            selectClient(c);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center justify-between gap-2 border-b border-slate-50 last:border-0"
                        >
                          <span className="font-semibold text-slate-800 truncate">{c.companyName}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {c.clientCode}
                            {c.location ? ` • ${c.location}` : ''}
                          </span>
                        </button>
                      ))}
                      {clientsTotal > clientOptions.length && (
                        <div className="px-3 py-2 text-[10px] text-slate-400 border-t border-slate-100">
                          Showing {clientOptions.length} of {clientsTotal} — type to search.
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Project Type *</label>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {PROJECT_TYPE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Project Manager *</label>
              <select
                value={projectManagerId}
                onChange={(e) => handleManagerChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="">Select manager…</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.fullName}
                    {emp.designation ? ` — ${emp.designation}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {PROJECT_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {PROJECT_PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Budget (₹ INR)</label>
              <input
                type="number"
                min="0"
                step="1000"
                value={budgetRupees}
                onChange={(e) => setBudgetRupees(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="e.g. 1850000"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              {typeof budgetRupees === 'number' && budgetRupees > 0 && (
                <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">
                  {formatINR(budgetRupees)}
                </span>
              )}
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Due Date *</label>
              <input
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline project scope, deliverables, and architecture..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 2. ADD PROJECT TYPE MODAL (Matching Sales / Deals style)
// ----------------------------------------------------
interface AddProjectTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (typeName: string) => void;
}

export function AddProjectTypeModal({
  isOpen,
  onClose,
  onAdd,
}: AddProjectTypeModalProps) {
  const [name, setName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd(name.trim());
    setName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Add Project Type</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Project Type Name
            </label>
            <input
              type="text"
              placeholder="e.g. AI / Machine Learning"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Add Type
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 3. SAVE PROJECT VIEW MODAL (Matching Sales / Deals style)
// ----------------------------------------------------
interface SaveProjectViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (viewName: string) => void;
}

export function SaveProjectViewModal({
  isOpen,
  onClose,
  onSave,
}: SaveProjectViewModalProps) {
  const [viewName, setViewName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewName.trim()) return;
    onSave(viewName.trim());
    setViewName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Save View</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              View Name
            </label>
            <input
              type="text"
              placeholder="e.g. Q1 Critical Projects"
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!viewName.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Save View
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 4. IMPORT PROJECTS MODAL
// ----------------------------------------------------
interface ImportProjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: () => void;
}

export function ImportProjectsModal({
  isOpen,
  onClose,
  onImportSuccess,
}: ImportProjectsModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  if (!isOpen) return null;

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setIsUploading(true);
    setTimeout(() => {
      setIsUploading(false);
      onImportSuccess();
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Import Projects</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleUpload} className="p-5 space-y-4 text-xs">
          <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:border-blue-400 transition cursor-pointer">
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
              id="project-import-file"
            />
            <label htmlFor="project-import-file" className="cursor-pointer space-y-1 block">
              <div className="text-blue-600 font-semibold">
                {file ? file.name : 'Click to select CSV or spreadsheet file'}
              </div>
              <p className="text-[11px] text-slate-400">
                Supports CSV, XLSX up to 10MB
              </p>
            </label>
          </div>

          <div className="flex items-center justify-between pt-2">
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                const sample = 'Project Title,Client,Manager,Status,Priority,Budget\nDemo Project,Nexora Tech,Aman Sharma,In Progress,High,500000';
                const blob = new Blob([sample], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'sample_projects_template.csv';
                a.click();
              }}
              className="text-blue-600 hover:underline font-medium text-[11px]"
            >
              Download Sample CSV
            </a>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!file || isUploading}
                className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
              >
                {isUploading ? 'Importing...' : 'Upload & Import'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 5. MANAGE PROJECT COLUMNS MODAL
// ----------------------------------------------------
interface ManageProjectColumnsModalProps {
  isOpen: boolean;
  onClose: () => void;
  visibleColumns: Record<string, boolean>;
  onToggleColumn: (key: string) => void;
  onResetColumns: () => void;
}

export function ManageProjectColumnsModal({
  isOpen,
  onClose,
  visibleColumns,
  onToggleColumn,
  onResetColumns,
}: ManageProjectColumnsModalProps) {
  if (!isOpen) return null;

  const columnLabels: Record<string, string> = {
    client: 'Client Company',
    projectManager: 'Project Manager',
    status: 'Project Status',
    priority: 'Priority Badge',
    startDate: 'Start Date',
    dueDate: 'Due Date',
    progress: 'Progress Indicator',
    tasks: 'Tasks Count (Done/Total)',
    actions: 'Action Menu',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Manage Columns</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2 text-xs max-h-[60vh] overflow-y-auto">
          {Object.entries(columnLabels).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-50 cursor-pointer text-slate-700"
            >
              <input
                type="checkbox"
                checked={visibleColumns[key] ?? true}
                onChange={() => onToggleColumn(key)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="font-medium">{label}</span>
            </label>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
          <button
            type="button"
            onClick={onResetColumns}
            className="text-xs text-blue-600 hover:underline font-medium"
          >
            Reset to Default
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition text-xs"
          >
            Apply Columns
          </button>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 6. ADVANCED PROJECT FILTERS MODAL
// ----------------------------------------------------
interface AdvancedProjectFiltersModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: {
    status: string;
    client: string;
    projectType: string;
    manager: string;
    priority: string;
  };
  onFilterChange: (key: string, value: string) => void;
  onClearFilters: () => void;
}

export function AdvancedProjectFiltersModal({
  isOpen,
  onClose,
  filters,
  onFilterChange,
  onClearFilters,
}: AdvancedProjectFiltersModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Advanced Project Filters</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Status</label>
            <select
              value={filters.status}
              onChange={(e) => onFilterChange('status', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="At Risk">At Risk</option>
              <option value="Completed">Completed</option>
              <option value="Planning">Planning</option>
              <option value="On Hold">On Hold</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Client Company</label>
            <select
              value={filters.client}
              onChange={(e) => onFilterChange('client', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Clients</option>
              <option value="Nexora Tech Pvt. Ltd.">Nexora Tech Pvt. Ltd.</option>
              <option value="UrbanHub Retail">UrbanHub Retail</option>
              <option value="TravelExpertz Pvt. Ltd.">TravelExpertz Pvt. Ltd.</option>
              <option value="HealSphere Wellness">HealSphere Wellness</option>
              <option value="CricketAdda">CricketAdda</option>
              <option value="Glaars Logistics">Glaars Logistics</option>
              <option value="Villa B on the Sea">Villa B on the Sea</option>
              <option value="Bharatronix Pvt. Ltd.">Bharatronix Pvt. Ltd.</option>
              <option value="Yatra Expertz">Yatra Expertz</option>
              <option value="Acme Corporation">Acme Corporation</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Project Type</label>
            <select
              value={filters.projectType}
              onChange={(e) => onFilterChange('projectType', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Project Types</option>
              <option value="Web Development">Web Development</option>
              <option value="Mobile Applications">Mobile Applications</option>
              <option value="CRM Implementation">CRM Implementation</option>
              <option value="IT Consulting">IT Consulting</option>
              <option value="Maintenance & Support">Maintenance & Support</option>
              <option value="Others">Others</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Project Manager</label>
            <select
              value={filters.manager}
              onChange={(e) => onFilterChange('manager', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Managers</option>
              <option value="Aman Sharma">Aman Sharma</option>
              <option value="Neha Rao">Neha Rao</option>
              <option value="Vikram Khanna">Vikram Khanna</option>
              <option value="Rohan Kumar">Rohan Kumar</option>
              <option value="Nikhil Gupta">Nikhil Gupta</option>
              <option value="Priya Sharma">Priya Sharma</option>
              <option value="Aman Saini">Aman Saini</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Priority</label>
            <select
              value={filters.priority}
              onChange={(e) => onFilterChange('priority', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClearFilters}
              className="text-xs text-blue-600 hover:underline font-medium"
            >
              Clear All Filters
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition text-xs"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 7. ADD TASK MODAL (Kanban & Project Tasks)
// ----------------------------------------------------
interface AddTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultStatus?: string;
  projectId?: string;
}

export function AddTaskModal({
  isOpen,
  onClose,
  onSuccess,
  defaultStatus = 'To Do',
  projectId = 'PRJ-2026-001',
}: AddTaskModalProps) {
  const [taskTitle, setTaskTitle] = useState('');
  const [projectName, setProjectName] = useState('Nexora CRM Implementation');
  const [assignee, setAssignee] = useState('Aman Sharma');
  const [status, setStatus] = useState(defaultStatus);
  const [priority, setPriority] = useState('Medium');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    try {
      setSubmitting(true);
      await createProjectTask(projectId, {
        title: taskTitle.trim(),
        status,
        priority,
        assignedToName: assignee,
        dueDate,
      });
      setTaskTitle('');
      onSuccess?.();
      onClose();
    } catch (err) {
      console.error('Failed to create task:', err);
      alert('Failed to create task. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Add Project Task</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Task Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Develop CRM core modules"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Project</label>
              <select
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="Nexora CRM Implementation">Nexora CRM Implementation</option>
                <option value="UrbanHub Website Redesign">UrbanHub Website Redesign</option>
                <option value="TravelExpertz Mobile App">TravelExpertz Mobile App</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Assignee</label>
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="Aman Sharma">Aman Sharma</option>
                <option value="Neha Rao">Neha Rao</option>
                <option value="Vikram Khanna">Vikram Khanna</option>
                <option value="Rohan Kumar">Rohan Kumar</option>
                <option value="Priya Sharma">Priya Sharma</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="In Review">In Review</option>
                <option value="Blocked">Blocked</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!taskTitle.trim() || submitting}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              {submitting ? 'Adding...' : 'Add Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 8. ADD ACTIVITY MODAL (Timeline / Gantt)
// ----------------------------------------------------
interface AddActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  projectId?: string;
}

const ACTIVITY_TYPE_MAP: Record<string, string> = {
  'Status Update': 'status',
  'Milestone Completed': 'milestone',
  'Client Approval': 'client_approval',
  'Team Assigned': 'assigned',
  'Task Overdue': 'task_overdue',
};

export function AddActivityModal({
  isOpen,
  onClose,
  onSuccess,
  projectId = 'PRJ-2026-001',
}: AddActivityModalProps) {
  const [activityTitle, setActivityTitle] = useState('');
  const [type, setType] = useState('Status Update');
  const [description, setDescription] = useState('');
  const [member, setMember] = useState('Aman Sharma');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityTitle.trim()) return;
    try {
      setSubmitting(true);
      await createProjectActivity(projectId, {
        title: activityTitle.trim(),
        type: ACTIVITY_TYPE_MAP[type] || 'general',
        description,
        authorName: member,
        authorRole: 'Team Member',
      });
      setActivityTitle('');
      setDescription('');
      onSuccess?.();
      onClose();
    } catch (err) {
      console.error('Failed to log activity:', err);
      alert('Failed to log activity. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Add Timeline Activity</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Event / Activity Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Client Milestone Approval"
              value={activityTitle}
              onChange={(e) => setActivityTitle(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Activity Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="Status Update">Status Update</option>
                <option value="Milestone Completed">Milestone Completed</option>
                <option value="Client Approval">Client Approval</option>
                <option value="Team Assigned">Team Assigned</option>
                <option value="Task Overdue">Task Overdue</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Logged By</label>
              <select
                value={member}
                onChange={(e) => setMember(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="Aman Sharma">Aman Sharma</option>
                <option value="Neha Rao">Neha Rao</option>
                <option value="Vikram Khanna">Vikram Khanna</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Notes / Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide context regarding this milestone or update..."
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!activityTitle.trim()}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              Log Activity
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ----------------------------------------------------
// 9. ASSIGN RESOURCE MODAL (Team Workload)
// ----------------------------------------------------
interface AssignResourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  projectId?: string;
}

export function AssignResourceModal({
  isOpen,
  onClose,
  onSuccess,
  projectId = 'PRJ-2026-001',
}: AssignResourceModalProps) {
  const [employee, setEmployee] = useState('Aman Sharma');
  const [project, setProject] = useState('Nexora CRM Implementation');
  const [role, setRole] = useState('Project Manager');
  const [hours, setHours] = useState(40);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee.trim()) return;
    try {
      setSubmitting(true);
      await assignProjectResource(projectId, {
        name: employee.trim(),
        role,
        allocatedHoursPerWeek: hours,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      console.error('Failed to assign resource:', err);
      alert('Failed to assign resource. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <h3 className="text-sm font-bold text-slate-900">Assign Team Resource</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Select Employee *</label>
            <select
              value={employee}
              onChange={(e) => setEmployee(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="Aman Sharma">Aman Sharma (Project Manager)</option>
              <option value="Neha Rao">Neha Rao (UI/UX Designer)</option>
              <option value="Vikram Khanna">Vikram Khanna (Tech Lead)</option>
              <option value="Rohan Kumar">Rohan Kumar (Software Engineer)</option>
              <option value="Priya Sharma">Priya Sharma (QA Engineer)</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Target Project *</label>
            <select
              value={project}
              onChange={(e) => setProject(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
            >
              <option value="Nexora CRM Implementation">Nexora CRM Implementation</option>
              <option value="UrbanHub Website Redesign">UrbanHub Website Redesign</option>
              <option value="TravelExpertz Mobile App">TravelExpertz Mobile App</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Role in Project</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              />
            </div>
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Allocated Hours (h)</label>
              <input
                type="number"
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!employee.trim() || submitting}
              className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
            >
              {submitting ? 'Assigning...' : 'Assign Resource'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
