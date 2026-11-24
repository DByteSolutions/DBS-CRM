'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useChat } from '@/context/ChatContext';
import { ConversationSidebar } from '@/components/modules/chat/ConversationSidebar';
import { ChatConversationView } from '@/components/modules/chat/ChatConversationView';
import { NewDirectMessageModal } from '@/components/modules/chat/NewDirectMessageModal';
import { CreateGroupModal } from '@/components/modules/chat/CreateGroupModal';

interface ChatConversationPageProps {
  params: { conversationId: string };
}

export default function ChatConversationPage({ params }: ChatConversationPageProps) {
  const { conversationId } = params;
  const router = useRouter();
  const {
    conversations,
    activeConversation,
    selectConversation,
    isAuthorizedForConversation,
    currentActor,
  } = useChat();

  const [hasCheckedAuth, setHasCheckedAuth] = useState(false);
  const [isNewDmOpen, setIsNewDmOpen] = useState(false);
  const [isNewGroupOpen, setIsNewGroupOpen] = useState(false);

  // Check ReBAC membership authorization
  const isAuthorized = useMemo(() => {
    return isAuthorizedForConversation(conversationId);
  }, [conversationId, isAuthorizedForConversation]);

  // Find target conversation
  const targetConv = useMemo(() => {
    return conversations.find((c) => c.id === conversationId);
  }, [conversations, conversationId]);

  useEffect(() => {
    if (isAuthorized) {
      selectConversation(conversationId);
    }
    setHasCheckedAuth(true);
  }, [conversationId, isAuthorized, selectConversation]);

  // Loading state while checking
  if (!hasCheckedAuth) {
    return (
      <div className="flex h-[calc(100vh-6.5rem)] items-center justify-center rounded-xl border border-slate-200 bg-white">
        <div className="text-center text-xs text-slate-500">Checking conversation access...</div>
      </div>
    );
  }

  // Access Denied / Not Found state (Protects confidential chat details from non-members)
  if (!isAuthorized || !targetConv) {
    return (
      <div className="flex h-[calc(100vh-6.5rem)] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-2xl text-rose-600 mb-4">
          🔒
        </div>
        <h2 className="text-base font-bold text-slate-900">Access Restricted</h2>
        <p className="mt-1.5 max-w-md text-xs text-slate-600 leading-relaxed">
          You are not a member of this conversation, or the conversation may have been deleted.
          Under company privacy policy (ReBAC), internal conversations are restricted to active participants only.
        </p>
        <div className="mt-2 text-[11px] text-slate-400">
          Signed in as: <span className="font-semibold text-slate-600">{currentActor.name}</span> ({currentActor.role})
        </div>
        <div className="mt-5 flex gap-3">
          <Link
            href="/chat"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-indigo-700"
          >
            Back to All Conversations
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-6.5rem)] min-h-[550px] w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Sidebar (hidden on mobile when viewing chat) */}
      <div className="hidden h-full sm:block sm:w-80 lg:w-88 flex-shrink-0">
        <ConversationSidebar
          onSelectConversation={(id) => router.push(`/chat/${id}`)}
          onOpenNewDm={() => setIsNewDmOpen(true)}
          onOpenNewGroup={() => setIsNewGroupOpen(true)}
        />
      </div>

      {/* Main Conversation View */}
      <div className="h-full flex-1 overflow-hidden flex">
        <ChatConversationView
          conversation={activeConversation || targetConv}
          onBackMobile={() => router.push('/chat')}
        />
      </div>

      <NewDirectMessageModal isOpen={isNewDmOpen} onClose={() => setIsNewDmOpen(false)} />
      <CreateGroupModal isOpen={isNewGroupOpen} onClose={() => setIsNewGroupOpen(false)} />
    </div>
  );
}
