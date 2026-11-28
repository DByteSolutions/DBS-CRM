'use client';

import React, { useState } from 'react';
import { AppSidebar } from './AppSidebar';
import { TopHeader } from './TopHeader';
import { cn } from '@/lib/utils';
import { RolePreviewProvider } from '@/context/RolePreviewContext';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <RolePreviewProvider>
      <div className="min-h-screen bg-surface-light flex flex-col font-sans">
        {/* Responsive Sidebar (Desktop persistent + Mobile drawer) */}
        <AppSidebar
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
          isMobileOpen={isMobileOpen}
          onCloseMobile={() => setIsMobileOpen(false)}
        />

        {/* Content Area offset by Sidebar */}
        <div
          className={cn(
            'flex-1 flex flex-col transition-all duration-300 ease-in-out min-w-0',
            isCollapsed ? 'lg:pl-20' : 'lg:pl-[280px]'
          )}
        >
          {/* Top Sticky Header */}
          <TopHeader onOpenMobile={() => setIsMobileOpen(true)} />

          {/* Main Page Content */}
          <main className="flex-1 w-full overflow-x-hidden">
            {children}
          </main>
        </div>
      </div>
    </RolePreviewProvider>
  );
}
