'use client';

import React, { useState, useMemo } from 'react';
import { X, Search, Users, MessageSquarePlus, CheckSquare } from 'lucide-react';
import { Task } from '@/lib/tasksApi';

interface EmployeeOption {
  id: string;
  fullName: string;
  designation?: string;
  workEmail?: string;
}

interface NewChatModalProps {
  isOpen: boolean;
  employees: EmployeeOption[];
  currentEmployeeId?: string;
  onClose: () => void;
  onSelectEmployee: (employeeId: string) => void;
}

export function NewChatModal({
  isOpen,
  employees,
  currentEmployeeId,
  onClose,
  onSelectEmployee,
}: NewChatModalProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees
      .filter((e) => e.id !== currentEmployeeId)
      .filter(
        (e) =>
          !q ||
          e.fullName.toLowerCase().includes(q) ||
          (e.designation || '').toLowerCase().includes(q) ||
          (e.workEmail || '').toLowerCase().includes(q)
      );
  }, [employees, currentEmployeeId, search]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">New Direct Chat</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee by name or role..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
              autoFocus
            />
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No matching employees found.</div>
            ) : (
              filtered.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => {
                    onSelectEmployee(emp.id);
                    onClose();
                  }}
                  className="w-full py-2.5 px-2 flex items-center gap-3 hover:bg-blue-50/60 rounded-lg text-left transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                    {emp.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 truncate">{emp.fullName}</div>
                    <div className="text-[11px] text-slate-500 truncate">{emp.designation || emp.workEmail}</div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface CreateGroupChatModalProps {
  isOpen: boolean;
  employees: EmployeeOption[];
  currentEmployeeId?: string;
  onClose: () => void;
  onCreateGroup: (payload: { name: string; description?: string; memberEmployeeIds: string[] }) => Promise<void>;
}

export function CreateGroupChatModal({
  isOpen,
  employees,
  currentEmployeeId,
  onClose,
  onCreateGroup,
}: CreateGroupChatModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const filtered = employees
    .filter((e) => e.id !== currentEmployeeId)
    .filter((e) => !search.trim() || e.fullName.toLowerCase().includes(search.trim().toLowerCase()));

  const toggleMember = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      setSubmitting(true);
      await onCreateGroup({ name: name.trim(), description: description.trim() || undefined, memberEmployeeIds: selectedIds });
      setName('');
      setDescription('');
      setSelectedIds([]);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Create Group Conversation</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Group Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sales Strategy Squad"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
              autoFocus
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Purpose of this group..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Add Participants ({selectedIds.length} selected)
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter employees..."
              className="w-full px-3 py-1.5 mb-2 border border-slate-200 rounded-lg text-xs"
            />
            <div className="max-h-40 overflow-y-auto border border-slate-100 rounded-xl p-1.5 space-y-1">
              {filtered.map((emp) => (
                <label
                  key={emp.id}
                  className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(emp.id)}
                    onChange={() => toggleMember(emp.id)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span className="font-medium text-slate-800">{emp.fullName}</span>
                  <span className="text-[10px] text-slate-400 ml-auto">{emp.designation}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl border border-slate-200 text-slate-600 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ShareTaskModalProps {
  isOpen: boolean;
  tasks: Task[];
  onClose: () => void;
  onShareTask: (task: Task) => void;
}

export function ShareTaskModal({ isOpen, tasks, onClose, onShareTask }: ShareTaskModalProps) {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const filtered = tasks.filter(
    (t) =>
      !search.trim() ||
      t.title.toLowerCase().includes(search.trim().toLowerCase()) ||
      t.taskCode.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Share Existing Task</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 space-y-3 text-xs">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title or code..."
            className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            autoFocus
          />
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="py-6 text-center text-slate-400">No tasks available.</div>
            ) : (
              filtered.map((t) => (
                <button
                  key={t._id}
                  type="button"
                  onClick={() => {
                    onShareTask(t);
                    onClose();
                  }}
                  className="w-full py-2.5 px-2 text-left hover:bg-blue-50/50 rounded-lg flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{t.title}</div>
                    <div className="text-[11px] text-slate-500">{t.taskCode} • Due {t.dueDate}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold shrink-0">
                    {t.status}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
