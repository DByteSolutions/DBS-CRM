'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useChat } from '@/context/ChatContext';
import { ConversationSidebar } from '@/components/modules/chat/ConversationSidebar';
import { ChatConversationView } from '@/components/modules/chat/ChatConversationView';
import { ChatEmptyState } from '@/components/modules/chat/ChatEmptyState';
import { NewDirectMessageModal } from '@/components/modules/chat/NewDirectMessageModal';
import { CreateGroupModal } from '@/components/modules/chat/CreateGroupModal';

function ChatContent() {
  const searchParams = useSearchParams();
  const {
    activeConversation,
    selectConversation,
    openOrCreateDirectConversation,
    openOrCreateTeamConversation,
    openOrCreateProjectConversation,
  } = useChat();

  const [isNewDmOpen, setIsNewDmOpen] = useState(false);
  const [isNewGroupOpen, setIsNewGroupOpen] = useState(false);

  // Handle URL shortcut parameters: ?recipient=emp-xxx | ?project=prj-xxx | ?team=team-xxx
  useEffect(() => {
    const recipientId = searchParams.get('recipient');
    const projectId = searchParams.get('project');
    const teamId = searchParams.get('team');

    if (recipientId) {
      openOrCreateDirectConversation(recipientId);
    } else if (projectId) {
      openOrCreateProjectConversation(projectId);
    } else if (teamId) {
      openOrCreateTeamConversation(teamId);
    }
  }, [
    searchParams,
    openOrCreateDirectConversation,
    openOrCreateTeamConversation,
    openOrCreateProjectConversation,
  ]);

  return (
    <div className="flex h-[calc(100vh-6.5rem)] min-h-[550px] w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Sidebar: Always visible on desktop, hidden on mobile if conversation is open */}
      <div
        className={`h-full w-full sm:w-80 lg:w-88 flex-shrink-0 ${
          activeConversation ? 'hidden sm:block' : 'block'
        }`}
      >
        <ConversationSidebar
          onOpenNewDm={() => setIsNewDmOpen(true)}
          onOpenNewGroup={() => setIsNewGroupOpen(true)}
        />
      </div>

      {/* Main Conversation or Empty State */}
      <div
        className={`h-full flex-1 overflow-hidden ${
          !activeConversation ? 'hidden sm:flex' : 'flex'
        }`}
      >
        {activeConversation ? (
          <ChatConversationView
            conversation={activeConversation}
            onBackMobile={() => selectConversation(null)}
          />
        ) : (
          <ChatEmptyState
            onStartDirectMessage={() => setIsNewDmOpen(true)}
            onCreateGroup={() => setIsNewGroupOpen(true)}
          />
        )}
      </div>

      {/* Workspace Modals */}
      <NewDirectMessageModal isOpen={isNewDmOpen} onClose={() => setIsNewDmOpen(false)} />
      <CreateGroupModal isOpen={isNewGroupOpen} onClose={() => setIsNewGroupOpen(false)} />
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-6.5rem)] items-center justify-center rounded-xl border border-slate-200 bg-white">
          <div className="text-center text-xs text-slate-500">Loading Chat Workspace...</div>
        </div>
      }
    >
      <ChatContent />
    </Suspense>
  );
}
