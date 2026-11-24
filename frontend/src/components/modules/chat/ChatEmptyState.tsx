'use client';

/**
 * Dream Byte Solutions — Chat Empty State View
 * Phase 2 — Step 2.10 Complete Internal Chat Frontend UI
 */

import React from 'react';
import {
  MessageSquare,
  Users,
  Plus,
  ShieldCheck,
  Send,
} from 'lucide-react';

interface ChatEmptyStateProps {
  onStartDirectMessage: () => void;
  onCreateGroup: () => void;
}

export function ChatEmptyState({
  onStartDirectMessage,
  onCreateGroup,
}: ChatEmptyStateProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/50">
      <div className="w-16 h-16 rounded-3xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-4 shadow-xs">
        <MessageSquare className="w-8 h-8" />
      </div>

      <h3 className="text-base font-bold text-slate-900">
        Internal Chat Workspace
      </h3>
      <p className="text-xs text-slate-500 max-w-sm mt-1 mb-6 leading-relaxed">
        Select a conversation from the left sidebar to read messages, or start a new direct discussion with any colleague.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onStartDirectMessage}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Direct Message</span>
        </button>

        <button
          type="button"
          onClick={onCreateGroup}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-2xs transition-colors"
        >
          <Users className="w-3.5 h-3.5 text-slate-500" />
          <span>Create Group</span>
        </button>
      </div>

      <div className="mt-8 flex items-center gap-1.5 text-[11px] text-slate-400">
        <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
        <span>End-to-end access restricted by conversation membership (ReBAC)</span>
      </div>
    </div>
  );
}
