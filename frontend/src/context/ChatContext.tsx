'use client';

/**
 * Dream Byte Solutions — Internal Chat Context & State Management
 * Phase 2 — Step 2.10 Complete Internal Chat Frontend UI
 *
 * Implements strict ReBAC: only members can access conversations and messages.
 * Maps role preview to canonical fictional employee identities.
 */

import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
} from 'react';
import {
  ChatConversation,
  ChatMessage,
  ChatMember,
  ChatFilterCategory,
  SendMessageInput,
  CreateGroupInput,
} from '@/types/chat';
import {
  INITIAL_CHAT_CONVERSATIONS,
  INITIAL_CHAT_MESSAGES,
} from '@/mocks/chat';
import {
  getCanonicalActorForRole,
  getDirectConversationId,
  isUserMemberOfConversation,
  formatMessageTime,
  CanonicalChatActor,
} from '@/lib/chatSelectors';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useTeam } from '@/context/TeamContext';
import { useProjects } from '@/context/ProjectContext';

interface ChatContextType {
  conversations: ChatConversation[];
  filteredConversations: ChatConversation[];
  activeConversationId: string | null;
  activeConversation: ChatConversation | null;
  activeMessages: ChatMessage[];
  filterCategory: ChatFilterCategory;
  setFilterCategory: (cat: ChatFilterCategory) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  totalUnreadCount: number;
  currentActor: CanonicalChatActor;
  selectConversation: (conversationId: string | null) => void;
  openOrCreateDirectConversation: (
    targetEmployeeId: string
  ) => { success: boolean; conversationId?: string; error?: string };
  createGroupConversation: (
    input: CreateGroupInput
  ) => { success: boolean; conversationId?: string; error?: string };
  openOrCreateTeamConversation: (
    teamId: string
  ) => { success: boolean; conversationId?: string; error?: string };
  openOrCreateProjectConversation: (
    projectId: string
  ) => { success: boolean; conversationId?: string; error?: string };
  sendMessage: (
    input: SendMessageInput
  ) => { success: boolean; message?: ChatMessage; error?: string };
  markConversationRead: (conversationId: string) => void;
  addMemberToConversation: (conversationId: string, employeeId: string) => void;
  removeMemberFromConversation: (
    conversationId: string,
    employeeId: string,
    reason?: string
  ) => void;
  updateGroupInfo: (
    conversationId: string,
    name: string,
    description?: string
  ) => void;
  searchMessagesInConversation: (
    conversationId: string,
    query: string
  ) => ChatMessage[];
  getUnreadCountForConversation: (conversationId: string) => number;
  canManageConversation: (conversation: ChatConversation) => boolean;
  isAuthorizedForConversation: (conversationId: string) => boolean;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { role } = useRolePreview();
  const { employees, teams } = useTeam();
  const { projects } = useProjects();

  const currentActor = useMemo(() => getCanonicalActorForRole(role), [role]);

  const [conversations, setConversations] = useState<ChatConversation[]>(
    INITIAL_CHAT_CONVERSATIONS
  );
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [filterCategory, setFilterCategory] = useState<ChatFilterCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // When preview identity changes, deselect active conversation if unauthorized
  useEffect(() => {
    if (activeConversationId) {
      const activeConv = conversations.find((c) => c.id === activeConversationId);
      if (activeConv && !isUserMemberOfConversation(activeConv, currentActor.id)) {
        setActiveConversationId(null);
      }
    }
  }, [currentActor.id, activeConversationId, conversations]);

  // ReBAC: Conversations visible strictly to members
  const visibleConversations = useMemo(() => {
    return conversations.filter((conv) =>
      isUserMemberOfConversation(conv, currentActor.id)
    );
  }, [conversations, currentActor.id]);

  // Check authorization for a specific conversation
  const isAuthorizedForConversation = useCallback(
    (convId: string): boolean => {
      const conv = conversations.find((c) => c.id === convId);
      if (!conv) return false;
      return isUserMemberOfConversation(conv, currentActor.id);
    },
    [conversations, currentActor.id]
  );

  // Active conversation resolution
  const activeConversation = useMemo(() => {
    if (!activeConversationId) return null;
    const conv = visibleConversations.find((c) => c.id === activeConversationId);
    return conv || null;
  }, [activeConversationId, visibleConversations]);

  // Active messages stream for the selected conversation
  const activeMessages = useMemo(() => {
    if (!activeConversation) return [];
    return messages
      .filter((m) => m.conversationId === activeConversation.id)
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
  }, [activeConversation, messages]);

  // Calculate unread count for a conversation relative to current actor
  const getUnreadCountForConversation = useCallback(
    (conversationId: string): number => {
      const conv = conversations.find((c) => c.id === conversationId);
      if (!conv) return 0;
      const member = conv.members.find((m) => m.employeeId === currentActor.id);
      if (!member) return 0;

      const lastReadTime = member.lastReadAt
        ? new Date(member.lastReadAt).getTime()
        : 0;

      return messages.filter(
        (m) =>
          m.conversationId === conversationId &&
          m.senderId !== currentActor.id &&
          new Date(m.createdAt).getTime() > lastReadTime
      ).length;
    },
    [conversations, messages, currentActor.id]
  );

  // Total unread count across all visible conversations
  const totalUnreadCount = useMemo(() => {
    return visibleConversations.reduce((sum, conv) => {
      return sum + getUnreadCountForConversation(conv.id);
    }, 0);
  }, [visibleConversations, getUnreadCountForConversation]);

  // Mark conversation read
  const markConversationRead = useCallback(
    (conversationId: string) => {
      const nowIso = new Date().toISOString();

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;

          const updatedMembers = c.members.map((m) => {
            if (m.employeeId !== currentActor.id) return m;
            return {
              ...m,
              lastReadAt: nowIso,
            };
          });

          return {
            ...c,
            members: updatedMembers,
          };
        })
      );
    },
    [currentActor.id]
  );

  // Select active conversation and automatically mark it read
  const selectConversation = useCallback(
    (conversationId: string | null) => {
      setActiveConversationId(conversationId);
      if (conversationId) {
        markConversationRead(conversationId);
      }
    },
    [markConversationRead]
  );

  // Filtered conversations by category & search query
  const filteredConversations = useMemo(() => {
    let result = visibleConversations;

    // Filter by Category
    if (filterCategory === 'DIRECT') {
      result = result.filter((c) => c.type === 'DIRECT');
    } else if (filterCategory === 'GROUP') {
      result = result.filter((c) => c.type === 'GROUP');
    } else if (filterCategory === 'TEAM') {
      result = result.filter((c) => c.type === 'TEAM');
    } else if (filterCategory === 'PROJECT') {
      result = result.filter((c) => c.type === 'PROJECT');
    } else if (filterCategory === 'UNREAD') {
      result = result.filter(
        (c) => getUnreadCountForConversation(c.id) > 0
      );
    }

    // Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((c) => {
        const nameMatch = c.name.toLowerCase().includes(q);
        const descMatch = c.description?.toLowerCase().includes(q);
        const teamMatch = c.teamName?.toLowerCase().includes(q);
        const prjMatch =
          c.projectName?.toLowerCase().includes(q) ||
          c.projectCode?.toLowerCase().includes(q);
        const memberMatch = c.members.some((m) =>
          m.fullName.toLowerCase().includes(q)
        );
        return nameMatch || descMatch || teamMatch || prjMatch || memberMatch;
      });
    }

    // Sort by last active descending
    return result.sort(
      (a, b) =>
        new Date(b.lastMessageAt).getTime() -
        new Date(a.lastMessageAt).getTime()
    );
  }, [
    visibleConversations,
    filterCategory,
    searchQuery,
    getUnreadCountForConversation,
  ]);

  // Open or Create Direct Conversation
  const openOrCreateDirectConversation = useCallback(
    (
      targetEmployeeId: string
    ): { success: boolean; conversationId?: string; error?: string } => {
      if (targetEmployeeId === currentActor.id) {
        return {
          success: false,
          error: 'Self-messaging is not supported. Please select another colleague.',
        };
      }

      const targetEmp = employees.find((e) => e.id === targetEmployeeId);
      if (!targetEmp) {
        return {
          success: false,
          error: 'The requested colleague profile could not be found.',
        };
      }

      const directId = getDirectConversationId(currentActor.id, targetEmp.id);
      const existing = conversations.find((c) => c.id === directId);

      if (existing) {
        selectConversation(existing.id);
        return { success: true, conversationId: existing.id };
      }

      // Create new direct conversation
      const nowIso = new Date().toISOString();
      const newConv: ChatConversation = {
        id: directId,
        type: 'DIRECT',
        name: targetEmp.fullName,
        description: `Direct chat between ${currentActor.name} and ${targetEmp.fullName}.`,
        memberIds: [currentActor.id, targetEmp.id],
        members: [
          {
            employeeId: currentActor.id,
            fullName: currentActor.name,
            designation: currentActor.designation,
            department: currentActor.department,
            role: 'ADMIN',
            joinedAt: nowIso.slice(0, 10),
            lastReadAt: nowIso,
          },
          {
            employeeId: targetEmp.id,
            fullName: targetEmp.fullName,
            designation: targetEmp.designation,
            department: targetEmp.department,
            role: 'ADMIN',
            joinedAt: nowIso.slice(0, 10),
          },
        ],
        creatorId: currentActor.id,
        lastMessageAt: nowIso,
        lastMessagePreview: 'Conversation started.',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setConversations((prev) => [newConv, ...prev]);
      selectConversation(newConv.id);
      return { success: true, conversationId: newConv.id };
    },
    [currentActor, employees, conversations, selectConversation]
  );

  // Create Group Conversation
  const createGroupConversation = useCallback(
    (
      input: CreateGroupInput
    ): { success: boolean; conversationId?: string; error?: string } => {
      if (!input.name.trim()) {
        return { success: false, error: 'Group name is required.' };
      }
      if (!input.participantIds || input.participantIds.length === 0) {
        return {
          success: false,
          error: 'Please select at least one other participant.',
        };
      }

      const allMemberIds = Array.from(
        new Set([currentActor.id, ...input.participantIds])
      );

      const memberObjects: ChatMember[] = allMemberIds.map((empId) => {
        if (empId === currentActor.id) {
          return {
            employeeId: currentActor.id,
            fullName: currentActor.name,
            designation: currentActor.designation,
            department: currentActor.department,
            role: 'ADMIN',
            joinedAt: new Date().toISOString().slice(0, 10),
            lastReadAt: new Date().toISOString(),
          };
        }
        const emp = employees.find((e) => e.id === empId);
        return {
          employeeId: empId,
          fullName: emp ? emp.fullName : 'Team Member',
          designation: emp?.designation,
          department: emp?.department,
          role: 'MEMBER',
          joinedAt: new Date().toISOString().slice(0, 10),
        };
      });

      const groupId = `conv-group-${Date.now().toString().slice(-6)}`;
      const nowIso = new Date().toISOString();

      const newGroup: ChatConversation = {
        id: groupId,
        type: 'GROUP',
        name: input.name.trim(),
        description: input.description?.trim() || undefined,
        memberIds: allMemberIds,
        members: memberObjects,
        creatorId: currentActor.id,
        lastMessageAt: nowIso,
        lastMessagePreview: `Group created by ${currentActor.name}.`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const systemMsg: ChatMessage = {
        id: `msg-${groupId}-init`,
        conversationId: groupId,
        senderId: 'system',
        senderName: 'System',
        content: `${currentActor.name} created the group "${input.name.trim()}".`,
        messageType: 'SYSTEM',
        createdAt: nowIso,
        timestamp: formatMessageTime(nowIso),
      };

      setConversations((prev) => [newGroup, ...prev]);
      setMessages((prev) => [...prev, systemMsg]);
      selectConversation(newGroup.id);

      return { success: true, conversationId: newGroup.id };
    },
    [currentActor, employees, selectConversation]
  );

  // Open or Create Team Conversation
  const openOrCreateTeamConversation = useCallback(
    (
      teamId: string
    ): { success: boolean; conversationId?: string; error?: string } => {
      const team = teams.find((t) => t.id === teamId);
      if (!team) {
        return { success: false, error: 'Team not found.' };
      }

      // Check if current actor belongs to this team
      const isMember = team.memberEmployeeIds.includes(currentActor.id);
      if (!isMember && role !== 'SUPER_ADMIN') {
        return {
          success: false,
          error: 'Access restricted: you are not assigned to this team squad.',
        };
      }

      const teamConvId = `conv-${team.id}`;
      const existing = conversations.find((c) => c.id === teamConvId);

      if (existing) {
        selectConversation(existing.id);
        return { success: true, conversationId: existing.id };
      }

      // Initialize team conversation
      const nowIso = new Date().toISOString();
      const memberObjects: ChatMember[] = team.memberEmployeeIds.map((mId: string) => {
        const emp = employees.find((e) => e.id === mId);
        return {
          employeeId: mId,
          fullName: emp ? emp.fullName : 'Team Member',
          designation: emp?.designation,
          department: emp?.department,
          role: mId === team.leadEmployeeId ? 'ADMIN' : 'MEMBER',
          joinedAt: nowIso.slice(0, 10),
          lastReadAt: mId === currentActor.id ? nowIso : undefined,
        };
      });

      const newTeamConv: ChatConversation = {
        id: teamConvId,
        type: 'TEAM',
        name: team.name,
        description: `Official channel for ${team.name}. ${team.description || ''}`,
        teamId: team.id,
        teamName: team.name,
        memberIds: team.memberEmployeeIds,
        members: memberObjects,
        creatorId: team.leadEmployeeId || currentActor.id,
        lastMessageAt: nowIso,
        lastMessagePreview: `Team chat provisioned.`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setConversations((prev) => [newTeamConv, ...prev]);
      selectConversation(newTeamConv.id);
      return { success: true, conversationId: newTeamConv.id };
    },
    [teams, currentActor, role, employees, conversations, selectConversation]
  );

  // Open or Create Project Conversation
  const openOrCreateProjectConversation = useCallback(
    (
      projectId: string
    ): { success: boolean; conversationId?: string; error?: string } => {
      const project = projects.find((p) => p.id === projectId);
      if (!project) {
        return { success: false, error: 'Project not found.' };
      }

      // Project membership check
      const isMember =
        project.projectManagerId === currentActor.id ||
        project.members.some((m) => m.employeeId === currentActor.id);

      if (!isMember && role !== 'SUPER_ADMIN') {
        return {
          success: false,
          error: 'Access restricted: you are not assigned to this project team.',
        };
      }

      const prjConvId = project.chatConversationId || `conv-${project.id}`;
      const existing = conversations.find((c) => c.id === prjConvId);

      if (existing) {
        selectConversation(existing.id);
        return { success: true, conversationId: existing.id };
      }

      // Initialize project conversation
      const nowIso = new Date().toISOString();
      const allMemberIds = Array.from(
        new Set([
          project.projectManagerId,
          ...project.members.map((m) => m.employeeId),
        ])
      );

      const memberObjects: ChatMember[] = allMemberIds.map((mId) => {
        const emp = employees.find((e) => e.id === mId);
        return {
          employeeId: mId,
          fullName: emp ? emp.fullName : 'Project Member',
          designation: emp?.designation,
          department: emp?.department,
          role: mId === project.projectManagerId ? 'ADMIN' : 'MEMBER',
          joinedAt: nowIso.slice(0, 10),
          lastReadAt: mId === currentActor.id ? nowIso : undefined,
        };
      });

      const newPrjConv: ChatConversation = {
        id: prjConvId,
        type: 'PROJECT',
        name: `Project: ${project.name}`,
        description: `Dedicated discussion thread for ${project.projectCode} (${project.name}).`,
        projectId: project.id,
        projectCode: project.projectCode,
        projectName: project.name,
        memberIds: allMemberIds,
        members: memberObjects,
        creatorId: project.projectManagerId,
        lastMessageAt: nowIso,
        lastMessagePreview: `Project chat provisioned for ${project.projectCode}.`,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setConversations((prev) => [newPrjConv, ...prev]);
      selectConversation(newPrjConv.id);
      return { success: true, conversationId: newPrjConv.id };
    },
    [projects, currentActor, role, employees, conversations, selectConversation]
  );

  // Send Message
  const sendMessage = useCallback(
    (
      input: SendMessageInput
    ): { success: boolean; message?: ChatMessage; error?: string } => {
      const conv = conversations.find((c) => c.id === input.conversationId);
      if (!conv) {
        return { success: false, error: 'Conversation not found.' };
      }
      if (!isUserMemberOfConversation(conv, currentActor.id)) {
        return {
          success: false,
          error: 'You do not have permission to send messages in this conversation.',
        };
      }
      if (!input.content.trim() && (!input.attachments || input.attachments.length === 0)) {
        return { success: false, error: 'Cannot send an empty message.' };
      }

      const nowIso = new Date().toISOString();
      const msgId = `msg-${Date.now()}`;

      const newMsg: ChatMessage = {
        id: msgId,
        conversationId: input.conversationId,
        senderId: currentActor.id,
        senderName: currentActor.name,
        content: input.content.trim(),
        messageType:
          input.attachments && input.attachments.length > 0 ? 'ATTACHMENT' : 'TEXT',
        attachments: input.attachments,
        replyToMessageId: input.replyToMessageId,
        createdAt: nowIso,
        timestamp: formatMessageTime(nowIso),
      };

      const previewText =
        input.content.trim() ||
        (input.attachments && input.attachments.length > 0
          ? `[Attachment: ${input.attachments[0].fileName}]`
          : 'New message');

      setMessages((prev) => [...prev, newMsg]);

      // Update conversation last message timestamp & preview
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== input.conversationId) return c;

          const updatedMembers = c.members.map((m) => {
            if (m.employeeId === currentActor.id) {
              return {
                ...m,
                lastReadAt: nowIso,
                lastReadMessageId: msgId,
              };
            }
            return m;
          });

          return {
            ...c,
            members: updatedMembers,
            lastMessageAt: nowIso,
            lastMessagePreview: previewText,
            updatedAt: nowIso,
          };
        })
      );

      return { success: true, message: newMsg };
    },
    [conversations, currentActor]
  );

  // Add Member to Conversation (Groups)
  const addMemberToConversation = useCallback(
    (conversationId: string, employeeId: string) => {
      const emp = employees.find((e) => e.id === employeeId);
      if (!emp) return;

      const nowIso = new Date().toISOString();

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          if (c.memberIds.includes(employeeId)) return c;

          const newMember: ChatMember = {
            employeeId,
            fullName: emp.fullName,
            designation: emp.designation,
            department: emp.department,
            role: 'MEMBER',
            joinedAt: nowIso.slice(0, 10),
          };

          return {
            ...c,
            memberIds: [...c.memberIds, employeeId],
            members: [...c.members, newMember],
          };
        })
      );

      // System notification message
      const sysMsg: ChatMessage = {
        id: `msg-${conversationId}-add-${Date.now()}`,
        conversationId,
        senderId: 'system',
        senderName: 'System',
        content: `${currentActor.name} added ${emp.fullName} to the conversation.`,
        messageType: 'SYSTEM',
        createdAt: nowIso,
        timestamp: formatMessageTime(nowIso),
      };

      setMessages((prev) => [...prev, sysMsg]);
    },
    [employees, currentActor]
  );

  // Remove Member from Conversation (Groups)
  const removeMemberFromConversation = useCallback(
    (conversationId: string, employeeId: string, reason?: string) => {
      const emp = employees.find((e) => e.id === employeeId);
      const nowIso = new Date().toISOString();

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          return {
            ...c,
            memberIds: c.memberIds.filter((id) => id !== employeeId),
            members: c.members.filter((m) => m.employeeId !== employeeId),
          };
        })
      );

      // System notification message
      const sysMsg: ChatMessage = {
        id: `msg-${conversationId}-rem-${Date.now()}`,
        conversationId,
        senderId: 'system',
        senderName: 'System',
        content: `${currentActor.name} removed ${
          emp?.fullName || 'a member'
        } from the conversation.${reason ? ` Reason: ${reason}` : ''}`,
        messageType: 'SYSTEM',
        createdAt: nowIso,
        timestamp: formatMessageTime(nowIso),
      };

      setMessages((prev) => [...prev, sysMsg]);
    },
    [employees, currentActor]
  );

  // Update Group Info
  const updateGroupInfo = useCallback(
    (conversationId: string, name: string, description?: string) => {
      if (!name.trim()) return;

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          return {
            ...c,
            name: name.trim(),
            description: description?.trim() || undefined,
            updatedAt: new Date().toISOString(),
          };
        })
      );
    },
    []
  );

  // Search Messages within Active Conversation
  const searchMessagesInConversation = useCallback(
    (conversationId: string, query: string): ChatMessage[] => {
      if (!query.trim()) return [];
      const q = query.toLowerCase().trim();
      return messages.filter(
        (m) =>
          m.conversationId === conversationId &&
          m.content.toLowerCase().includes(q)
      );
    },
    [messages]
  );

  // Can manage conversation
  const canManageConversation = useCallback(
    (conv: ChatConversation): boolean => {
      if (conv.type === 'DIRECT') return false;
      const member = conv.members.find((m) => m.employeeId === currentActor.id);
      return member?.role === 'ADMIN' || conv.creatorId === currentActor.id;
    },
    [currentActor.id]
  );

  return (
    <ChatContext.Provider
      value={{
        conversations: visibleConversations,
        filteredConversations,
        activeConversationId,
        activeConversation,
        activeMessages,
        filterCategory,
        setFilterCategory,
        searchQuery,
        setSearchQuery,
        totalUnreadCount,
        currentActor,
        selectConversation,
        openOrCreateDirectConversation,
        createGroupConversation,
        openOrCreateTeamConversation,
        openOrCreateProjectConversation,
        sendMessage,
        markConversationRead,
        addMemberToConversation,
        removeMemberFromConversation,
        updateGroupInfo,
        searchMessagesInConversation,
        getUnreadCountForConversation,
        canManageConversation,
        isAuthorizedForConversation,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
}
