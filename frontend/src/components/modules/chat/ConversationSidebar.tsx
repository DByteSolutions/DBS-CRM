'use client';

import React, { useMemo } from 'react';
import { useChat } from '@/context/ChatContext';
import { ChatFilterCategory } from '@/types/chat';
import { getConversationDisplayName } from '@/lib/chatSelectors';
import { ConversationItem } from './ConversationItem';

interface ConversationSidebarProps {
  onSelectConversation?: (conversationId: string) => void;
  onOpenNewDm?: () => void;
  onOpenNewGroup?: () => void;
}

const CATEGORY_TABS: { label: string; value: ChatFilterCategory }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Direct', value: 'DIRECT' },
  { label: 'Group', value: 'GROUP' },
  { label: 'Team', value: 'TEAM' },
  { label: 'Project', value: 'PROJECT' },
  { label: 'Unread', value: 'UNREAD' },
];

export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
  onSelectConversation,
  onOpenNewDm,
  onOpenNewGroup,
}) => {
  const {
    conversations,
    activeConversationId,
    selectConversation,
    totalUnreadCount,
    filterCategory,
    setFilterCategory,
    searchQuery,
    setSearchQuery,
    currentActor,
    getUnreadCountForConversation,
  } = useChat();

  // Filter conversations
  const filteredConversations = useMemo(() => {
    return conversations.filter((conv) => {
      // Category filter
      if (filterCategory === 'UNREAD') {
        const unread = getUnreadCountForConversation(conv.id);
        if (unread === 0) return false;
      } else if (filterCategory !== 'ALL' && conv.type !== filterCategory) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const displayName = getConversationDisplayName(conv, currentActor.id).toLowerCase();
        const lastMsg = (conv.lastMessagePreview || '').toLowerCase();
        return displayName.includes(q) || lastMsg.includes(q);
      }

      return true;
    });
  }, [conversations, filterCategory, searchQuery, currentActor.id, getUnreadCountForConversation]);

  const handleSelect = (convId: string) => {
    selectConversation(convId);
    if (onSelectConversation) {
      onSelectConversation(convId);
    }
  };

  return (
    <div className="flex h-full w-full flex-col border-r border-slate-200 bg-white sm:w-80 lg:w-88 flex-shrink-0">
      {/* Sidebar Header */}
      <div className="border-b border-slate-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">Internal Chat</h1>
            {totalUnreadCount > 0 && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white shadow-sm">
                {totalUnreadCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenNewDm}
              className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
              title="Start a new Direct Message"
            >
              + DM
            </button>
            <button
              type="button"
              onClick={onOpenNewGroup}
              className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700 shadow-sm"
              title="Create a new Group"
            >
              + Group
            </button>
          </div>
        </div>

        {/* Search Input */}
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
            placeholder="Search conversations & chats..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Filter Category Tabs */}
        <div className="mt-3 flex gap-1 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORY_TABS.map((tab) => {
            const isSelected = filterCategory === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilterCategory(tab.value)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
                {tab.value === 'UNREAD' && totalUnreadCount > 0 && ` (${totalUnreadCount})`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {filteredConversations.length === 0 ? (
          <div className="p-8 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              💬
            </div>
            <p className="mt-2 text-xs font-medium text-slate-700">No conversations found</p>
            <p className="mt-1 text-[11px] text-slate-400">
              {searchQuery ? 'Try another search term' : 'Start a new conversation with a colleague'}
            </p>
          </div>
        ) : (
          filteredConversations.map((conv) => (
            <ConversationItem
              key={conv.id}
              conversation={conv}
              isActive={conv.id === activeConversationId}
              onSelect={() => handleSelect(conv.id)}
            />
          ))
        )}
      </div>
    </div>
  );
};
