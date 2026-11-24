'use client';

/**
 * Dream Byte Solutions — Create & Edit Project Modal
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  FolderKanban,
  Building,
  User,
  Users,
  Calendar,
  IndianRupee,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import {
  Project,
  ProjectServiceCategory,
  ProjectPriority,
  PROJECT_SERVICE_CATEGORIES,
  PROJECT_PRIORITIES,
} from '@/types/projects';
import { useProjects } from '@/context/ProjectContext';
import { useClients } from '@/context/ClientContext';
import { useDeals } from '@/context/DealContext';
import { useTeam } from '@/context/TeamContext';
import { formatINR } from '@/lib/currency';
import { getRuntimeTodayIST } from '@/lib/projectSelectors';

interface ProjectFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectToEdit?: Project | null;
  defaultClientId?: string;
  defaultDealId?: string;
}

export function ProjectFormModal({
  isOpen,
  onClose,
  projectToEdit,
  defaultClientId,
  defaultDealId,
}: ProjectFormModalProps) {
  const { createProject, updateProject } = useProjects();
  const { clients } = useClients();
  const { deals } = useDeals();
  const { employees, teams } = useTeam();

  const isEditing = !!projectToEdit;
  const today = getRuntimeTodayIST();

  // Filter deals that are Won
  const wonDeals = deals.filter((d) => d.stage === 'Won');

  // Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState(defaultClientId || '');
  const [originatingDealId, setOriginatingDealId] = useState(defaultDealId || '');
  const [projectManagerId, setProjectManagerId] = useState('');
  const [assignedTeamId, setAssignedTeamId] = useState('');
  const [serviceCategory, setServiceCategory] =
    useState<ProjectServiceCategory>('Enterprise SaaS & API Integration');
  const [priority, setPriority] = useState<ProjectPriority>('Medium');
  const [startDate, setStartDate] = useState(today);
  const [targetDeadline, setTargetDeadline] = useState('');
  const [budgetRupees, setBudgetRupees] = useState<number | ''>('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize or reset when modal opens or edits change
  useEffect(() => {
    if (projectToEdit) {
      setName(projectToEdit.name);
      setDescription(projectToEdit.description || '');
      setClientId(projectToEdit.clientId);
      setOriginatingDealId(projectToEdit.originatingDealId || '');
      setProjectManagerId(projectToEdit.projectManagerId);
      setAssignedTeamId(projectToEdit.assignedTeamId || '');
      setServiceCategory(projectToEdit.serviceCategory);
      setPriority(projectToEdit.priority);
      setStartDate(projectToEdit.startDate);
      setTargetDeadline(projectToEdit.targetDeadline);
      setBudgetRupees(projectToEdit.budgetRupees || '');
      setSelectedMemberIds(
        projectToEdit.members.map((m) => m.employeeId).filter((id) => id !== projectToEdit.projectManagerId)
      );
    } else {
      setName('');
      setDescription('');
      setClientId(defaultClientId || (clients[0]?.id || ''));
      setOriginatingDealId(defaultDealId || '');
      setProjectManagerId(employees[2]?.id || employees[0]?.id || ''); // Default to Rohan or first employee
      setAssignedTeamId(teams[3]?.id || teams[0]?.id || '');
      setServiceCategory('Enterprise SaaS & API Integration');
      setPriority('Medium');
      setStartDate(today);

      // Default target deadline 30 days ahead
      const nextMonth = new Date(today);
      nextMonth.setDate(nextMonth.getDate() + 30);
      setTargetDeadline(nextMonth.toISOString().slice(0, 10));

      setBudgetRupees('');
      setSelectedMemberIds([]);
    }
    setError(null);
  }, [projectToEdit, isOpen, defaultClientId, defaultDealId, clients, employees, teams, today]);

  // Handle deal selection: auto-populate client, service category, budget
  const handleDealChange = (dealId: string) => {
    setOriginatingDealId(dealId);
    if (!dealId) return;

    const deal = wonDeals.find((d) => d.id === dealId);
    if (deal) {
      if (deal.clientId) {
        setClientId(deal.clientId);
      }
      if (deal.dealValueRupees) {
        setBudgetRupees(deal.dealValueRupees);
      }
      if (deal.serviceCategory) {
        // Match service category if valid
        const matched = PROJECT_SERVICE_CATEGORIES.find((sc) => sc === deal.serviceCategory);
        if (matched) {
          setServiceCategory(matched);
        }
      }
      if (!name) {
        setName(deal.title);
      }
    }
  };

  const handleToggleMember = (empId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Validation
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }
    if (!clientId) {
      setError('Please select an existing client.');
      return;
    }
    if (!projectManagerId) {
      setError('Please assign a Project Manager.');
      return;
    }
    if (!startDate) {
      setError('Start date is required.');
      return;
    }
    if (!targetDeadline) {
      setError('Target deadline is required.');
      return;
    }
    if (targetDeadline < startDate) {
      setError('Target deadline cannot be earlier than start date.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      if (isEditing && projectToEdit) {
        updateProject(projectToEdit.id, {
          name: name.trim(),
          description: description.trim() || undefined,
          projectManagerId,
          assignedTeamId: assignedTeamId || undefined,
          serviceCategory,
          priority,
          startDate,
          targetDeadline,
          budgetRupees: typeof budgetRupees === 'number' ? budgetRupees : undefined,
        });
      } else {
        createProject({
          name: name.trim(),
          description: description.trim() || undefined,
          clientId,
          originatingDealId: originatingDealId || undefined,
          projectManagerId,
          assignedTeamId: assignedTeamId || undefined,
          serviceCategory,
          startDate,
          targetDeadline,
          budgetRupees: typeof budgetRupees === 'number' ? budgetRupees : undefined,
          priority,
          initialMemberIds: selectedMemberIds,
        });
      }

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save project. Please check input values.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {isEditing ? 'Edit Project' : 'Create New Project'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? `Editing ${projectToEdit?.projectCode}`
                  : 'Provision client delivery project with assigned team & milestones'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Deal & Client Integration Row */}
          {!isEditing && wonDeals.length > 0 && (
            <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Convert from Won Deal (Optional)</span>
                </span>
                <span className="text-[10px] text-indigo-600">Auto-fills client, category & budget</span>
              </div>
              <select
                value={originatingDealId}
                onChange={(e) => handleDealChange(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-indigo-200 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">-- No originating deal (Direct Project) --</option>
                {wonDeals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.dealCode}: {d.title} ({d.companyName}) — {formatINR(d.dealValueRupees)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Project Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Project Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Warehouse Logistics Orchestration Engine"
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              required
            />
          </div>

          {/* Client & Service Category Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Client Account <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  disabled={isEditing}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                  required
                >
                  <option value="">Select Client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName} ({c.clientCode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Service Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={serviceCategory}
                onChange={(e) => setServiceCategory(e.target.value as any)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                required
              >
                {PROJECT_SERVICE_CATEGORIES.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Project Manager & Assigned Team */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project Manager <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <select
                  value={projectManagerId}
                  onChange={(e) => setProjectManagerId(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                >
                  <option value="">Select Project Manager</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.designation})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Team Squad
              </label>
              <div className="relative">
                <Users className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <select
                  value={assignedTeamId}
                  onChange={(e) => setAssignedTeamId(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">-- No specific team squad --</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Dates & Budget */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Start Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Deadline <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  value={targetDeadline}
                  onChange={(e) => setTargetDeadline(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Budget (INR ₹)
              </label>
              <div className="relative">
                <IndianRupee className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={budgetRupees}
                  onChange={(e) =>
                    setBudgetRupees(e.target.value ? parseFloat(e.target.value) : '')
                  }
                  placeholder="e.g. 1850000"
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              {typeof budgetRupees === 'number' && budgetRupees > 0 && (
                <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">
                  Formatted: {formatINR(budgetRupees)}
                </span>
              )}
            </div>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Project Priority
            </label>
            <div className="flex gap-2">
              {PROJECT_PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                    priority === p
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Project Scope & Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline project objectives, key deliverables, and scope boundaries..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Additional Team Members Selection (Only on create) */}
          {!isEditing && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Assign Additional Project Members
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 border border-slate-200 rounded-xl bg-slate-50">
                {employees
                  .filter((emp) => emp.id !== projectManagerId)
                  .map((emp) => {
                    const isSelected = selectedMemberIds.includes(emp.id);
                    return (
                      <div
                        key={emp.id}
                        onClick={() => handleToggleMember(emp.id)}
                        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border text-xs transition-colors ${
                          isSelected
                            ? 'bg-white border-indigo-300 text-indigo-900 shadow-2xs'
                            : 'bg-white/60 border-slate-200 text-slate-600 hover:bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}}
                          className="rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="truncate">
                          <span className="font-semibold block truncate">
                            {emp.fullName}
                          </span>
                          <span className="text-[10px] text-slate-400 block truncate">
                            {emp.designation} • {emp.department}
                          </span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Modal Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors flex items-center gap-1.5"
            >
              <span>{isEditing ? 'Save Changes' : 'Create Project'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
