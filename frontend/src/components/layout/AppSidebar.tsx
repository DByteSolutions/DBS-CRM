'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Layers,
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
          className="fixed inset-0 bg-navy-950/80 backdrop-blur-sm z-40 lg:hidden transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col bg-navy-950 border-r border-navy-800/80 text-white transition-all duration-300 ease-in-out',
          // Desktop sizing
          isCollapsed ? 'lg:w-20' : 'lg:w-[280px]',
          // Mobile responsive position
          isMobileOpen
            ? 'translate-x-0 w-72'
            : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Sidebar Header / Brand Logo */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-navy-800/80 bg-navy-900/50">
          <Link
            href="/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-3 overflow-hidden group"
          >
            <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-indigo-900/40 group-hover:scale-105 transition-transform">
              <Layers className="w-5 h-5 text-white" />
            </div>

            {(!isCollapsed || isMobileOpen) && (
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-sm tracking-tight text-white leading-tight">
                  Dream Byte
                </span>
                <span className="text-[11px] font-medium text-slate-400 tracking-wider uppercase">
                  Solutions CRM
                </span>
              </div>
            )}
          </Link>

          {/* Mobile Close Button */}
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800 transition-colors"
            aria-label="Close mobile navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Item Tree */}
        <SidebarNavigation
          isCollapsed={isCollapsed && !isMobileOpen}
          onNavigate={onCloseMobile}
        />

        {/* Sidebar Footer — User & Controls */}
        <div className="p-3 border-t border-navy-800/80 bg-navy-900/40">
          {(!isCollapsed || isMobileOpen) ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-2 rounded-lg bg-navy-800/50 border border-navy-700/50">
                <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center font-bold text-xs text-white flex-shrink-0">
                  {displayName.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{displayName}</div>
                  <div className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-indigo-400 inline" />
                    {displayRole}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="flex items-center gap-1.5 text-slate-300 hover:text-white disabled:opacity-50 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded px-1 py-0.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isLoggingOut ? 'Signing out...' : 'Log out'}</span>
                </button>

                <button
                  onClick={onToggleCollapse}
                  className="hidden lg:flex items-center justify-center p-1.5 rounded text-slate-400 hover:text-white hover:bg-navy-800 transition-colors"
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div
                className="w-9 h-9 rounded-full bg-indigo-600 flex items-center justify-center font-bold text-xs text-white"
                title={`${displayName} (${displayRole})`}
              >
                {displayName.charAt(0)}
              </div>
              <button
                onClick={onToggleCollapse}
                className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-navy-800 transition-colors"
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
