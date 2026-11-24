'use client';

import React, { useState, useMemo } from 'react';
import { useTeam } from '@/context/TeamContext';
import { useChat } from '@/context/ChatContext';

interface ConversationMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversationId: string;
  currentMemberIds: string[];
}

export const ConversationMembersModal: React.FC<ConversationMembersModalProps> = ({
  isOpen,
  onClose,
  conversationId,
  currentMemberIds,
}) => {
  const { employees } = useTeam();
  const { addMemberToConversation } = useChat();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const eligibleColleagues = useMemo(() => {
    return employees
      .filter((emp) => !currentMemberIds.includes(emp.id) && emp.status !== 'On Leave')
      .filter((emp) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          emp.fullName.toLowerCase().includes(q) ||
          emp.department.toLowerCase().includes(q) ||
          emp.designation.toLowerCase().includes(q)
        );
      });
  }, [employees, currentMemberIds, searchQuery]);

  if (!isOpen) return null;

  const toggleSelect = (empId: string) => {
    setSelectedIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const handleAdd = () => {
    if (selectedIds.length === 0) return;
    for (const empId of selectedIds) {
      addMemberToConversation(conversationId, empId);
    }
    setSelectedIds([]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Add Members</h2>
            <p className="text-xs text-slate-500">Add colleagues to this conversation</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-slate-200 p-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search colleagues to add..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            autoFocus
          />
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {eligibleColleagues.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {searchQuery ? 'No matching colleagues found.' : 'All active colleagues are already members.'}
            </div>
          ) : (
            eligibleColleagues.map((emp) => {
              const isSelected = selectedIds.includes(emp.id);
              return (
                <div
                  key={emp.id}
                  onClick={() => toggleSelect(emp.id)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg p-2.5 text-xs transition ${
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

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
          <span className="text-xs text-slate-500">{selectedIds.length} selected</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAdd}
              disabled={selectedIds.length === 0}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Add Selected
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
