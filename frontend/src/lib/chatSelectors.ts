/**
 * Dream Byte Solutions — Internal Chat Selectors & Helpers
 * Timezone: Asia/Kolkata (IST)
 */

import { UserRole } from '@dream-byte/shared';
import {
  ChatConversation,
  ChatMessage,
  ChatMember,
} from '@/types/chat';

export interface CanonicalChatActor {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  designation: string;
  department: string;
}

/**
 * Maps preview role to one canonical fictional employee identity
 */
export function getCanonicalActorForRole(role: UserRole): CanonicalChatActor {
  switch (role) {
    case 'SUPER_ADMIN':
      return {
        id: 'emp-aditya',
        name: 'Aditya Sharma',
        email: 'aditya.admin@dreambytesolutions.com',
        role: 'SUPER_ADMIN',
        designation: 'Chief Technology Officer',
        department: 'Development',
      };
    case 'SALES_MANAGER':
      return {
        id: 'emp-priya',
        name: 'Priya Verma',
        email: 'priya.v@dreambytesolutions.com',
        role: 'SALES_MANAGER',
        designation: 'Head of Sales & Deals',
        department: 'Sales & Business Development',
      };
    case 'PROJECT_MANAGER':
      return {
        id: 'emp-rohan',
        name: 'Rohan Mehta',
        email: 'rohan.m@dreambytesolutions.com',
        role: 'PROJECT_MANAGER',
        designation: 'Senior Delivery Manager',
        department: 'Project Operations',
      };
    case 'EMPLOYEE':
      return {
        id: 'emp-ananya',
        name: 'Ananya Gupta',
        email: 'ananya.g@dreambytesolutions.com',
        role: 'EMPLOYEE',
        designation: 'Operations & Sales Executive',
        department: 'Sales & Business Development',
      };
    case 'HR':
      return {
        id: 'emp-neha',
        name: 'Neha Kapoor',
        email: 'neha.k@dreambytesolutions.com',
        role: 'HR',
        designation: 'Talent Acquisition & HR Lead',
        department: 'Human Resources',
      };
    case 'FINANCE':
      return {
        id: 'emp-vikram',
        name: 'Vikram Malhotra',
        email: 'vikram.m@dreambytesolutions.com',
        role: 'FINANCE',
        designation: 'Finance & Accounts Lead',
        department: 'Finance',
      };
    default:
      return {
        id: 'emp-aditya',
        name: 'Aditya Sharma',
        email: 'aditya.admin@dreambytesolutions.com',
        role: 'SUPER_ADMIN',
        designation: 'Chief Technology Officer',
        department: 'Development',
      };
  }
}

/**
 * Generates deterministic direct conversation ID from two employee IDs
 */
export function getDirectConversationId(empA: string, empB: string): string {
  const sorted = [empA, empB].sort();
  return `conv-direct-${sorted[0]}-${sorted[1]}`;
}

/**
 * Pure relationship check (ReBAC) for conversation access
 */
export function isUserMemberOfConversation(
  conversation: ChatConversation,
  userId: string
): boolean {
  if (!conversation || !userId) return false;
  return conversation.memberIds.includes(userId);
}

/**
 * Resolves the display name for a conversation from the perspective of current user
 */
export function getConversationDisplayName(
  conversation: ChatConversation,
  currentUserId: string
): string {
  if (conversation.type === 'DIRECT') {
    const otherMember = conversation.members.find((m) => m.employeeId !== currentUserId);
    return otherMember ? otherMember.fullName : conversation.name || 'Direct Message';
  }
  return conversation.name;
}

/**
 * Formats file size in readable units
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Formats message timestamp into human-readable IST time
 */
export function formatMessageTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '10:00 AM';
  }
}

/**
 * Formats conversation last active time
 */
export function formatConversationTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    if (isToday) {
      return formatMessageTime(isoString);
    }

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday =
      d.getDate() === yesterday.getDate() &&
      d.getMonth() === yesterday.getMonth() &&
      d.getFullYear() === yesterday.getFullYear();

    if (isYesterday) {
      return 'Yesterday';
    }

    return d.toLocaleDateString('en-GB', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return '';
  }
}

/**
 * Groups messages by date separator (e.g. "Today", "Yesterday", "21 Nov 2026")
 */
export function groupMessagesByDate(
  messages: ChatMessage[]
): { dateLabel: string; messages: ChatMessage[] }[] {
  const groups: { [key: string]: ChatMessage[] } = {};

  for (const msg of messages) {
    const dateObj = new Date(msg.createdAt);
    const now = new Date();

    const isToday =
      dateObj.getDate() === now.getDate() &&
      dateObj.getMonth() === now.getMonth() &&
      dateObj.getFullYear() === now.getFullYear();

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday =
      dateObj.getDate() === yesterday.getDate() &&
      dateObj.getMonth() === yesterday.getMonth() &&
      dateObj.getFullYear() === yesterday.getFullYear();

    let label = '';
    if (isToday) {
      label = 'Today';
    } else if (isYesterday) {
      label = 'Yesterday';
    } else {
      label = dateObj.toLocaleDateString('en-GB', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }

    if (!groups[label]) {
      groups[label] = [];
    }
    groups[label].push(msg);
  }

  return Object.keys(groups).map((dateLabel) => ({
    dateLabel,
    messages: groups[dateLabel],
  }));
}
