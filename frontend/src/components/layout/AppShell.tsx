'use client';

import React, { useState } from 'react';
import { AppSidebar } from './AppSidebar';
import { TopHeader } from './TopHeader';
import { cn } from '@/lib/utils';
import { RolePreviewProvider } from '@/context/RolePreviewContext';
import { ChatNotificationToast } from '@/components/notifications/ChatNotificationToast';
import { NotificationToast } from '@/components/notifications/NotificationToast';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <RolePreviewProvider>
      <div className="min-h-screen flex flex-col font-sans text-[#202844] dark:text-[#F8FAFC]">
        {/* Floating Light Sidebar (Desktop persistent + Mobile drawer) */}
        <AppSidebar
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
          isMobileOpen={isMobileOpen}
          onCloseMobile={() => setIsMobileOpen(false)}
        />

        {/* Content Area offset by Floating Sidebar */}
        <div
          className={cn(
            'flex-1 flex flex-col transition-all duration-300 ease-in-out min-w-0',
            isCollapsed ? 'lg:pl-[96px]' : 'lg:pl-[282px]',
            'pl-0' // No padding on mobile
          )}
        >
          {/* Floating Top Header */}
          <TopHeader onOpenMobile={() => setIsMobileOpen(true)} />

          {/* Main Page Content */}
          <main className="flex-1 w-full overflow-x-hidden">
            {children}
          </main>
        </div>
      </div>

      {/* Notification Toasts - appear on all pages */}
      <NotificationToast />
      <ChatNotificationToast />
    </RolePreviewProvider>
  );
}
