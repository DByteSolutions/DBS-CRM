'use client';

import React, { Suspense } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { InternalChatWorkspace } from '@/components/modules/chat/InternalChatWorkspace';

export default function ChatPage() {
  return (
    <PageContainer>
      <Suspense
        fallback={
          <div className="flex h-[calc(100vh-8rem)] items-center justify-center rounded-xl border border-slate-200 bg-white text-xs text-slate-500">
            Loading Internal Chat...
          </div>
        }
      >
        <InternalChatWorkspace />
      </Suspense>
    </PageContainer>
  );
}
