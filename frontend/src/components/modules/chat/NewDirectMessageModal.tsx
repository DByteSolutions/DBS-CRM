'use client';

import React, { useState, useMemo } from 'react';
import { useTeam } from '@/context/TeamContext';
import { useChat } from '@/context/ChatContext';

interface NewDirectMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NewDirectMessageModal: React.FC<NewDirectMessageModalProps> = ({ isOpen, onClose }) => {
  const { employees } = useTeam();
  const { currentActor, openOrCreateDirectConversation } = useChat();
  const [searchQuery, setSearchQuery] = useState('');

  const eligibleColleagues = useMemo(() => {
    return employees
      .filter((emp) => emp.id !== currentActor.id && emp.status !== 'On Leave')
      .filter((emp) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          emp.fullName.toLowerCase().includes(q) ||
          emp.department.toLowerCase().includes(q) ||
          emp.designation.toLowerCase().includes(q) ||
          emp.workEmail.toLowerCase().includes(q)
        );
      });
  }, [employees, currentActor.id, searchQuery]);

  if (!isOpen) return null;

  const handleSelectEmployee = (empId: string) => {
    openOrCreateDirectConversation(empId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">New Direct Message</h2>
            <p className="text-xs text-slate-500">Select a colleague to start a private conversation</p>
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
          <div className="relative">
            <svg
              className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, department, or role..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              autoFocus
            />
          </div>
        </div>

        {/* Employee List */}
        <div className="flex-1 overflow-y-auto p-2">
          {eligibleColleagues.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No colleagues found matching &quot;{searchQuery}&quot;
            </div>
          ) : (
            eligibleColleagues.map((emp) => (
              <button
                key={emp.id}
                type="button"
                onClick={() => handleSelectEmployee(emp.id)}
                className="flex w-full items-center gap-3 rounded-lg p-2.5 text-left transition hover:bg-slate-50"
              >
                <div className="relative flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                  {emp.fullName.charAt(0)}
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="truncate text-sm font-medium text-slate-900">{emp.fullName}</p>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {emp.department}
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-500">{emp.designation}</p>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 px-5 py-3 text-right">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
