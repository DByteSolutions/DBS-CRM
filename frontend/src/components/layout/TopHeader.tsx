'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  Menu,
  Search,
  Bell,
  CheckCircle2,
  ChevronDown,
  User,
  Shield,
  HelpCircle,
  AlertCircle,
} from 'lucide-react';
import { Breadcrumbs } from './Breadcrumbs';
import { getPageMetadata } from '@/lib/navigation';
import { useRolePreview } from '@/context/RolePreviewContext';
import { USER_ROLES, UserRole } from '@dream-byte/shared';

interface TopHeaderProps {
  onOpenMobile: () => void;
}

export function TopHeader({ onOpenMobile }: TopHeaderProps) {
  const pathname = usePathname();
  const { title } = getPageMetadata(pathname);
  const { role, setRole, mockUser } = useRolePreview();
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-surface-border">
      {/* Top status notification strip for development simulation notice */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 text-white text-[11px] py-1 px-4 text-center font-medium flex items-center justify-center gap-2">
        <span className="px-1.5 py-0.2 rounded bg-white/20 uppercase tracking-wider text-[10px] font-bold">
          Step 1.2 Preview
        </span>
        <span>
          Simulated Role:{' '}
          <strong className="underline underline-offset-2 tracking-wide font-semibold">
            {role}
          </strong>{' '}
          (UI visibility preview — Authentication will be wired in Phase 2)
        </span>
      </div>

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

          {/* User Profile & Role Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowRoleMenu(!showRoleMenu)}
              className="flex items-center gap-2 p-1.5 pl-2.5 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all text-left"
              aria-expanded={showRoleMenu}
              aria-haspopup="true"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                {mockUser.name.charAt(0)}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold text-navy-900 truncate leading-tight">
                  {mockUser.name}
                </div>
                <div className="text-[10px] text-indigo-600 font-medium truncate">
                  {mockUser.role}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showRoleMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-surface-border p-2 z-50 animate-in fade-in zoom-in-95">
                <div className="px-3 py-2 border-b border-slate-100 mb-1">
                  <div className="text-xs font-bold text-navy-900">{mockUser.name}</div>
                  <div className="text-[11px] text-slate-500">{mockUser.title}</div>
                  <div className="text-[10px] text-slate-400 truncate">{mockUser.email}</div>
                </div>

                <div className="px-3 py-1 text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
                  <Shield className="w-3 h-3 text-indigo-500" />
                  Simulate Role View
                </div>

                <div className="space-y-0.5 mt-1">
                  {USER_ROLES.map((r) => (
                    <button
                      key={r}
                      onClick={() => {
                        setRole(r as UserRole);
                        setShowRoleMenu(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                        role === r
                          ? 'bg-indigo-50 text-indigo-700 font-semibold'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span>{r}</span>
                      {role === r && (
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="mt-2 pt-2 border-t border-slate-100 px-3 py-1 text-[10px] text-slate-400 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 text-amber-500 flex-shrink-0" />
                  <span>UI testing only. No real auth state.</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
