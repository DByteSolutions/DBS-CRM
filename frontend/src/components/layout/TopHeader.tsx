'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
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
  Plus,
  UserPlus,
  Target,
  CheckSquare,
  FolderKanban,
  BarChart3,
  X,
  Building2,
  Users,
  User,
  Loader2,
  ArrowRight,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useChatNotifications } from '@/context/ChatNotificationContext';
import { fetchConversations, ChatConversationSummary, getChatStreamUrl } from '@/lib/chatApi';
import { fetchGlobalSearch, GlobalSearchResultItem } from '@/lib/dashboardApi';
import { MAIN_NAV_ITEMS, filterNavByRole } from '@/lib/navigation';
import { useDismissable } from '@/hooks/useDismissable';
import { HeaderAttendanceTimer } from '@/components/attendance/HeaderAttendanceTimer';
import { cn } from '@/lib/utils';

interface TopHeaderProps {
  onOpenMobile: () => void;
}

export function TopHeader({ onOpenMobile }: TopHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, roleAssignments, effectiveGrants, logout, logoutAll } = useAuth();
  const { themePreference, setThemePreference, isSavingTheme, themeError } = useTheme();
  const { showChatNotification } = useChatNotifications();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [recentChats, setRecentChats] = useState<ChatConversationSummary[]>([]);
  const [isActionBusy, setIsActionBusy] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMobileExpanded, setSearchMobileExpanded] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<GlobalSearchResultItem[]>([]);
  const [activeSearchIdx, setActiveSearchIdx] = useState(0);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const createMenuRef = useRef<HTMLDivElement>(null);
  const createBtnRef = useRef<HTMLButtonElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);
  const notifBtnRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profileBtnRef = useRef<HTMLButtonElement>(null);

  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const closeCreateMenu = useCallback(() => setShowCreateMenu(false), []);
  const closeNotifMenu = useCallback(() => setShowNotifMenu(false), []);
  const closeProfileMenu = useCallback(() => setShowProfileMenu(false), []);

  useDismissable(searchOpen, closeSearch, searchContainerRef, { returnFocusRef: searchInputRef });
  useDismissable(showCreateMenu, closeCreateMenu, createMenuRef, { returnFocusRef: createBtnRef });
  useDismissable(showNotifMenu, closeNotifMenu, notifMenuRef, { returnFocusRef: notifBtnRef });
  useDismissable(showProfileMenu, closeProfileMenu, profileMenuRef, { returnFocusRef: profileBtnRef });

  useEffect(() => {
    setSearchOpen(false);
    setShowCreateMenu(false);
    setShowNotifMenu(false);
    setShowProfileMenu(false);
  }, [pathname]);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    let active = true;
    setSearchLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetchGlobalSearch(trimmed);
        if (active) {
          setSearchResults(res.results || []);
          setActiveSearchIdx(0);
        }
      } catch {
        if (active) setSearchResults([]);
      } finally {
        if (active) setSearchLoading(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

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

    let es: EventSource | null = null;
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/chat')) {
      try {
        es = new EventSource(getChatStreamUrl(), { withCredentials: true });
        es.addEventListener('connected', () => console.log('✅ TopHeader SSE connected'));
        es.onerror = (error) => console.warn('❌ TopHeader SSE error:', error);
      
      es.addEventListener('new_message', (ev) => {
        loadUnread();
        
        // Show chat notification for new messages
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          console.log('📨 TopHeader - New message SSE event:', data);
          console.log('Current user employee ID:', user?.employee?.id);
          console.log('Sender employee ID:', data.senderEmployeeId);
          
          if (data.senderEmployeeId !== user?.employee?.id) {
            console.log('✅ TopHeader - Message is from another user, showing notification...');
            const conversation = recentChats.find(c => c._id === data.conversationId);
            const conversationName = conversation?.name || conversation?.lastMessagePreview || 'Chat';
            
            // Backend sends message data directly, not nested in 'message' object
            const chatMessage = {
              _id: data.messageId || data._id,
              conversationId: data.conversationId,
              senderEmployeeId: data.senderEmployeeId,
              senderName: data.senderName || 'Unknown',
              messageType: 'TEXT' as const,
              content: data.content || '',
              mentions: [],
              reactions: [],
              isEdited: false,
              isDeleted: false,
              createdAt: data.createdAt || new Date().toISOString(),
            };
            
            showChatNotification(chatMessage, conversationName);
            console.log('✅ TopHeader - Chat notification triggered!');
          } else {
            console.log('❌ TopHeader - Skipping notification - message is from current user');
          }
        } catch (error) {
          console.error('❌ TopHeader - Error processing new message event:', error);
        }
      });
      es.addEventListener('call_signal', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          if (data?.signalType === 'call_invite') {
            loadUnread();
          }
        } catch {}
      });
      } catch (error) {
        console.error('❌ Failed to create SSE connection:', error);
      }
    }

    const handleReadSync = () => loadUnread();
    window.addEventListener('chat-unread-updated', handleReadSync);

    return () => {
      active = false;
      clearInterval(timer);
      if (es) {
        es.close();
      }
      window.removeEventListener('chat-unread-updated', handleReadSync);
    };
  }, [userId, showChatNotification, recentChats, user?.employee?.id]);

  const totalUnreadChats = recentChats.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const displayName = user?.employee.fullName ?? 'Authenticated User';
  const displayDesignation = user?.employee.designation ?? '';
  const displayEmail = user?.email ?? '';
  const displayRole = user?.primaryRole ?? 'EMPLOYEE';

  const canCreate = (mod: keyof NonNullable<typeof effectiveGrants>['modules']) =>
    Boolean(effectiveGrants?.modules?.[mod]?.actions?.includes('create'));

  const createOptions = [
    canCreate('leads') && { label: 'New Lead', href: '/leads', icon: <UserPlus className="w-3.5 h-3.5 text-[#4655F5]" /> },
    canCreate('deals') && { label: 'New Opportunity', href: '/deals', icon: <Target className="w-3.5 h-3.5 text-[#8556F6]" /> },
    canCreate('tasks') && { label: 'New Task', href: '/tasks', icon: <CheckSquare className="w-3.5 h-3.5 text-[#0CA58A]" /> },
    canCreate('projects') && { label: 'New Project', href: '/projects', icon: <FolderKanban className="w-3.5 h-3.5 text-[#4655F5]" /> },
    canCreate('reports') && { label: 'New Report', href: '/reports', icon: <BarChart3 className="w-3.5 h-3.5 text-[#8556F6]" /> },
  ].filter(Boolean) as Array<{ label: string; href: string; icon: React.ReactNode }>;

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

  const searchPlaceholder = 'Search leads, accounts, deals, contacts, tasks...';

  return (
    <header className="sticky top-3 z-30 mx-3 sm:mx-5 mt-3.5 rounded-2xl bg-white/88 dark:bg-[#111827] backdrop-blur-md border border-[#E6E9F5] dark:border-[#334155] shadow-[0_4px_18px_rgba(42,57,110,0.05)] dark:shadow-[0_4px_20px_rgba(2,6,23,0.35)]">
      <div className="h-16 px-4 sm:px-5 flex items-center justify-between gap-4">
        {/* Left: Mobile trigger + Compact Brand / Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobile}
            className="lg:hidden p-2.5 rounded-xl text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] transition-colors min-h-[44px] min-w-[44px]"
            aria-label="Open mobile navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div className="hidden sm:flex w-[34px] h-[34px] rounded-xl bg-[#0B0E1E] border border-[#1E2547] items-center justify-center overflow-hidden p-0.5 shrink-0">
              <Image
                src="/images/dream-byte-owl-logo.png"
                alt="Dream Byte Solutions logo"
                width={34}
                height={34}
                className="w-full h-full object-contain"
                priority
              />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#202844] truncate">
                Dream Byte Solutions CRM
              </div>
              <div className="hidden sm:block text-[11px] text-[#64718A] truncate">
                Sales • Customers • Operations • Teams • Growth
              </div>
            </div>
          </Link>
        </div>

        {/* Center: Global Search Bar */}
        <div className="flex items-center flex-1 max-w-md mx-2">
          {/* Mobile Search Toggle Button */}
          <button
            onClick={() => {
              setSearchMobileExpanded(!searchMobileExpanded);
              if (!searchMobileExpanded) {
                setTimeout(() => searchInputRef.current?.focus(), 100);
              }
            }}
            className="md:hidden p-2.5 rounded-xl text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] transition-colors min-h-[44px] min-w-[44px]"
            aria-label="Toggle search"
          >
            <Search className="w-5 h-5" />
          </button>

          {/* Search Input - Desktop always visible, Mobile expandable */}
          <div
            ref={searchContainerRef}
            className={cn(
              'relative w-full transition-all duration-300',
              !searchMobileExpanded && 'hidden md:block'
            )}
          >
            <Search className="w-4 h-4 text-[#7C879B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                const navMatches = filterNavByRole(MAIN_NAV_ITEMS, user?.primaryRole ?? 'EMPLOYEE')
                  .filter((item) =>
                    !searchQuery.trim()
                      ? true
                      : item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
                  )
                  .slice(0, 4);
                const combined = [
                  ...searchResults.map((r) => r.href),
                  ...navMatches.map((n) => n.href),
                ];
                if (e.key === 'ArrowDown' && combined.length > 0) {
                  e.preventDefault();
                  setActiveSearchIdx((prev) => (prev + 1) % combined.length);
                } else if (e.key === 'ArrowUp' && combined.length > 0) {
                  e.preventDefault();
                  setActiveSearchIdx((prev) => (prev - 1 + combined.length) % combined.length);
                } else if (e.key === 'Enter' && combined[activeSearchIdx]) {
                  e.preventDefault();
                  setSearchOpen(false);
                  router.push(combined[activeSearchIdx]);
                }
              }}
              placeholder={searchPlaceholder}
              aria-label="Global CRM search"
              className="w-full pl-9 pr-14 py-2 text-xs bg-[#F4F6FC] hover:bg-white focus:bg-white dark:bg-[#1F2937] dark:hover:bg-[#1F2937] dark:focus:bg-[#1F2937] border border-[#E6E9F5] dark:border-[#334155] rounded-xl text-[#202844] dark:text-[#F8FAFC] placeholder-[#7C879B] dark:placeholder-[#94A3B8] focus:outline-hidden focus:ring-2 focus:ring-[#4655F5]/20 dark:focus:ring-[#6366F1]/25 focus:border-[#4655F5] dark:focus:border-[#6366F1] transition-colors"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="p-1 rounded-md text-[#7C879B] hover:text-[#202844] absolute right-2 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white dark:bg-[#111827] border border-[#E6E9F5] dark:border-[#334155] text-[10px] font-semibold text-[#64718A] dark:text-[#94A3B8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                ⌘K
              </span>
            )}

            {/* Mobile Close Button */}
            <button
              type="button"
              onClick={() => {
                setSearchMobileExpanded(false);
                setSearchQuery('');
                setSearchResults([]);
              }}
              className="md:hidden p-1 rounded-md text-[#7C879B] hover:text-[#202844] absolute right-2 top-1/2 -translate-y-1/2"
              aria-label="Close search"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            {searchOpen && (
              <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-[#E6E9F5] py-2 z-50 max-h-96 overflow-y-auto custom-scrollbar">
                {searchLoading ? (
                  <div className="px-4 py-5 flex items-center justify-center gap-2 text-xs text-[#64718A]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#4655F5]" />
                    <span>Searching CRM records...</span>
                  </div>
                ) : (
                  <>
                    {searchQuery.trim() && (
                      <div className="px-2 pb-1.5">
                        <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#7C879B]">
                          Matching Records
                        </div>
                        {searchResults.length === 0 ? (
                          <div className="px-2.5 py-2 text-xs text-[#64718A]">
                            No records found for &ldquo;{searchQuery.trim()}&rdquo;
                          </div>
                        ) : (
                          searchResults.map((item, idx) => {
                            const IconComp =
                              item.type === 'lead'
                                ? UserPlus
                                : item.type === 'client'
                                ? Building2
                                : item.type === 'deal'
                                ? Target
                                : item.type === 'task'
                                ? CheckSquare
                                : item.type === 'project'
                                ? FolderKanban
                                : Users;
                            return (
                              <Link
                                key={`${item.type}-${item.id}`}
                                href={item.href}
                                onClick={() => setSearchOpen(false)}
                                className={`flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                                  activeSearchIdx === idx
                                    ? 'bg-[#EEF2FF] text-[#202844]'
                                    : 'hover:bg-[#F7F8FF] text-[#202844]'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-7 h-7 rounded-lg bg-[#EAF0FF] text-[#4655F5] flex items-center justify-center shrink-0">
                                    <IconComp className="w-3.5 h-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-semibold truncate">{item.title}</div>
                                    <div className="text-[11px] text-[#64718A] truncate">
                                      {item.subtitle}
                                    </div>
                                  </div>
                                </div>
                                <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#F4F6FC] text-[#64718A] shrink-0">
                                  {item.type}
                                </span>
                              </Link>
                            );
                          })
                        )}
                      </div>
                    )}

                    {/* Quick Jump Modules */}
                    {(() => {
                      const navMatches = filterNavByRole(MAIN_NAV_ITEMS, user?.primaryRole ?? 'EMPLOYEE')
                        .filter((item) =>
                          !searchQuery.trim()
                            ? true
                            : item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
                        )
                        .slice(0, 4);
                      if (navMatches.length === 0) return null;
                      return (
                        <div className="px-2 pt-1 border-t border-[#F1F3FA]">
                          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#7C879B]">
                            Quick Navigation
                          </div>
                          {navMatches.map((nav, navIdx) => {
                            const combinedIdx = searchResults.length + navIdx;
                            return (
                              <Link
                                key={nav.id}
                                href={nav.href}
                                onClick={() => setSearchOpen(false)}
                                className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors ${
                                  activeSearchIdx === combinedIdx
                                    ? 'bg-[#EEF2FF] text-[#4655F5] font-semibold'
                                    : 'hover:bg-[#F7F8FF] text-[#202844]'
                                }`}
                              >
                                <span>{nav.label}</span>
                                <ArrowRight className="w-3.5 h-3.5 text-[#7C879B]" />
                              </Link>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: + Create, Attendance Timer, Chat, Notifications & User Profile */}
        <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
          {/* Permission-Gated + Create Dropdown */}
          {createOptions.length > 0 && (
            <div ref={createMenuRef} className="relative">
              <button
                ref={createBtnRef}
                type="button"
                onClick={() => {
                  setShowCreateMenu((p) => !p);
                  setShowNotifMenu(false);
                  setShowProfileMenu(false);
                }}
                aria-expanded={showCreateMenu}
                aria-haspopup="menu"
                className="crm-create-gradient text-white px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95 transition-opacity"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </button>

              {showCreateMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 z-50">
                  {createOptions.map((opt) => (
                    <Link
                      key={opt.label}
                      href={opt.href}
                      onClick={() => setShowCreateMenu(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] transition-colors"
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Attendance Timer — between Create and Chat */}
          <HeaderAttendanceTimer />

          {/* Internal Chat / Messages */}
          <Link
            href="/chat"
            className="relative p-2 rounded-xl text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] transition-colors"
            title="Internal Chat"
            aria-label="Internal Chat"
          >
            <MessageSquare className="w-4 h-4" />
            {totalUnreadChats > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#DC526A] dark:bg-[#EF4444] text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#111827]">
                {totalUnreadChats > 9 ? '9+' : totalUnreadChats}
              </span>
            )}
          </Link>

          {/* Notifications */}
          <div ref={notifMenuRef} className="relative">
            <button
              ref={notifBtnRef}
              type="button"
              onClick={() => {
                setShowNotifMenu((prev) => !prev);
                setShowCreateMenu(false);
                setShowProfileMenu(false);
              }}
              aria-expanded={showNotifMenu}
              aria-haspopup="true"
              className="relative p-2 rounded-xl text-[#64718A] hover:text-[#202844] hover:bg-[#EAF0FF] transition-colors cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {totalUnreadChats > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#DC526A] dark:bg-[#EF4444] ring-2 ring-white dark:ring-[#111827]" />
              )}
            </button>

            {showNotifMenu && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-[#E6E9F5] p-3 z-50">
                <div className="flex items-center justify-between pb-2 border-b border-[#E6E9F5]">
                  <span className="text-xs font-bold text-[#202844]">Notifications</span>
                  <span className="text-[10px] text-[#7C879B]">Live Center</span>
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
                          className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-[#F7F8FF] transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#202844] truncate">
                              New message in {c.name}
                            </div>
                            <div className="text-[11px] text-[#64718A] truncate">
                              {c.lastMessagePreview || 'Unread message'}
                            </div>
                          </div>
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC526A] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                            {c.unreadCount}
                          </span>
                        </Link>
                      ))}
                  </div>
                ) : (
                  <div className="py-4 text-center space-y-1 text-[#64718A]">
                    <CheckCircle2 className="w-7 h-7 text-[#4655F5] mx-auto stroke-1" />
                    <p className="text-xs font-medium text-[#202844]">All notifications caught up</p>
                    <p className="text-[11px] text-[#7C879B]">
                      Real-time alerts and activity updates will stream here.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Authenticated User Profile */}
          <div ref={profileMenuRef} className="relative">
            <button
              ref={profileBtnRef}
              type="button"
              onClick={() => {
                setShowProfileMenu(!showProfileMenu);
                setShowNotifMenu(false);
                setShowCreateMenu(false);
              }}
              className="flex items-center gap-2 py-1 px-1.5 rounded-xl hover:bg-[#F7F8FF] transition-all text-left cursor-pointer"
              aria-expanded={showProfileMenu}
              aria-haspopup="true"
            >
              <div className="w-8 h-8 rounded-full crm-active-gradient flex items-center justify-center text-white font-bold text-xs shrink-0 overflow-hidden">
                {user?.employee?.avatarUrl ? (
                  <img
                    src={
                      user.employee.avatarUrl.startsWith('/api/v1/')
                        ? `${process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, '') || 'http://localhost:4000'}${user.employee.avatarUrl}`
                        : user.employee.avatarUrl
                    }
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  displayName.charAt(0)
                )}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-bold text-[#202844] truncate">
                  {displayName}
                </div>
                <div className="text-[10px] text-[#64718A] font-medium truncate">
                  {displayRole === 'SUPER_ADMIN' ? 'Super Admin' : displayRole}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#7C879B] hidden sm:block" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-[#E6E9F5] p-2 z-50">
                <div className="px-3 py-2 border-b border-[#E6E9F5] mb-1">
                  <div className="text-xs font-bold text-[#202844]">{displayName}</div>
                  {displayDesignation && (
                    <div className="text-[11px] text-[#64718A]">{displayDesignation}</div>
                  )}
                  <div className="text-[10px] text-[#7C879B] truncate">{displayEmail}</div>
                </div>

                {roleAssignments.length > 0 && (
                  <div className="px-3 py-1.5 border-b border-[#E6E9F5] mb-1">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-[#7C879B] mb-1">
                      Active Role Grants
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {roleAssignments.map((assignment) => (
                        <span
                          key={assignment.roleId}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#EAF0FF] text-[#4655F5] border border-[#D9DEF0]"
                        >
                          <Shield className="w-2.5 h-2.5" />
                          {assignment.roleName}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {displayRole !== 'EMPLOYEE' && (
                  <Link
                    href="/admin/profile"
                    onClick={() => setShowProfileMenu(false)}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#202844] hover:bg-[#F7F8FF] transition-colors"
                  >
                    <User className="w-3.5 h-3.5 text-[#3546F3]" />
                    <span>My Profile</span>
                  </Link>
                )}

                {/* Appearance Quick Switcher */}
                <div className="px-3 py-2 my-1 border-y border-[#E6E9F5]">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-[#7C879B]">
                      Appearance
                    </span>
                    {isSavingTheme && (
                      <span className="text-[10px] text-[#3546F3] font-medium">Saving...</span>
                    )}
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Theme Appearance"
                    className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F4F6FC] dark:bg-[#111827] border border-[#E6E9F5] dark:border-[#334155]"
                  >
                    {(
                      [
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                        { id: 'system', label: 'System', icon: Monitor },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = themePreference === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => void setThemePreference(opt.id)}
                          className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                            active
                              ? 'crm-active-gradient text-white shadow-xs'
                              : 'text-[#64718A] hover:text-[#202844]'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {themeError && (
                    <p className="mt-1 text-[10px] text-[#DC526A]">{themeError}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={isActionBusy}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#202844] hover:bg-[#F7F8FF] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#64718A]" />
                  <span>Sign Out</span>
                </button>

                <button
                  type="button"
                  onClick={handleSignOutAll}
                  disabled={isActionBusy}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#DC526A] dark:text-[#F87171] hover:bg-rose-50 dark:hover:bg-[#EF4444]/15 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <ShieldOff className="w-3.5 h-3.5 text-[#DC526A] dark:text-[#F87171]" />
                  <span>Sign Out All Devices</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
