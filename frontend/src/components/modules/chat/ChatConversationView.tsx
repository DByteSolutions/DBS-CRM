'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useChat } from '@/context/ChatContext';
import { useTeam } from '@/context/TeamContext';
import { useProjects } from '@/context/ProjectContext';
import { ChatConversation, ChatMessage } from '@/types/chat';
import { getConversationDisplayName, groupMessagesByDate } from '@/lib/chatSelectors';
import { ChatMessageBubble } from './ChatMessageBubble';
import { ChatMessageComposer } from './ChatMessageComposer';
import { ConversationDetailsPanel } from './ConversationDetailsPanel';

interface ChatConversationViewProps {
  conversation: ChatConversation;
  onBackMobile?: () => void;
}

export const ChatConversationView: React.FC<ChatConversationViewProps> = ({
  conversation,
  onBackMobile,
}) => {
  const { currentActor, activeMessages } = useChat();
  const { employees, teams } = useTeam();
  const { projects } = useProjects();

  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const displayName = getConversationDisplayName(conversation, currentActor.id);

  // Direct recipient counterpart
  const counterpartId = useMemo(() => {
    if (conversation.type !== 'DIRECT') return null;
    return conversation.memberIds.find((id) => id !== currentActor.id) || currentActor.id;
  }, [conversation, currentActor.id]);

  const counterpartEmployee = useMemo(() => {
    if (!counterpartId) return null;
    return employees.find((e) => e.id === counterpartId);
  }, [counterpartId, employees]);

  // Linked entities
  const linkedProject = conversation.projectId
    ? projects.find((p) => p.id === conversation.projectId)
    : null;
  const linkedTeam = conversation.teamId
    ? teams.find((t) => t.id === conversation.teamId)
    : null;

  // Auto-scroll on new messages or conversation switch
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, conversation.id]);

  // Filter messages if search is active
  const filteredMessages = useMemo(() => {
    if (!isSearchOpen || !inChatSearchQuery.trim()) {
      return activeMessages;
    }
    const q = inChatSearchQuery.toLowerCase();
    return activeMessages.filter(
      (m: ChatMessage) =>
        m.content.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q) ||
        m.attachments?.some((a) => a.fileName.toLowerCase().includes(q))
    );
  }, [activeMessages, isSearchOpen, inChatSearchQuery]);

  // Group messages chronologically by date
  const groupedDates = useMemo(() => {
    return groupMessagesByDate(filteredMessages);
  }, [filteredMessages]);

  return (
    <div className="flex h-full flex-1 overflow-hidden bg-slate-50">
      {/* Main Chat Column */}
      <div className="flex h-full flex-1 flex-col overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Back Button */}
            {onBackMobile && (
              <button
                type="button"
                onClick={onBackMobile}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 sm:hidden"
                title="Back to conversations"
              >
                ←
              </button>
            )}

            {/* Avatar */}
            <div className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
              {displayName.charAt(0)}
              {conversation.type === 'DIRECT' && (
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
              )}
            </div>

            {/* Title & Info */}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-bold text-slate-900">{displayName}</h2>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  {conversation.type}
                </span>
                {linkedProject && (
                  <Link
                    href={`/projects/${linkedProject.id}`}
                    className="hidden text-[11px] font-medium text-indigo-600 hover:underline md:inline"
                  >
                    📁 {linkedProject.name}
                  </Link>
                )}
                {linkedTeam && (
                  <span className="hidden text-[11px] text-slate-500 md:inline">
                    👥 {linkedTeam.name}
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-500">
                {conversation.type === 'DIRECT'
                  ? counterpartEmployee?.designation || 'Active now'
                  : `${conversation.members.length} members`}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5">
            {/* Search messages toggle */}
            <button
              type="button"
              onClick={() => setIsSearchOpen((prev) => !prev)}
              className={`rounded-lg p-2 transition ${
                isSearchOpen ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Search in messages"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </button>

            {/* Details panel toggle */}
            <button
              type="button"
              onClick={() => setIsDetailsOpen((prev) => !prev)}
              className={`rounded-lg p-2 transition ${
                isDetailsOpen ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="Conversation details"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Search Bar in Conversation */}
        {isSearchOpen && (
          <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-4 py-2">
            <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={inChatSearchQuery}
              onChange={(e) => setInChatSearchQuery(e.target.value)}
              placeholder="Search messages in this conversation..."
              className="flex-1 text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
              autoFocus
            />
            {inChatSearchQuery && (
              <button
                type="button"
                onClick={() => setInChatSearchQuery('')}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen(false);
                setInChatSearchQuery('');
              }}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              ✕
            </button>
          </div>
        )}

        {/* Message Thread List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {filteredMessages.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-xs text-slate-500">
                {isSearchOpen ? 'No messages matched your search query.' : 'No messages yet. Send a message to start the conversation!'}
              </p>
            </div>
          ) : (
            groupedDates.map((group) => (
              <div key={group.dateLabel} className="space-y-3">
                {/* Date Divider */}
                <div className="relative flex items-center justify-center my-3">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <span className="relative rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500 shadow-xs">
                    {group.dateLabel}
                  </span>
                </div>

                {/* Messages in this date */}
                {group.messages.map((msg) => {
                  const isOwn = msg.senderId === currentActor.id;
                  return (
                    <ChatMessageBubble
                      key={msg.id}
                      message={msg}
                      isOwn={isOwn}
                      showSenderHeader={conversation.type !== 'DIRECT' && !isOwn}
                    />
                  );
                })}
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Composer Docked at Bottom */}
        <ChatMessageComposer conversationId={conversation.id} />
      </div>

      {/* Right Details Panel */}
      {isDetailsOpen && (
        <ConversationDetailsPanel
          conversation={conversation}
          onClose={() => setIsDetailsOpen(false)}
        />
      )}
    </div>
  );
};
