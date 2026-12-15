'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  X,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { SidebarNavigation } from './SidebarNavigation';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';

interface AppSidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AppSidebar({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}: AppSidebarProps) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const displayName = user?.employee.fullName ?? 'Authenticated User';
  const displayRole = user?.primaryRole ?? 'EMPLOYEE';

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      router.replace('/login');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Floating Light Glassmorphic Sidebar */}
      <aside
        className={cn(
          'fixed z-50 flex flex-col crm-floating-sidebar text-[#202844] transition-all duration-300 ease-in-out overflow-hidden',
          // Desktop floating geometry
          'lg:top-3.5 lg:bottom-3.5 lg:left-3.5 lg:rounded-[22px]',
          isCollapsed ? 'lg:w-[72px]' : 'lg:w-[258px]',
          // Mobile slide-out drawer - full height on mobile
          'inset-y-0 left-0',
          isMobileOpen
            ? 'translate-x-0 w-80 max-w-[85vw] rounded-r-2xl'
            : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Sidebar Header / Brand Logo */}
        <div
          className={cn(
            'h-16 flex items-center justify-between border-b border-[#E6E9F5]/80 shrink-0',
            isCollapsed ? 'lg:px-2 px-4' : 'px-4'
          )}
        >
          <Link
            href="/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 overflow-hidden group"
          >
            <div
              className={cn(
                'rounded-xl bg-[#0B0E1E] border border-[#1E2547] shadow-xs flex items-center justify-center flex-shrink-0 overflow-hidden p-1 group-hover:scale-105 transition-transform',
                isCollapsed && !isMobileOpen ? 'w-8 h-8' : 'w-[42px] h-[42px]'
              )}
            >
              <Image
                src="/images/dream-byte-owl-logo.png"
                alt="Dream Byte Solutions logo"
                width={42}
                height={42}
                className="w-full h-full object-contain"
                priority
              />
            </div>

            {(!isCollapsed || isMobileOpen) && (
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-[14px] tracking-tight text-[#202844] leading-tight">
                  Dream Byte
                </span>
                <span className="text-[10px] font-semibold text-[#64718A] tracking-wider uppercase">
                  SOLUTIONS CRM
                </span>
              </div>
            )}
          </Link>

          {/* Mobile Close Button */}
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] transition-colors"
            aria-label="Close mobile navigation"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Desktop Collapse / Expand Button (Always available at top) */}
          <button
            type="button"
            onClick={onToggleCollapse}
            className={cn(
              'hidden lg:flex items-center justify-center rounded-lg text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] transition-colors cursor-pointer shrink-0',
              isCollapsed ? 'p-1' : 'p-1.5'
            )}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Grouped Navigation Tree */}
        <SidebarNavigation
          isCollapsed={isCollapsed && !isMobileOpen}
          onNavigate={onCloseMobile}
        />

        {/* Sidebar Footer — User & Controls */}
        <div className="p-3 border-t border-[#E6E9F5]/80 bg-white/55 shrink-0">
          {!isCollapsed || isMobileOpen ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/85 border border-[#E6E9F5] shadow-2xs">
                <div className="w-8 h-8 rounded-full crm-active-gradient flex items-center justify-center font-bold text-xs text-white flex-shrink-0">
                  {displayName.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-[#202844] truncate">{displayName}</div>
                  <div className="text-[10px] text-[#64718A] truncate flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-[#4655F5] inline shrink-0" />
                    {displayRole === 'SUPER_ADMIN' ? 'Super Admin' : displayRole}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-[#64718A] hover:text-[#DC526A] hover:bg-rose-50/70 disabled:opacity-50 transition-colors rounded-lg py-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isLoggingOut ? 'Signing out...' : 'Log out'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-full crm-active-gradient flex items-center justify-center font-bold text-xs text-white"
                title={`${displayName} (${displayRole})`}
              >
                {displayName.charAt(0)}
              </div>
              <button
                onClick={onToggleCollapse}
                className="p-1.5 rounded-lg text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] transition-colors cursor-pointer"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
