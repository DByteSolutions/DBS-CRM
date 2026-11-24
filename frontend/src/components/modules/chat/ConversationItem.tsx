'use client';

/**
 * Dream Byte Solutions — Conversation List Item
 * Phase 2 — Step 2.10 Complete Internal Chat Frontend UI
 */

import React from 'react';
import {
  MessageSquare,
  Users,
  Briefcase,
  Layers,
  FolderKanban,
} from 'lucide-react';
import { ChatConversation, ChatConversationType } from '@/types/chat';
import { useChat } from '@/context/ChatContext';
import {
  getConversationDisplayName,
  formatConversationTime,
} from '@/lib/chatSelectors';

interface ConversationItemProps {
  conversation: ChatConversation;
  isActive: boolean;
  onSelect: () => void;
}

export function ConversationItem({
  conversation,
  isActive,
  onSelect,
}: ConversationItemProps) {
  const { currentActor, getUnreadCountForConversation } = useChat();

  const displayName = getConversationDisplayName(conversation, currentActor.id);
  const unreadCount = getUnreadCountForConversation(conversation.id);

  const getConversationIcon = (type: ChatConversationType) => {
    switch (type) {
      case 'DIRECT':
        return <MessageSquare className="w-3.5 h-3.5" />;
      case 'GROUP':
        return <Users className="w-3.5 h-3.5" />;
      case 'TEAM':
        return <Layers className="w-3.5 h-3.5" />;
      case 'PROJECT':
        return <FolderKanban className="w-3.5 h-3.5" />;
    }
  };

  const getIconBg = (type: ChatConversationType) => {
    switch (type) {
      case 'DIRECT':
        return 'bg-indigo-50 text-indigo-700 border-indigo-100';
      case 'GROUP':
        return 'bg-purple-50 text-purple-700 border-purple-100';
      case 'TEAM':
        return 'bg-blue-50 text-blue-700 border-blue-100';
      case 'PROJECT':
        return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    }
  };

  return (
    <div
      onClick={onSelect}
      className={`p-3 rounded-xl cursor-pointer transition-all flex items-start gap-3 select-none relative ${
        isActive
          ? 'bg-indigo-50/80 border border-indigo-200 shadow-2xs'
          : 'hover:bg-slate-50 border border-transparent'
      }`}
    >
      {/* Avatar / Channel Icon */}
      <div
        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 border ${getIconBg(
          conversation.type
        )}`}
      >
        {conversation.type === 'DIRECT' ? (
          displayName.charAt(0)
        ) : (
          getConversationIcon(conversation.type)
        )}
      </div>

      {/* Content preview */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1 mb-0.5">
          <span
            className={`text-xs font-bold truncate ${
              unreadCount > 0 ? 'text-slate-900 font-extrabold' : 'text-slate-800'
            }`}
          >
            {displayName}
          </span>
          <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
            {formatConversationTime(conversation.lastMessageAt)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p
            className={`text-xs truncate ${
              unreadCount > 0
                ? 'text-slate-800 font-semibold'
                : 'text-slate-500'
            }`}
          >
            {conversation.lastMessagePreview || 'No messages yet'}
          </p>

          {/* Unread badge */}
          {unreadCount > 0 && (
            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-bold shrink-0">
              {unreadCount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
