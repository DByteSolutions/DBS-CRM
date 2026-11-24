'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useChat } from '@/context/ChatContext';
import { useTeam } from '@/context/TeamContext';
import { useProjects } from '@/context/ProjectContext';
import { ChatConversation } from '@/types/chat';
import { getConversationDisplayName } from '@/lib/chatSelectors';
import { ConversationMembersModal } from './ConversationMembersModal';

interface ConversationDetailsPanelProps {
  conversation: ChatConversation;
  onClose: () => void;
}

export const ConversationDetailsPanel: React.FC<ConversationDetailsPanelProps> = ({
  conversation,
  onClose,
}) => {
  const { currentActor, activeMessages, canManageConversation, removeMemberFromConversation } = useChat();
  const { employees, teams } = useTeam();
  const { projects } = useProjects();
  const [isAddMembersOpen, setIsAddMembersOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'members' | 'files'>('members');

  const displayName = getConversationDisplayName(conversation, currentActor.id);
  const isActorAdmin = canManageConversation(conversation);

  // Extract all attachments across messages in this conversation
  const sharedFiles = useMemo(() => {
    return activeMessages.flatMap((m) =>
      (m.attachments || []).map((att) => ({
        ...att,
        senderName: m.senderName,
        sentAt: m.createdAt,
      }))
    );
  }, [activeMessages]);

  // Associated project/team metadata
  const linkedProject = conversation.projectId
    ? projects.find((p) => p.id === conversation.projectId)
    : null;
  const linkedTeam = conversation.teamId
    ? teams.find((t) => t.id === conversation.teamId)
    : null;

  const handleRemoveMember = (employeeId: string, memberName: string) => {
    if (confirm(`Are you sure you want to remove ${memberName} from this conversation?`)) {
      removeMemberFromConversation(conversation.id, employeeId);
    }
  };

  return (
    <div className="flex h-full w-80 flex-shrink-0 flex-col border-l border-slate-200 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
        <h3 className="text-sm font-semibold text-slate-900">Conversation Details</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          title="Close details"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Overview Header */}
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-lg font-bold text-indigo-700 shadow-sm">
            {displayName.charAt(0)}
          </div>
          <h4 className="mt-2 text-sm font-semibold text-slate-900">{displayName}</h4>
          <span className="inline-block mt-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 uppercase">
            {conversation.type} Conversation
          </span>
          {conversation.description && (
            <p className="mt-2 text-xs text-slate-500 leading-relaxed">{conversation.description}</p>
          )}
        </div>

        {/* Linked CRM Entities */}
        {(linkedProject || linkedTeam) && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
            <span className="font-semibold text-slate-700">Linked CRM Entity</span>
            {linkedProject && (
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Project: {linkedProject.name}</span>
                <Link
                  href={`/projects/${linkedProject.id}`}
                  className="font-medium text-indigo-600 hover:text-indigo-800"
                >
                  View Project →
                </Link>
              </div>
            )}
            {linkedTeam && (
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Team: {linkedTeam.name}</span>
                <span className="text-[11px] text-slate-400">{linkedTeam.department}</span>
              </div>
            )}
          </div>
        )}

        {/* Tabs: Members vs Files */}
        <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`flex-1 rounded-md py-1.5 text-center transition ${
              activeTab === 'members'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Members ({conversation.members.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('files')}
            className={`flex-1 rounded-md py-1.5 text-center transition ${
              activeTab === 'files'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Files ({sharedFiles.length})
          </button>
        </div>

        {/* Tab 1: Members */}
        {activeTab === 'members' && (
          <div className="space-y-3">
            {conversation.type !== 'DIRECT' && isActorAdmin && (
              <button
                type="button"
                onClick={() => setIsAddMembersOpen(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/50 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                <span>+ Add Members</span>
              </button>
            )}

            <div className="space-y-2">
              {conversation.members.map((member) => {
                const emp = employees.find((e) => e.id === member.employeeId);
                const isMe = member.employeeId === currentActor.id;
                return (
                  <div
                    key={member.employeeId}
                    className="flex items-center justify-between rounded-lg border border-slate-100 p-2 text-xs transition hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-medium text-slate-700">
                        {(emp?.fullName || member.fullName).charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {emp?.fullName || member.fullName}
                          {isMe && <span className="ml-1 text-[10px] text-indigo-600">(You)</span>}
                        </p>
                        <p className="truncate text-[10px] text-slate-400">
                          {emp?.designation || member.role}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {member.role === 'ADMIN' && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-700">
                          Admin
                        </span>
                      )}
                      {conversation.type !== 'DIRECT' && isActorAdmin && !isMe && (
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveMember(member.employeeId, emp?.fullName || member.fullName)
                          }
                          className="rounded p-1 text-slate-400 hover:text-rose-600"
                          title="Remove member"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Files */}
        {activeTab === 'files' && (
          <div className="space-y-2">
            {sharedFiles.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No files shared yet.</p>
            ) : (
              sharedFiles.map((file) => (
                <a
                  key={file.id}
                  href={file.previewUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-2 text-xs transition hover:bg-slate-50"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <svg className="h-4 w-4 flex-shrink-0 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                      />
                    </svg>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{file.fileName}</p>
                      <p className="text-[10px] text-slate-400">
                        {file.formattedSize} · by {file.senderName}
                      </p>
                    </div>
                  </div>
                  <span className="text-slate-400 hover:text-indigo-600">↓</span>
                </a>
              ))
            )}
          </div>
        )}
      </div>

      {/* Add Members Modal */}
      {isAddMembersOpen && (
        <ConversationMembersModal
          isOpen={isAddMembersOpen}
          onClose={() => setIsAddMembersOpen(false)}
          conversationId={conversation.id}
          currentMemberIds={conversation.memberIds}
        />
      )}
    </div>
  );
};
