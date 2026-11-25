'use client';

import React, { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Menu,
  Search,
  Bell,
  CheckCircle2,
  ChevronDown,
  Shield,
  LogOut,
  ShieldOff,
} from 'lucide-react';
import { Breadcrumbs } from './Breadcrumbs';
import { getPageMetadata } from '@/lib/navigation';
import { useAuth } from '@/context/AuthContext';

interface TopHeaderProps {
  onOpenMobile: () => void;
}

export function TopHeader({ onOpenMobile }: TopHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { title } = getPageMetadata(pathname);
  const { user, roleAssignments, logout, logoutAll } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [isActionBusy, setIsActionBusy] = useState(false);

  const displayName = user?.employee.fullName ?? 'Authenticated User';
  const displayDesignation = user?.employee.designation ?? '';
  const displayEmail = user?.email ?? '';
  const displayRole = user?.primaryRole ?? 'EMPLOYEE';

  const handleSignOut = async () => {
    if (isActionBusy) return;
    setIsActionBusy(true);
    try {
      await logout();
      setShowProfileMenu(false);
      router.replace('/login');
    } finally {
      setIsActionBusy(false);
    }
  };

  const handleSignOutAll = async () => {
    if (isActionBusy) return;
    setIsActionBusy(true);
    try {
      await logoutAll();
      setShowProfileMenu(false);
      router.replace('/login');
    } finally {
      setIsActionBusy(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-surface-border">
      <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Left: Mobile trigger, Breadcrumbs & Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobile}
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-navy-900 hover:bg-slate-100 transition-colors"
            aria-label="Open mobile navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex flex-col min-w-0">
            <Breadcrumbs />
            <h1 className="text-base sm:text-lg font-bold text-navy-900 truncate tracking-tight">
              {title}
            </h1>
          </div>
        </div>

        {/* Center: Global Search Bar Placeholder */}
        <div className="hidden md:flex items-center flex-1 max-w-md mx-4">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              placeholder="Search leads, clients, deals, tasks... (Phase 2)"
              className="w-full pl-9 pr-12 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-500 placeholder-slate-400 focus:outline-none cursor-not-allowed select-none"
              title="Global search indexing will be implemented in Phase 2"
            />
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-500 font-mono">
              ⌘K
            </span>
          </div>
        </div>

        {/* Right: Actions, Notifications & User Role Switcher */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          {/* Notifications Placeholder */}
          <div className="relative">
            <button
              onClick={() => setShowNotifMenu(!showNotifMenu)}
              className="relative p-2 rounded-lg text-slate-600 hover:text-navy-900 hover:bg-slate-100 transition-colors"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-indigo-600 ring-2 ring-white" />
            </button>

            {showNotifMenu && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-surface-border p-3 z-50 animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-navy-900">Notifications</span>
                  <span className="text-[10px] text-slate-400">Phase 1.2 Layout</span>
                </div>
                <div className="py-4 text-center space-y-1 text-slate-500">
                  <CheckCircle2 className="w-7 h-7 text-indigo-500 mx-auto stroke-1" />
                  <p className="text-xs font-medium text-slate-700">All notifications caught up</p>
                  <p className="text-[11px] text-slate-400">
                    Real-time Socket.IO notifications will activate in Phase 2.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Authenticated User Profile & Session Controls */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 p-1.5 pl-2.5 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all text-left"
              aria-expanded={showProfileMenu}
              aria-haspopup="true"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                {displayName.charAt(0)}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold text-navy-900 truncate leading-tight">
                  {displayName}
                </div>
                <div className="text-[10px] text-indigo-600 font-medium truncate">
                  {displayRole}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-surface-border p-2 z-50 animate-in fade-in zoom-in-95">
                <div className="px-3 py-2 border-b border-slate-100 mb-1">
                  <div className="text-xs font-bold text-navy-900">{displayName}</div>
                  {displayDesignation && (
                    <div className="text-[11px] text-slate-500">{displayDesignation}</div>
                  )}
                  <div className="text-[10px] text-slate-400 truncate">{displayEmail}</div>
                </div>

                {roleAssignments.length > 0 && (
                  <div className="px-3 py-1.5 border-b border-slate-100 mb-1">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1 mb-1">
                      <Shield className="w-3 h-3 text-indigo-500" />
                      Active Roles
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {roleAssignments.map((r) => (
                        <span
                          key={r.roleId}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium"
                        >
                          {r.roleName}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1 pt-1">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={isActionBusy}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5 text-slate-500" />
                    <span>Sign out</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOutAll}
                    disabled={isActionBusy}
                    className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <ShieldOff className="w-3.5 h-3.5 text-rose-500" />
                    <span>Revoke all active sessions</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
