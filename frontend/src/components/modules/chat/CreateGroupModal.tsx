'use client';

import React, { useState, useMemo } from 'react';
import { useTeam } from '@/context/TeamContext';
import { useChat } from '@/context/ChatContext';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({ isOpen, onClose }) => {
  const { employees } = useTeam();
  const { currentActor, createGroupConversation } = useChat();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const availableColleagues = useMemo(() => {
    return employees
      .filter((emp) => emp.id !== currentActor.id && emp.status !== 'On Leave')
      .filter((emp) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          emp.fullName.toLowerCase().includes(q) ||
          emp.department.toLowerCase().includes(q) ||
          emp.designation.toLowerCase().includes(q)
        );
      });
  }, [employees, currentActor.id, searchQuery]);

  if (!isOpen) return null;

  const toggleSelect = (empId: string) => {
    setSelectedIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Please provide a group name.');
      return;
    }

    if (selectedIds.length === 0) {
      setErrorMessage('Please select at least one colleague to add to the group.');
      return;
    }

    createGroupConversation({
      name: trimmedName,
      description: description.trim() || undefined,
      participantIds: selectedIds,
    });

    setName('');
    setDescription('');
    setSelectedIds([]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Create New Group</h2>
            <p className="text-xs text-slate-500">Collaborate with multiple team members in a shared channel</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="space-y-3.5 overflow-y-auto p-5">
            {errorMessage && (
              <div className="rounded-lg bg-rose-50 p-2.5 text-xs font-medium text-rose-700">
                {errorMessage}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Group Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Marketing Campaign Sync, Client Onboarding"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Description (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief purpose of this group conversation..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">
                  Select Members <span className="text-rose-500">*</span>
                </label>
                <span className="text-xs text-slate-500">
                  {selectedIds.length} selected (You are automatically Group Admin)
                </span>
              </div>

              {/* Colleague filter */}
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search colleagues to add..."
                className="mb-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />

              <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 p-2 space-y-1">
                {availableColleagues.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">No matching colleagues found</p>
                ) : (
                  availableColleagues.map((emp) => {
                    const isSelected = selectedIds.includes(emp.id);
                    return (
                      <div
                        key={emp.id}
                        onClick={() => toggleSelect(emp.id)}
                        className={`flex cursor-pointer items-center justify-between rounded-lg p-2 text-xs transition ${
                          isSelected ? 'bg-indigo-50 text-indigo-900' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div>
                            <p className="font-medium text-slate-900">{emp.fullName}</p>
                            <p className="text-[11px] text-slate-500">{emp.designation} · {emp.department}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 shadow-sm"
            >
              Create Group
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
