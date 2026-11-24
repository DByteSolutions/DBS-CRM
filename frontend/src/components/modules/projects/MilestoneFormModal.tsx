'use client';

/**
 * Dream Byte Solutions — Add & Edit Milestone Modal
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Target,
  User,
  Calendar,
  Plus,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { Project, ProjectMilestone, MilestoneStatus, MILESTONE_STATUSES } from '@/types/projects';
import { useProjects } from '@/context/ProjectContext';
import { useTeam } from '@/context/TeamContext';
import { getRuntimeTodayIST } from '@/lib/projectSelectors';

interface MilestoneFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  milestoneToEdit?: ProjectMilestone | null;
}

export function MilestoneFormModal({
  isOpen,
  onClose,
  project,
  milestoneToEdit,
}: MilestoneFormModalProps) {
  const { addMilestone, updateMilestone } = useProjects();
  const { employees } = useTeam();

  const isEditing = !!milestoneToEdit;
  const today = getRuntimeTodayIST();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedOwnerId, setAssignedOwnerId] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [status, setStatus] = useState<MilestoneStatus>('Pending');
  const [deliverableInputs, setDeliverableInputs] = useState<string[]>(['']);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (milestoneToEdit) {
      setTitle(milestoneToEdit.title);
      setDescription(milestoneToEdit.description || '');
      setAssignedOwnerId(milestoneToEdit.assignedOwnerId);
      setTargetDate(milestoneToEdit.targetDate);
      setStatus(milestoneToEdit.status);
      setDeliverableInputs([]);
    } else {
      setTitle('');
      setDescription('');
      setAssignedOwnerId(project.projectManagerId || employees[0]?.id || '');
      setTargetDate(project.targetDeadline || today);
      setStatus('Pending');
      setDeliverableInputs(['Initial Architecture & Planning']);
    }
    setError(null);
  }, [milestoneToEdit, isOpen, project, employees, today]);

  const handleAddDeliverableField = () => {
    setDeliverableInputs((prev) => [...prev, '']);
  };

  const handleRemoveDeliverableField = (index: number) => {
    setDeliverableInputs((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleDeliverableTextChange = (index: number, val: string) => {
    setDeliverableInputs((prev) => {
      const copy = [...prev];
      copy[index] = val;
      return copy;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Milestone title is required.');
      return;
    }
    if (!assignedOwnerId) {
      setError('Please assign a milestone owner.');
      return;
    }
    if (!targetDate) {
      setError('Target date is required.');
      return;
    }

    try {
      if (isEditing && milestoneToEdit) {
        const res = updateMilestone(project.id, milestoneToEdit.id, {
          title: title.trim(),
          description: description.trim() || undefined,
          assignedOwnerId,
          targetDate,
          status,
        });
        if (res && !res.success) {
          setError(res.error || 'Failed to update milestone.');
          return;
        }
      } else {
        const deliverables = deliverableInputs
          .map((d) => d.trim())
          .filter((d) => d.length > 0);

        addMilestone(project.id, {
          title: title.trim(),
          description: description.trim() || undefined,
          assignedOwnerId,
          targetDate,
          deliverables,
        });
      }

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save milestone.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isEditing ? 'Edit Milestone' : 'Add Project Milestone'}
              </h2>
              <p className="text-xs text-slate-500">
                {project.name} ({project.projectCode})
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

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Milestone Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Core API Architecture & Database Schema"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Owner <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <select
                  value={assignedOwnerId}
                  onChange={(e) => setAssignedOwnerId(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>
            </div>
          </div>

          {isEditing && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Milestone Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              >
                {MILESTONE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description / Milestone Objectives
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summary of requirements for milestone sign-off..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Initial Deliverables (Only on create) */}
          {!isEditing && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Initial Deliverable Checklist
                </label>
                <button
                  type="button"
                  onClick={handleAddDeliverableField}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Deliverable</span>
                </button>
              </div>

              <div className="space-y-2">
                {deliverableInputs.map((val, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => handleDeliverableTextChange(idx, e.target.value)}
                      placeholder={`Deliverable ${idx + 1}...`}
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                    />
                    {deliverableInputs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDeliverableField(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
            >
              {isEditing ? 'Save Changes' : 'Create Milestone'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
