'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import { subscribeChat } from '@/lib/chatStream';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useDismissable } from '@/hooks/useDismissable';
import {
  MessageSquare,
  Plus,
  Users,
  Hash,
  Search,
  Pin,
  Info,
  MoreVertical,
  Send,
  Paperclip,
  Smile,
  AtSign,
  FileText,
  Download,
  CheckSquare,
  ExternalLink,
  BellOff,
  Lock,
  Reply,
  Copy,
  Trash2,
  Edit2,
  ChevronDown,
  ChevronLeft,
  CheckCheck,
  X,
  Phone,
  Video,
  MapPin,
  Map as MapIcon,
} from 'lucide-react';
import {
  ChatConversationSummary,
  ChatConversationDetails,
  ChatMessageItem,
  ChatLocationPayload,
  fetchConversations,
  createOrOpenConversation,
  fetchConversationDetails,
  fetchConversationMessages,
  sendChatMessage,
  uploadChatAttachment,
  getChatAttachmentDownloadUrl,
  markConversationRead,
  updateConversationPrefs,
  toggleMessageReaction,
  editChatMessage,
  deleteChatMessage,
  togglePinChatMessage,
  sendTypingIndicator,
  sendCallSignal,
  searchChatMessages,
} from '@/lib/chatApi';
import { fetchEmployeesList } from '@/lib/leadsApi';
import { fetchTasks, Task } from '@/lib/tasksApi';
import { useAuth } from '@/context/AuthContext';
import { useChatNotifications } from '@/context/ChatNotificationContext';
import {
  NewChatModal,
  CreateGroupChatModal,
  ShareTaskModal,
} from './ChatWorkspaceModals';
import { ChatCallOverlay, ActiveCallSession } from './ChatCallOverlay';
import {
  ShareCurrentLocationModal,
  ChooseLocationMapModal,
  ViewLocationModal,
  SharedLocationCard,
} from './ChatLocationComponents';

const QUICK_EMOJIS = ['👍', '❤️', '🎉', '👏', '🔥', '✅'];

function formatKolkataTime(isoStr?: string | null): string {
  if (!isoStr) return '';
  return new Date(isoStr).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatKolkataDateGroup(isoStr: string): string {
  const d = new Date(isoStr);
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const msgDay = fmt.format(d);
  const todayDay = fmt.format(new Date());
  const readable = d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return msgDay === todayDay ? `Today — ${readable}` : readable;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function InternalChatWorkspace() {
  const { user } = useAuth();
  const { showChatNotification } = useChatNotifications();
  const searchParams = useSearchParams();
  const currentEmployeeId = user?.employee?.id;

  // Inbox State
  const [conversations, setConversations] = useState<ChatConversationSummary[]>([]);
  const [inboxFilter, setInboxFilter] = useState<'All' | 'Direct' | 'Teams' | 'Projects' | 'Unread'>('All');
  const [inboxSearch, setInboxSearch] = useState('');
  const [pinnedOpen, setPinnedOpen] = useState(true);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);

  // Active Conversation State
  const [details, setDetails] = useState<ChatConversationDetails | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [showContextPanel, setShowContextPanel] = useState(true);

  // Composer & Actions
  const [composerText, setComposerText] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessageItem | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessageItem | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [selectedMentions, setSelectedMentions] = useState<Array<{ employeeId: string; employeeName: string }>>([]);
  const [typingByConv, setTypingByConv] = useState<Record<string, Record<string, string>>>({});
  const [showMessageSearch, setShowMessageSearch] = useState(false);
  const [msgSearchQuery, setMsgSearchQuery] = useState('');
  const [msgSearchResults, setMsgSearchResults] = useState<any[]>([]);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  // Reference Data & Modals
  const [employees, setEmployees] = useState<Array<{ id: string; fullName: string; designation?: string; workEmail?: string }>>([]);
  const [tasksList, setTasksList] = useState<Task[]>([]);
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isShareTaskOpen, setIsShareTaskOpen] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);

  const emojiPopoverRef = useRef<HTMLDivElement>(null);
  const emojiBtnRef = useRef<HTMLButtonElement>(null);
  const mentionPopoverRef = useRef<HTMLDivElement>(null);
  const mentionBtnRef = useRef<HTMLButtonElement>(null);
  const attachPopoverRef = useRef<HTMLDivElement>(null);
  const attachLeftBtnRef = useRef<HTMLButtonElement>(null);
  const attachRightBtnRef = useRef<HTMLButtonElement>(null);

  const emojiRefs = useMemo(() => [emojiPopoverRef, emojiBtnRef], []);
  const mentionRefs = useMemo(() => [mentionPopoverRef, mentionBtnRef], []);
  const attachRefs = useMemo(() => [attachPopoverRef, attachLeftBtnRef, attachRightBtnRef], []);

  const closeEmojiPicker = useCallback(() => setShowEmojiPicker(false), []);
  const closeMentionPicker = useCallback(() => setShowMentionPicker(false), []);
  const closeAttachmentMenu = useCallback(() => setShowAttachmentMenu(false), []);

  useDismissable(showEmojiPicker, closeEmojiPicker, emojiRefs, { returnFocusRef: emojiBtnRef });
  useDismissable(showMentionPicker, closeMentionPicker, mentionRefs, { returnFocusRef: mentionBtnRef });
  useDismissable(showAttachmentMenu, closeAttachmentMenu, attachRefs, { returnFocusRef: attachLeftBtnRef });
  const [isShareCurrentLocationOpen, setIsShareCurrentLocationOpen] = useState(false);
  const [isChooseLocationOpen, setIsChooseLocationOpen] = useState(false);
  const [viewLocationData, setViewLocationData] = useState<
    (ChatLocationPayload & { senderName?: string; sentAt?: string }) | null
  >(null);
  const [sseConnected, setSseConnected] = useState(true);
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const [incomingCallSignals, setIncomingCallSignals] = useState<any[]>([]);
  const [showAllMembers, setShowAllMembers] = useState(false);
  const [showAllFiles, setShowAllFiles] = useState(false);
  const [showAllTasks, setShowAllTasks] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await fetchConversations({
        type: inboxFilter === 'Unread' ? 'All' : inboxFilter,
        unreadOnly: inboxFilter === 'Unread',
        search: inboxSearch.trim() || undefined,
      });
      setConversations(res.conversations || []);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  }, [inboxFilter, inboxSearch]);

  const loadActiveConversation = useCallback(
    async (convId: string) => {
      try {
        setLoadingMessages(true);
        const [det, msgRes] = await Promise.all([
          fetchConversationDetails(convId),
          fetchConversationMessages(convId),
        ]);
        setDetails(det);
        setMessages(msgRes.messages || []);
        setHasMore(msgRes.hasMore);
        await markConversationRead(convId).catch(() => {});
        setConversations((prev) =>
          prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c))
        );
        window.dispatchEvent(new CustomEvent('chat-unread-updated'));
      } catch (err) {
        console.error('Failed to load conversation:', err);
      } finally {
        setLoadingMessages(false);
      }
    },
    []
  );

  // Load initial reference data
  useEffect(() => {
    (async () => {
      try {
        const [emps, tasksRes] = await Promise.all([
          fetchEmployeesList(),
          fetchTasks({ page: 1, limit: 30 }),
        ]);
        setEmployees(
          (emps || []).map((e: any) => ({
            id: e._id || e.id,
            fullName: e.fullName,
            designation: e.designation,
            workEmail: e.workEmail,
          }))
        );
        setTasksList(tasksRes.tasks || []);
      } catch {}
    })();
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const openedShortcut = useRef<string | null>(null);
  // Handle URL shortcuts (?project=... | ?recipient=... | ?team=... | ?conversation=...)
  useEffect(() => {
    const projectId = searchParams.get('project');
    const recipientId = searchParams.get('recipient');
    const teamId = searchParams.get('team');
    const conversationId = searchParams.get('conversation');

    const shortcut = JSON.stringify([projectId, recipientId, teamId]);
    if (conversationId || (!projectId && !recipientId && !teamId)) openedShortcut.current = null;
    // Handle direct conversation selection from notification
    if (conversationId) {
      // Verify the conversation exists and user has access before setting it active
      const conversationExists = conversations.some(c => c._id === conversationId);
      if (conversationExists) {
        setActiveConvId(conversationId);
      } else {
        console.warn('Conversation not found or user does not have access:', conversationId);
        // Don't set active conversation if it doesn't exist or user can't access it
      }
      return;
    }

    if (!projectId && !recipientId && !teamId) return;
    if (openedShortcut.current === shortcut) return;
    openedShortcut.current = shortcut;

    (async () => {
      try {
        let res: { conversationId: string } | null = null;
        if (projectId) {
          res = await createOrOpenConversation({ type: 'PROJECT', projectId });
        } else if (recipientId) {
          res = await createOrOpenConversation({ type: 'DIRECT', targetEmployeeId: recipientId });
        } else if (teamId) {
          res = await createOrOpenConversation({ type: 'TEAM', teamId });
        }
        if (res?.conversationId) {
          await loadConversations();
          if (openedShortcut.current === shortcut) setActiveConvId(res.conversationId);
        }
      } catch (err) {
        console.error('Shortcut chat open failed:', err);
      }
    })();
  }, [searchParams, loadConversations, conversations]);

  useEffect(() => {
    if (activeConvId) {
      loadActiveConversation(activeConvId);
    }
  }, [activeConvId, loadActiveConversation]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeConvId]);

  const chatState = useRef({ conversations, showChatNotification, loadConversations, activeConvId });
  chatState.current = { conversations, showChatNotification, loadConversations, activeConvId };
  // Keep the stream open while the user searches or switches conversations.
  useEffect(() => {
    return subscribeChat((es) => {
      es.addEventListener('connected', () => setSseConnected(true));
      
      es.onerror = () => setSseConnected(false);

      es.addEventListener('new_message', (ev) => {
        try {
          const { conversations, showChatNotification, loadConversations, activeConvId } = chatState.current;
          const data = JSON.parse((ev as MessageEvent).data);
          
          loadConversations();
          if (activeConvId && data.conversationId === activeConvId) {
            loadActiveConversation(activeConvId);
          }
          
          // Show chat notification for new messages from other users
          if (data.senderEmployeeId !== currentEmployeeId) {
            // Don't show notification if user is currently viewing this conversation
            if (data.conversationId !== activeConvId) {
              const conversation = conversations.find(c => c._id === data.conversationId);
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
            }
          }
        } catch (error) {
          console.error('❌ Error processing new message event:', error);
        }
      });

      es.addEventListener('reaction_updated', (ev) => {
        try {
          const { activeConvId } = chatState.current;
          const data = JSON.parse((ev as MessageEvent).data);
          if (data.conversationId === activeConvId) {
            setMessages((prev) =>
              prev.map((m) => (m._id === data.messageId ? { ...m, reactions: data.reactions } : m))
            );
          }
        } catch {}
      });

      es.addEventListener('message_edited', (ev) => {
        try {
          const { activeConvId } = chatState.current;
          const data = JSON.parse((ev as MessageEvent).data);
          if (data.conversationId === activeConvId) {
            setMessages((prev) =>
              prev.map((m) =>
                m._id === data.messageId ? { ...m, content: data.content, isEdited: true } : m
              )
            );
          }
        } catch {}
      });

      es.addEventListener('message_deleted', (ev) => {
        try {
          const { activeConvId } = chatState.current;
          const data = JSON.parse((ev as MessageEvent).data);
          if (data.conversationId === activeConvId) {
            setMessages((prev) =>
              prev.map((m) =>
                m._id === data.messageId
                  ? { ...m, content: '[Message removed]', isDeleted: true, attachments: [] }
                  : m
              )
            );
          }
        } catch {}
      });

      es.addEventListener('typing_start', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          if (data.conversationId) {
            setTypingByConv((prev) => ({
              ...prev,
              [data.conversationId]: {
                ...(prev[data.conversationId] || {}),
                [data.employeeId]: data.employeeName,
              },
            }));
          }
        } catch {}
      });

      es.addEventListener('typing_stop', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          if (data.conversationId) {
            setTypingByConv((prev) => {
              const convMap = { ...(prev[data.conversationId] || {}) };
              delete convMap[data.employeeId];
              return { ...prev, [data.conversationId]: convMap };
            });
          }
        } catch {}
      });

      es.addEventListener('presence_update', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          setConversations((prev) =>
            prev.map((c) =>
              c.peerEmployeeId === data.employeeId ? { ...c, isOnline: data.status === 'online' } : c
            )
          );
        } catch {}
      });

      es.addEventListener('conversation_updated', (ev) => {
        try {
          const { loadConversations, activeConvId } = chatState.current;
          const data = JSON.parse((ev as MessageEvent).data);
          loadConversations();
          if (activeConvId && data.conversationId === activeConvId) {
            fetchConversationDetails(activeConvId).then(setDetails).catch(() => {});
          }
        } catch {}
      });

      es.addEventListener('call_signal', (ev) => {
        try {
          const { loadConversations, activeConvId } = chatState.current;
          const data = JSON.parse((ev as MessageEvent).data);
          if (data.signalType === 'call_invite') {
            setActiveCall({
              conversationId: data.conversationId,
              conversationName: data.conversationName || data.fromName,
              callType: data.callType || 'audio',
              direction: 'incoming',
              peerName: data.fromName,
              peerEmployeeId: data.fromEmployeeId,
              status: 'ringing',
            });
          } else if (data.signalType === 'call_accept') {
            setActiveCall((prev) => (prev ? { ...prev, status: 'connecting' } : prev));
          } else if (data.signalType === 'call_reject' || data.signalType === 'call_end') {
            setActiveCall(null);
            setIncomingCallSignals([]);
            if (data.conversationId && data.conversationId === activeConvId) {
              void Promise.all([loadActiveConversation(data.conversationId), loadConversations()]);
            } else {
              void loadConversations();
            }
          } else {
            setIncomingCallSignals((prev) => [...prev, data]);
          }
        } catch {}
      });
    });
  }, [currentEmployeeId, loadActiveConversation]);

  const pinnedConversations = useMemo(
    () => conversations.filter((c) => c.isPinned),
    [conversations]
  );

  const recentConversations = useMemo(
    () => conversations.filter((c) => !c.isPinned),
    [conversations]
  );

  const activeSummary = useMemo(
    () => conversations.find((c) => c._id === activeConvId) || null,
    [conversations, activeConvId]
  );

  const handleComposerChange = (val: string) => {
    setComposerText(val);
    if (activeConvId) {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      sendTypingIndicator(activeConvId, true).catch(() => {});
      typingTimeoutRef.current = setTimeout(() => {
        sendTypingIndicator(activeConvId, false).catch(() => {});
      }, 2500);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeConvId || !composerText.trim() || sending) return;

    try {
      setSending(true);
      if (editingMsg) {
        await editChatMessage(editingMsg._id, composerText.trim());
        setEditingMsg(null);
      } else {
        await sendChatMessage(activeConvId, {
          content: composerText.trim(),
          replyToMessageId: replyTo?._id,
          mentions: selectedMentions,
          clientRequestId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        });
      }
      setComposerText('');
      setReplyTo(null);
      setSelectedMentions([]);
      sendTypingIndicator(activeConvId, false).catch(() => {});
      await Promise.all([loadActiveConversation(activeConvId), loadConversations()]);
    } catch (err: any) {
      alert(err?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConvId) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Maximum attachment size is 10 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await uploadChatAttachment(activeConvId, {
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64Data: String(reader.result || ''),
        });
        await Promise.all([loadActiveConversation(activeConvId), loadConversations()]);
      } catch (err: any) {
        alert(err?.message || 'Failed to upload file');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleShareTask = async (task: Task) => {
    if (!activeConvId) return;
    await sendChatMessage(activeConvId, {
      content: `Shared task: ${task.title}`,
      messageType: 'TASK_CARD',
      linkedTaskId: task._id,
    });
    await Promise.all([loadActiveConversation(activeConvId), loadConversations()]);
  };

  const handleSendLocation = async (location: ChatLocationPayload, clientRequestId: string) => {
    if (!activeConvId) return;
    await sendChatMessage(activeConvId, {
      content: location.label || 'Shared Location',
      messageType: 'LOCATION',
      location,
      clientRequestId,
    });
    await Promise.all([loadActiveConversation(activeConvId), loadConversations()]);
  };

  const handleStartCall = async (callType: 'audio' | 'video') => {
    if (!activeConvId || !activeSummary) return;
    setIncomingCallSignals([]);
    setActiveCall({
      conversationId: activeConvId,
      conversationName: activeSummary.name,
      callType,
      direction: 'outgoing',
      peerName: activeSummary.name,
      peerEmployeeId: activeSummary.peerEmployeeId,
      status: 'ringing',
    });
    try {
      await sendCallSignal(activeConvId, {
        signalType: 'call_invite',
        callType,
        targetEmployeeId: activeSummary.peerEmployeeId,
      });
      await Promise.all([loadActiveConversation(activeConvId), loadConversations()]);
    } catch (err: any) {
      alert(err?.message || 'Unable to start call.');
    }
  };

  const handleMessageSearch = async (q: string) => {
    setMsgSearchQuery(q);
    if (!q.trim() || !activeConvId) {
      setMsgSearchResults([]);
      return;
    }
    try {
      const res = await searchChatMessages(q, activeConvId);
      setMsgSearchResults(res.results || []);
    } catch {}
  };

  const handleLoadOlder = async () => {
    if (!activeConvId || messages.length === 0) return;
    const oldestId = messages[0]._id;
    const res = await fetchConversationMessages(activeConvId, oldestId);
    setMessages((prev) => [...(res.messages || []), ...prev]);
    setHasMore(res.hasMore);
  };

  // Group messages by date
  const groupedMessages = useMemo(() => {
    const groups: Array<{ dateLabel: string; items: ChatMessageItem[] }> = [];
    for (const msg of messages) {
      const label = formatKolkataDateGroup(msg.createdAt);
      const last = groups[groups.length - 1];
      if (!last || last.dateLabel !== label) {
        groups.push({ dateLabel: label, items: [msg] });
      } else {
        last.items.push(msg);
      }
    }
    return groups;
  }, [messages]);

  const typingText = useMemo(() => {
    if (!activeConvId) return '';
    const names = Object.values(typingByConv[activeConvId] || {});
    if (names.length === 0) return '';
    if (names.length === 1) return `${names[0]} is typing...`;
    return `${names.slice(0, 2).join(', ')} are typing...`;
  }, [typingByConv, activeConvId]);

  const renderConvIcon = (conv: ChatConversationSummary) => {
    if (conv.type === 'PROJECT') {
      return (
        <div className="w-9 h-9 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0 font-bold text-sm">
          <Hash className="w-4 h-4" />
        </div>
      );
    }
    if (conv.type === 'TEAM' || conv.type === 'GROUP') {
      return (
        <div className="w-9 h-9 rounded-full bg-purple-50 border border-purple-100 text-purple-600 flex items-center justify-center shrink-0">
          <Users className="w-4 h-4" />
        </div>
      );
    }
    return (
      <div className="relative w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
        {conv.name
          .split(' ')
          .map((n) => n[0])
          .slice(0, 2)
          .join('')}
        {conv.isOnline && (
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white absolute bottom-0 right-0" />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">Internal Chat</h1>
              {!sseConnected && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-semibold">
                  Reconnecting...
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">Work together across teams and projects.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsNewChatOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCreateGroupOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Group</span>
          </button>
        </div>
      </div>

      {/* 2. Three-Panel Chat Workspace */}
      <div
        className={`grid grid-cols-1 gap-4 h-[calc(100vh-11.5rem)] min-h-[560px] ${
          showContextPanel && activeConvId
            ? 'lg:grid-cols-[310px_1fr_300px]'
            : 'lg:grid-cols-[310px_1fr]'
        }`}
      >
        {/* LEFT PANEL: Conversations Inbox */}
        <div
          className={`bg-white border border-slate-200 rounded-xl shadow-2xs flex flex-col overflow-hidden ${
            activeConvId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-slate-100 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inboxSearch}
                onChange={(e) => setInboxSearch(e.target.value)}
                placeholder="Search conversations or employees..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(['All', 'Direct', 'Teams', 'Projects', 'Unread'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setInboxFilter(tab)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors shrink-0 cursor-pointer ${
                    inboxFilter === tab
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {/* Pinned Section */}
            {pinnedConversations.length > 0 && (
              <div className="p-2">
                <button
                  type="button"
                  onClick={() => setPinnedOpen((p) => !p)}
                  className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider cursor-pointer"
                >
                  <span className="flex items-center gap-1">
                    <Pin className="w-3 h-3 text-blue-600" />
                    Pinned ({pinnedConversations.length})
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${pinnedOpen ? '' : '-rotate-90'}`} />
                </button>
                {pinnedOpen && (
                  <div className="mt-1 space-y-1">
                    {pinnedConversations.map((conv) => (
                      <button
                        key={conv._id}
                        type="button"
                        onClick={() => setActiveConvId(conv._id)}
                        className={`w-full p-2 rounded-lg flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                          activeConvId === conv._id ? 'bg-blue-50/80 border border-blue-200' : 'hover:bg-slate-50'
                        }`}
                      >
                        {renderConvIcon(conv)}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-slate-900 truncate">{conv.name}</span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatKolkataTime(conv.lastMessageAt)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 mt-0.5">
                            <span className="text-[11px] text-slate-500 truncate">{conv.lastMessagePreview}</span>
                            <Pin className="w-3 h-3 text-blue-500 shrink-0" />
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Recent Conversations */}
            <div className="p-2">
              <div className="px-2 py-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Recent Conversations
              </div>
              {recentConversations.length === 0 && pinnedConversations.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-slate-400">
                  No conversations yet. Click <strong>+ New Chat</strong> or <strong>+ Create Group</strong> to start.
                </div>
              ) : (
                <div className="mt-1 space-y-1">
                  {recentConversations.map((conv) => (
                    <button
                      key={conv._id}
                      type="button"
                      onClick={() => setActiveConvId(conv._id)}
                      className={`w-full p-2 rounded-lg flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                        activeConvId === conv._id ? 'bg-blue-50/80 border border-blue-200' : 'hover:bg-slate-50'
                      }`}
                    >
                      {renderConvIcon(conv)}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-slate-900 truncate">{conv.name}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatKolkataTime(conv.lastMessageAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 mt-0.5">
                          <span className="text-[11px] truncate">
                            {Object.values(typingByConv[conv._id] || {}).length > 0 ? (
                              <span className="text-blue-600 font-medium italic">typing...</span>
                            ) : (
                              <span className="text-slate-500">{conv.lastMessagePreview}</span>
                            )}
                          </span>
                          {conv.unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold shrink-0">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CENTER PANEL: Active Conversation */}
        <div
          className={`bg-white border border-slate-200 rounded-xl shadow-2xs flex flex-col overflow-hidden ${
            !activeConvId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!activeConvId || !activeSummary ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <MessageSquare className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Select a Conversation</h3>
              <p className="text-xs text-slate-500 max-w-sm">
                Choose a direct chat, team channel, or project workspace from the left inbox, or start a new conversation.
              </p>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewChatOpen(true)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  + New Chat
                </button>
                <button
                  type="button"
                  onClick={() => setIsCreateGroupOpen(true)}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  + Create Group
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveConvId(null)}
                    className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {renderConvIcon(activeSummary)}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">{activeSummary.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {activeSummary.type === 'DIRECT'
                        ? activeSummary.isOnline
                          ? 'Online now'
                          : 'Direct message'
                        : `${activeSummary.memberCount} members • ${
                            activeSummary.type === 'PROJECT'
                              ? 'Project workspace'
                              : activeSummary.type === 'TEAM'
                              ? 'Team channel'
                              : 'Group chat'
                          }`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowMessageSearch((p) => !p)}
                    title="Search Messages"
                    className={`p-2 rounded-lg border text-slate-600 hover:bg-slate-50 cursor-pointer ${
                      showMessageSearch ? 'border-blue-400 bg-blue-50 text-blue-600' : 'border-slate-200'
                    }`}
                  >
                    <Search className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStartCall('video')}
                    title="Start Video Call"
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 cursor-pointer transition-colors"
                  >
                    <Video className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStartCall('audio')}
                    title="Start Voice Call"
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-300 cursor-pointer transition-colors"
                  >
                    <Phone className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowContextPanel((p) => !p)}
                    title="Conversation Details"
                    className={`p-2 rounded-lg border text-slate-600 hover:bg-slate-50 cursor-pointer ${
                      showContextPanel ? 'border-blue-400 bg-blue-50 text-blue-600' : 'border-slate-200'
                    }`}
                  >
                    <Info className="w-4 h-4" />
                  </button>

                  <div className="relative">
                    <button
                      data-action-dropdown-trigger
                      aria-expanded={moreMenuOpen}
                      aria-label="More actions"
                      type="button"
                      onClick={() => setMoreMenuOpen((p) => !p)}
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {moreMenuOpen && (
                      <ActionDropdownPanel
                        onDismiss={() => setMoreMenuOpen(false)}
                        className="w-48 bg-white rounded-xl shadow-lg border border-slate-200 py-1 text-xs"
                      >
                          <button
                            type="button"
                            onClick={async () => {
                              setMoreMenuOpen(false);
                              await updateConversationPrefs(activeConvId, { isPinned: !activeSummary.isPinned });
                              loadConversations();
                            }}
                            className="w-full px-3.5 py-2 text-left hover:bg-slate-50 text-slate-700"
                          >
                            {activeSummary.isPinned ? 'Unpin Conversation' : 'Pin Conversation'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              setMoreMenuOpen(false);
                              await updateConversationPrefs(activeConvId, { isMuted: !activeSummary.isMuted });
                              loadConversations();
                            }}
                            className="w-full px-3.5 py-2 text-left hover:bg-slate-50 text-slate-700"
                          >
                            {activeSummary.isMuted ? 'Unmute Notifications' : 'Mute Notifications'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              setIsShareTaskOpen(true);
                            }}
                            className="w-full px-3.5 py-2 text-left hover:bg-slate-50 text-slate-700"
                          >
                            Share Existing Task
                          </button>
                        </ActionDropdownPanel>
                    )}
                  </div>
                </div>
              </div>

              {/* Search Messages Bar */}
              {showMessageSearch && (
                <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={msgSearchQuery}
                      onChange={(e) => handleMessageSearch(e.target.value)}
                      placeholder="Search messages in this conversation..."
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setShowMessageSearch(false);
                        setMsgSearchQuery('');
                        setMsgSearchResults([]);
                      }}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>
                  {msgSearchResults.length > 0 && (
                    <div className="max-h-32 overflow-y-auto space-y-1 text-xs">
                      {msgSearchResults.map((r) => (
                        <div key={r._id} className="p-2 rounded bg-white border border-slate-200">
                          <span className="font-semibold text-slate-800">{r.senderName}: </span>
                          <span className="text-slate-600">{r.content}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Message Thread */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/30">
                {hasMore && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={handleLoadOlder}
                      className="px-3 py-1 rounded-full border border-slate-200 bg-white text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Load older messages
                    </button>
                  </div>
                )}

                {loadingMessages && messages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No messages yet. Say hello to start the conversation!
                  </div>
                ) : (
                  groupedMessages.map((group) => (
                    <div key={group.dateLabel} className="space-y-3">
                      <div className="flex justify-center">
                        <span className="px-3 py-0.5 rounded-full bg-slate-100 text-[11px] font-medium text-slate-500">
                          {group.dateLabel}
                        </span>
                      </div>

                      {group.items.map((msg) => {
                        const isMine =
                          Boolean(currentEmployeeId) && msg.senderEmployeeId === currentEmployeeId;

                        if (msg.messageType === 'SYSTEM') {
                          const isVideoCall = msg.content.toLowerCase().includes('video call');
                          const isVoiceCall = msg.content.toLowerCase().includes('voice call');
                          if (isVideoCall || isVoiceCall) {
                            return (
                              <div
                                key={msg._id}
                                className={`flex items-start gap-2.5 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}
                              >
                                <div className="max-w-[75%] px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white shadow-2xs flex items-center gap-3">
                                  <div
                                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                      isVideoCall ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'
                                    }`}
                                  >
                                    {isVideoCall ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-slate-900">
                                      {isVideoCall ? 'Video Call' : 'Voice Call'}
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {msg.content} • {formatKolkataTime(msg.createdAt)}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleStartCall(isVideoCall ? 'video' : 'audio')}
                                    className="ml-2 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer"
                                  >
                                    Call back
                                  </button>
                                </div>
                              </div>
                            );
                          }
                          return (
                            <div key={msg._id} className="flex justify-center my-1">
                              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] text-slate-600">
                                <span className="font-medium">{msg.content}</span>
                                <span className="text-[10px] text-slate-400">
                                  {formatKolkataTime(msg.createdAt)}
                                </span>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={msg._id}
                            className={`group flex items-start gap-2.5 ${
                              isMine ? 'flex-row-reverse' : 'flex-row'
                            }`}
                          >
                            <div
                              className={`w-8 h-8 rounded-full font-bold text-[11px] flex items-center justify-center shrink-0 ${
                                isMine ? 'bg-blue-600 text-white' : 'bg-indigo-100 text-indigo-700'
                              }`}
                            >
                              {msg.senderName
                                .split(' ')
                                .map((n) => n[0])
                                .slice(0, 2)
                                .join('')}
                            </div>

                            <div className={`max-w-[75%] space-y-1 ${isMine ? 'items-end flex flex-col' : ''}`}>
                              <div className="flex items-center gap-2 text-[11px]">
                                {!isMine && <span className="font-semibold text-slate-800">{msg.senderName}</span>}
                                <span className="text-slate-400">{formatKolkataTime(msg.createdAt)}</span>
                                {msg.isEdited && <span className="text-slate-400 italic">(edited)</span>}
                              </div>

                              {/* Reply Quote */}
                              {msg.replyTo && (
                                <div className="px-2.5 py-1 rounded-lg bg-slate-100 border-l-2 border-blue-500 text-[11px] text-slate-600">
                                  <span className="font-semibold">{msg.replyTo.senderName}: </span>
                                  <span>{msg.replyTo.content}</span>
                                </div>
                              )}

                              {/* Bubble */}
                              <div
                                className={`relative px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
                                  isMine
                                    ? 'bg-blue-100 text-slate-900 rounded-tr-sm'
                                    : 'bg-slate-100 text-slate-800 rounded-tl-sm'
                                }`}
                              >
                                <p className="whitespace-pre-wrap">{msg.content}</p>

                                {/* Location Card */}
                                {msg.location && (
                                  <SharedLocationCard
                                    location={msg.location}
                                    onViewMap={() =>
                                      setViewLocationData({
                                        ...msg.location!,
                                        senderName: msg.senderName,
                                        sentAt: msg.createdAt,
                                      })
                                    }
                                  />
                                )}

                                {/* Attachments */}
                                {msg.attachments && msg.attachments.length > 0 && (
                                  <div className="mt-2 space-y-1.5">
                                    {msg.attachments.map((att) => (
                                      <a
                                        key={att._id}
                                        href={getChatAttachmentDownloadUrl(msg._id, att._id)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center justify-between gap-3 p-2 rounded-xl bg-white border border-slate-200 hover:border-blue-300 transition-colors"
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                            <FileText className="w-4 h-4" />
                                          </div>
                                          <div className="min-w-0">
                                            <div className="font-semibold text-slate-800 truncate">{att.fileName}</div>
                                            <div className="text-[10px] text-slate-400">{formatFileSize(att.sizeBytes)}</div>
                                          </div>
                                        </div>
                                        <Download className="w-4 h-4 text-slate-400 shrink-0" />
                                      </a>
                                    ))}
                                  </div>
                                )}

                                {/* Linked Task Card */}
                                {msg.linkedTask && (
                                  <Link
                                    href={`/tasks/${msg.linkedTask._id}`}
                                    className="mt-2 flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 transition-colors"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <CheckSquare className="w-4 h-4 text-purple-600 shrink-0" />
                                      <div className="min-w-0">
                                        <div className="font-semibold text-slate-900 truncate">
                                          Task • {msg.linkedTask.title}
                                        </div>
                                        <div className="text-[10px] text-slate-500">
                                          {msg.linkedTask.taskCode} • Due {msg.linkedTask.dueDate}
                                        </div>
                                      </div>
                                    </div>
                                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  </Link>
                                )}

                                {isMine && (
                                  <CheckCheck className="w-3 h-3 text-blue-600 inline-block ml-1.5 align-bottom" />
                                )}
                              </div>

                              {/* Reactions Row */}
                              {msg.reactions && msg.reactions.length > 0 && (
                                <div className="flex items-center gap-1 flex-wrap">
                                  {Object.entries(
                                    msg.reactions.reduce<Record<string, number>>((acc, r) => {
                                      acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                                      return acc;
                                    }, {})
                                  ).map(([emoji, count]) => (
                                    <button
                                      key={emoji}
                                      type="button"
                                      onClick={() => toggleMessageReaction(msg._id, emoji)}
                                      className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] hover:bg-slate-50 cursor-pointer"
                                    >
                                      {emoji} {count}
                                    </button>
                                  ))}
                                </div>
                              )}

                              {/* Hover Actions */}
                              {!msg.isDeleted && (
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-[10px] text-slate-400">
                                  <button
                                    type="button"
                                    onClick={() => toggleMessageReaction(msg._id, '👍')}
                                    className="p-1 hover:bg-slate-100 rounded cursor-pointer"
                                    title="React 👍"
                                  >
                                    👍
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setReplyTo(msg)}
                                    className="p-1 hover:bg-slate-100 rounded cursor-pointer"
                                    title="Reply"
                                  >
                                    <Reply className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => togglePinChatMessage(activeConvId, msg._id).then(() => loadActiveConversation(activeConvId))}
                                    className="p-1 hover:bg-slate-100 rounded cursor-pointer"
                                    title="Pin / Unpin"
                                  >
                                    <Pin className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigator.clipboard?.writeText(
                                        msg.location
                                          ? `${msg.location.latitude}, ${msg.location.longitude}`
                                          : msg.content
                                      )
                                    }
                                    className="p-1 hover:bg-slate-100 rounded cursor-pointer"
                                    title={msg.location ? 'Copy Coordinates' : 'Copy'}
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                  {isMine && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMsg(msg);
                                          setComposerText(msg.content);
                                        }}
                                        className="p-1 hover:bg-slate-100 rounded cursor-pointer"
                                        title="Edit"
                                      >
                                        <Edit2 className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => deleteChatMessage(msg._id)}
                                        className="p-1 hover:bg-rose-50 text-rose-500 rounded cursor-pointer"
                                        title="Remove"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Animated Typing Indicator (DM & Group/Team/Project) */}
              {typingText && (
                <div className="px-4 py-1.5 text-[11px] text-slate-500 bg-white border-t border-slate-100 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </span>
                  <span className="italic">{typingText}</span>
                </div>
              )}

              {/* Reply / Edit Banner */}
              {(replyTo || editingMsg) && (
                <div className="px-4 py-1.5 bg-blue-50 border-t border-blue-100 flex items-center justify-between text-xs">
                  <div className="truncate text-blue-800">
                    {editingMsg
                      ? `Editing message: "${editingMsg.content}"`
                      : `Replying to ${replyTo?.senderName}: "${replyTo?.content}"`}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTo(null);
                      setEditingMsg(null);
                      if (editingMsg) setComposerText('');
                    }}
                    className="p-0.5 text-blue-600 hover:text-blue-900"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Message Composer */}
              <form onSubmit={handleSend} className="p-3 border-t border-slate-200 bg-white relative">
                {/* Mention Picker */}
                {showMentionPicker && details?.members && (
                  <div
                    ref={mentionPopoverRef}
                    className="absolute bottom-14 left-4 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-30 max-h-44 overflow-y-auto text-xs"
                  >
                    {details.members.map((m) => (
                      <button
                        key={m.employeeId}
                        type="button"
                        onClick={() => {
                          setComposerText((t) => `${t}@${m.fullName} `);
                          setSelectedMentions((prev) => [
                            ...prev,
                            { employeeId: m.employeeId, employeeName: m.fullName },
                          ]);
                          setShowMentionPicker(false);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-blue-50 text-slate-800 font-medium"
                      >
                        @{m.fullName}
                      </button>
                    ))}
                  </div>
                )}

                {/* Emoji Picker */}
                {showEmojiPicker && (
                  <div
                    ref={emojiPopoverRef}
                    className="absolute bottom-14 right-14 bg-white border border-slate-200 rounded-xl shadow-lg p-2 z-30 flex gap-1.5"
                  >
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setComposerText((t) => `${t}${em}`);
                          setShowEmojiPicker(false);
                        }}
                        className="p-1.5 hover:bg-slate-100 rounded-lg text-base cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                {/* Attachment / Location Menu */}
                {showAttachmentMenu && (
                  <div
                    ref={attachPopoverRef}
                    className="absolute bottom-14 left-3 w-64 bg-white border border-slate-200 rounded-xl shadow-xl p-1.5 z-30 space-y-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachmentMenu(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-50 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Send File</div>
                        <div className="text-[10px] text-slate-500">Documents, images, etc.</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachmentMenu(false);
                        setIsShareCurrentLocationOpen(true);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-blue-50 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Send Current Location</div>
                        <div className="text-[10px] text-slate-500">Share your live location once</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachmentMenu(false);
                        setIsChooseLocationOpen(true);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-indigo-50 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <MapIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Choose Location on Map</div>
                        <div className="text-[10px] text-slate-500">Select a place and share</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachmentMenu(false);
                        setIsShareTaskOpen(true);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg hover:bg-purple-50 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                        <CheckSquare className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-900">Share Task</div>
                        <div className="text-[10px] text-slate-500">Share an existing task</div>
                      </div>
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-400">
                  <button
                    ref={attachLeftBtnRef}
                    type="button"
                    onClick={() => setShowAttachmentMenu((p) => !p)}
                    title="Add Attachment or Location"
                    className={`p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer ${
                      showAttachmentMenu ? 'bg-blue-50 text-blue-600' : 'text-slate-500'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  <input
                    type="text"
                    value={composerText}
                    onChange={(e) => handleComposerChange(e.target.value)}
                    placeholder={`Message ${activeSummary.type === 'DIRECT' ? activeSummary.name : `# ${activeSummary.name}`}...`}
                    className="flex-1 text-xs bg-transparent outline-none text-slate-800 placeholder:text-slate-400"
                  />

                  <button
                    ref={mentionBtnRef}
                    type="button"
                    onClick={() => setShowMentionPicker((p) => !p)}
                    title="Mention Employee (@)"
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                  >
                    <AtSign className="w-4 h-4" />
                  </button>

                  <button
                    ref={emojiBtnRef}
                    type="button"
                    onClick={() => setShowEmojiPicker((p) => !p)}
                    title="Insert Emoji"
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    ref={attachRightBtnRef}
                    type="button"
                    onClick={() => setShowAttachmentMenu((p) => !p)}
                    title="Attach File or Location"
                    className={`p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer ${
                      showAttachmentMenu ? 'bg-blue-50 text-blue-600' : 'text-slate-500'
                    }`}
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>

                  <button
                    type="submit"
                    disabled={sending || !composerText.trim()}
                    className="p-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* RIGHT PANEL: Conversation Context */}
        {showContextPanel && activeConvId && details && (
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xs p-4 overflow-y-auto space-y-4">
            {/* Project Context (for Project Chats) */}
            {details.projectContext && (
              <div className="space-y-2 pb-3 border-b border-slate-100">
                <div className="text-xs font-bold text-slate-800">Project Context</div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-900">{details.projectContext.title}</div>
                  {details.projectContext.clientName && (
                    <div className="text-[11px] text-slate-500">Client: {details.projectContext.clientName}</div>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-semibold">
                      {details.projectContext.status}
                    </span>
                    <Link
                      href={`/projects/${details.projectContext._id}`}
                      className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-1"
                    >
                      View Project <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Members */}
            <div className="space-y-2 pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>Members ({details.members.length})</span>
                {details.members.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllMembers((p) => !p)}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    {showAllMembers ? 'Collapse' : 'View All'}
                  </button>
                )}
              </div>
              {showAllMembers ? (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {details.members.map((m) => (
                    <div key={m.employeeId} className="flex items-center justify-between text-xs py-1">
                      <span className="font-medium text-slate-800 truncate">{m.fullName}</span>
                      <span className="text-[10px] text-slate-400">{m.role}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center -space-x-1.5 overflow-hidden py-1">
                  {details.members.slice(0, 6).map((m) => (
                    <div
                      key={m.employeeId}
                      title={`${m.fullName} (${m.role})`}
                      className="w-7 h-7 rounded-full ring-2 ring-white bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center"
                    >
                      {m.fullName
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Shared Files */}
            <div className="space-y-2 pb-3 border-b border-slate-100">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>Shared Files ({details.sharedFiles.length})</span>
                {details.sharedFiles.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllFiles((p) => !p)}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    {showAllFiles ? 'Show Less' : 'View All'}
                  </button>
                )}
              </div>
              {details.sharedFiles.length === 0 ? (
                <div className="text-[11px] text-slate-400">No files shared yet.</div>
              ) : (
                <div className="space-y-1.5">
                  {(showAllFiles ? details.sharedFiles : details.sharedFiles.slice(0, 3)).map((f) => (
                    <a
                      key={f.attachmentId}
                      href={getChatAttachmentDownloadUrl(f.messageId, f.attachmentId)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-100 hover:bg-slate-50 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate">{f.fileName}</div>
                        <div className="text-[10px] text-slate-400">{formatFileSize(f.sizeBytes)}</div>
                      </div>
                      <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Linked Tasks */}
            {details.linkedTasks.length > 0 && (
              <div className="space-y-2 pb-3 border-b border-slate-100">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>Linked Tasks ({details.linkedTasks.length})</span>
                  {details.linkedTasks.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTasks((p) => !p)}
                      className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      {showAllTasks ? 'Show Less' : 'View All'}
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {(showAllTasks ? details.linkedTasks : details.linkedTasks.slice(0, 3)).map((t) => (
                    <Link
                      key={t._id}
                      href={`/tasks/${t._id}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-100 hover:bg-slate-50 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate">{t.title}</div>
                        <div className="text-[10px] text-slate-400">Due: {t.dueDate}</div>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold shrink-0">
                        {t.status}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Pinned Messages */}
            <div className="space-y-2 pb-3 border-b border-slate-100">
              <div className="text-xs font-bold text-slate-800">
                Pinned Messages ({details.pinnedMessages.length})
              </div>
              {details.pinnedMessages.length === 0 ? (
                <div className="text-[11px] text-slate-400">No pinned messages.</div>
              ) : (
                <div className="space-y-1.5">
                  {details.pinnedMessages.map((p) => (
                    <div key={p._id} className="p-2 rounded-lg bg-blue-50/60 border border-blue-100 text-[11px] text-slate-700">
                      <span className="font-semibold">{p.senderName}: </span>
                      <span>{p.content}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Mute Notifications */}
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-semibold text-slate-700">
                <BellOff className="w-4 h-4 text-slate-500" />
                Mute Notifications
              </span>
              <input
                type="checkbox"
                checked={details.conversation.isMuted}
                onChange={async (e) => {
                  await updateConversationPrefs(activeConvId, { isMuted: e.target.checked });
                  setDetails((prev) =>
                    prev
                      ? { ...prev, conversation: { ...prev.conversation, isMuted: e.target.checked } }
                      : prev
                  );
                  loadConversations();
                }}
                className="rounded border-slate-300 text-blue-600 cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-1">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Only participants can view this conversation.</span>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <NewChatModal
        isOpen={isNewChatOpen}
        employees={employees}
        currentEmployeeId={currentEmployeeId}
        onClose={() => setIsNewChatOpen(false)}
        onSelectEmployee={async (empId) => {
          const res = await createOrOpenConversation({ type: 'DIRECT', targetEmployeeId: empId });
          await loadConversations();
          setActiveConvId(res.conversationId);
        }}
      />

      <CreateGroupChatModal
        isOpen={isCreateGroupOpen}
        employees={employees}
        currentEmployeeId={currentEmployeeId}
        onClose={() => setIsCreateGroupOpen(false)}
        onCreateGroup={async (payload) => {
          const res = await createOrOpenConversation({ type: 'GROUP', ...payload });
          await loadConversations();
          setActiveConvId(res.conversationId);
        }}
      />

      <ShareTaskModal
        isOpen={isShareTaskOpen}
        tasks={tasksList}
        onClose={() => setIsShareTaskOpen(false)}
        onShareTask={handleShareTask}
      />

      <ShareCurrentLocationModal
        open={isShareCurrentLocationOpen}
        onClose={() => setIsShareCurrentLocationOpen(false)}
        onSwitchToManual={() => setIsChooseLocationOpen(true)}
        onSendLocation={handleSendLocation}
      />

      <ChooseLocationMapModal
        open={isChooseLocationOpen}
        onClose={() => setIsChooseLocationOpen(false)}
        onSendLocation={handleSendLocation}
      />

      <ViewLocationModal
        location={viewLocationData}
        onClose={() => setViewLocationData(null)}
      />

      <ChatCallOverlay
        call={activeCall}
        incomingSignals={incomingCallSignals}
        onConsumeSignals={() => setIncomingCallSignals([])}
        onAcceptIncoming={async () => {
          if (!activeCall) return;
          setActiveCall({ ...activeCall, status: 'connecting' });
          await sendCallSignal(activeCall.conversationId, {
            signalType: 'call_accept',
            callType: activeCall.callType,
            targetEmployeeId: activeCall.peerEmployeeId,
          }).catch(() => {});
        }}
        onConnected={() => {
          setActiveCall((prev) => (prev ? { ...prev, status: 'connected' } : prev));
        }}
        onEndCall={(durationSec: number) => {
          const endingCall = activeCall;
          // Close the call popup immediately on first tap
          setIncomingCallSignals([]);
          setActiveCall(null);

          if (endingCall) {
            void (async () => {
              await sendCallSignal(endingCall.conversationId, {
                signalType:
                  endingCall.direction === 'incoming' && endingCall.status === 'ringing'
                    ? 'call_reject'
                    : 'call_end',
                callType: endingCall.callType,
                targetEmployeeId: endingCall.peerEmployeeId,
                data: { durationSec },
              }).catch(() => {});
              if (activeConvId === endingCall.conversationId) {
                await Promise.all([loadActiveConversation(activeConvId), loadConversations()]);
              }
            })();
          }
        }}
      />
    </div>
  );
}
