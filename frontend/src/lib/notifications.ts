/**
 * Smart Notification System for Dream Byte Solutions CRM
 * Handles scheduled announcements, beep sounds, and cross-tab coordination
 */

export interface NotificationEvent {
  id: string;
  title: string;
  message: string;
  time: string;
  icon: string;
  short: string;
  emoji: string;
  scheduleTime?: string; // HH:MM format for scheduled events
  isLoginEvent?: boolean; // For Good Morning event
}

export const NOTIFICATION_EVENTS: NotificationEvent[] = [
  {
    id: 'welcome',
    title: 'Welcome! ☀️',
    message: 'Welcome to Dream Byte Solutions. Have a productive day!',
    time: 'On login',
    icon: 'sun',
    short: 'Welcome',
    emoji: '☀️',
    isLoginEvent: true,
  },
  {
    id: 'tea1',
    title: "It's Tea Time! ☕",
    message: 'Take a short break and recharge.',
    time: '11:00–11:15 AM',
    icon: 'coffee',
    short: 'Coffee',
    emoji: '☕',
    scheduleTime: '11:00',
  },
  {
    id: 'lunch',
    title: "It's Lunch Time! 🍱",
    message: 'Enjoy your meal and take a refreshing break.',
    time: '1:45–2:30 PM',
    icon: 'utensils',
    short: 'Lunch',
    emoji: '🍱',
    scheduleTime: '13:45',
  },
  {
    id: 'tea2',
    title: "It's Tea Time Again! ☕",
    message: 'Time for your evening refreshment.',
    time: '5:00–5:15 PM',
    icon: 'coffee',
    short: 'Tea Again',
    emoji: '☕',
    scheduleTime: '17:00',
  },
  {
    id: 'bye',
    title: 'Bye Bye! 👋',
    message: 'See you tomorrow. Have a wonderful evening!',
    time: '6:30 PM',
    icon: 'moon',
    short: 'Goodbye',
    emoji: '👋',
    scheduleTime: '18:30',
  },
];

export interface ActiveNotification {
  event: NotificationEvent;
  timestamp: number;
  isActive: boolean;
}

export interface NotificationState {
  activeNotification: ActiveNotification | null;
  currentAnnouncement: NotificationEvent | null;
  soundEnabled: boolean;
  lastNotifiedEvent: string | null;
  lastNotifiedDate: string | null;
}

export const INITIAL_NOTIFICATION_STATE: NotificationState = {
  activeNotification: null,
  currentAnnouncement: null,
  soundEnabled: true,
  lastNotifiedEvent: null,
  lastNotifiedDate: null,
};
