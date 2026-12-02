'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Menu,
  Search,
  Bell,
  MessageSquare,
  CheckCircle2,
  ChevronDown,
  Shield,
  LogOut,
  ShieldOff,
} from 'lucide-react';
import { Breadcrumbs } from './Breadcrumbs';
import { useAuth } from '@/context/AuthContext';
import { fetchConversations, ChatConversationSummary, getChatStreamUrl } from '@/lib/chatApi';

interface TopHeaderProps {
  onOpenMobile: () => void;
}

export function TopHeader({ onOpenMobile }: TopHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, roleAssignments, logout, logoutAll } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [recentChats, setRecentChats] = useState<ChatConversationSummary[]>([]);
  const [isActionBusy, setIsActionBusy] = useState(false);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const loadUnread = () => {
      fetchConversations({ type: 'All' })
        .then((res) => {
          if (active) setRecentChats(res.conversations || []);
        })
        .catch(() => {});
    };
    loadUnread();
    const timer = setInterval(loadUnread, 60000);

    // Real-time SSE listener (only open once per user session; /chat has its own stream)
    let es: EventSource | null = null;
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/chat')) {
      es = new EventSource(getChatStreamUrl(), { withCredentials: true });
      es.addEventListener('new_message', () => {
        loadUnread();
      });
      es.addEventListener('call_signal', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          if (data?.signalType === 'call_invite') {
            loadUnread();
          }
        } catch {}
      });
    }

    const handleReadSync = () => loadUnread();
    window.addEventListener('chat-unread-updated', handleReadSync);

    return () => {
      active = false;
      clearInterval(timer);
      es?.close();
      window.removeEventListener('chat-unread-updated', handleReadSync);
    };
  }, [userId]);

  const totalUnreadChats = recentChats.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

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

  const searchPlaceholder = pathname.startsWith('/clients')
    ? 'Search anything (accounts, contacts, opportunities...)'
    : pathname.startsWith('/deals')
    ? 'Search anything (opportunities, leads, clients...)'
    : pathname.startsWith('/leads')
    ? 'Search anything (leads, opportunities, clients...)'
    : 'Search anything (leads, clients, deals, tasks...)';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-surface-border">
      <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Left: Mobile trigger & Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobile}
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-navy-900 hover:bg-slate-100 transition-colors"
            aria-label="Open mobile navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center min-w-0">
            <Breadcrumbs />
          </div>
        </div>

        {/* Center: Global Search Bar */}
        <div className="hidden md:flex items-center flex-1 max-w-lg mx-4">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-slate-700 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors shadow-2xs"
            />
          </div>
        </div>

        {/* Right: Actions, Messages, Notifications & User Role Switcher */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          {/* Internal Chat / Messages */}
          <Link
            href="/chat"
            className="relative p-2 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 transition-colors"
            title="Internal Chat"
            aria-label="Internal Chat"
          >
            <MessageSquare className="w-4 h-4" />
            {totalUnreadChats > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white animate-pulse">
                {totalUnreadChats > 9 ? '9+' : totalUnreadChats}
              </span>
            )}
          </Link>

          {/* Notifications */}
          <div className="relative">
            <button
              onClick={() => {
                setShowNotifMenu((prev) => !prev);
                setShowProfileMenu(false);
              }}
              className="relative p-2 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {totalUnreadChats > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </button>

            {showNotifMenu && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-surface-border p-3 z-50 animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-navy-900">Notifications</span>
                  <span className="text-[10px] text-slate-400">Live Notification Center</span>
                </div>
                {totalUnreadChats > 0 ? (
                  <div className="py-2 space-y-1.5 max-h-60 overflow-y-auto">
                    {recentChats
                      .filter((c) => c.unreadCount > 0)
                      .slice(0, 5)
                      .map((c) => (
                        <Link
                          key={c._id}
                          href={`/chat/${c._id}`}
                          onClick={() => setShowNotifMenu(false)}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              New message in {c.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {c.lastMessagePreview || 'Unread message'}
                            </div>
                          </div>
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                            {c.unreadCount}
                          </span>
                        </Link>
                      ))}
                  </div>
                ) : (
                  <div className="py-4 text-center space-y-1 text-slate-500">
                    <CheckCircle2 className="w-7 h-7 text-indigo-500 mx-auto stroke-1" />
                    <p className="text-xs font-medium text-slate-700">All notifications caught up</p>
                    <p className="text-[11px] text-slate-400">
                      Real-time alerts and activity updates will stream here.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Authenticated User Profile */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 py-1 px-1.5 rounded-lg hover:bg-slate-50 transition-all text-left"
              aria-expanded={showProfileMenu}
              aria-haspopup="true"
            >
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-2xs">
                {displayName.charAt(0)}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-bold text-navy-900 truncate">
                  {displayName}
                </div>
                <div className="text-[10px] text-slate-500 font-medium truncate">
                  {displayRole === 'SUPER_ADMIN' ? 'Super Admin' : displayRole}
                </div>
              </div>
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
