'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { NOTIFICATION_EVENTS, NotificationEvent, ActiveNotification, NotificationState, INITIAL_NOTIFICATION_STATE } from '@/lib/notifications';

interface NotificationContextType extends NotificationState {
  showNotification: (event: NotificationEvent) => void;
  dismissNotification: () => void;
  toggleSound: () => void;
  playBeep: () => void;
  getCurrentAnnouncement: () => NotificationEvent | null;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
}

// Get current time in Asia/Kolkata timezone
function getISTTime(): { hours: number; minutes: number; date: string } {
  const now = new Date();
  const istTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  return {
    hours: istTime.getHours(),
    minutes: istTime.getMinutes(),
    date: istTime.toISOString().split('T')[0],
  };
}

// Get time-appropriate greeting
function getTimeGreeting(): string {
  const { hours } = getISTTime();
  if (hours >= 5 && hours < 12) return 'Good Morning';
  if (hours >= 12 && hours < 17) return 'Good Afternoon';
  return 'Good Evening';
}

// Check if current time is within a break window
function isWithinBreakWindow(event: NotificationEvent): boolean {
  if (!event.scheduleTime) return false;
  
  const { hours, minutes } = getISTTime();
  const [scheduleHour, scheduleMinute] = event.scheduleTime.split(':').map(Number);
  const currentMinutes = hours * 60 + minutes;
  const scheduleMinutes = scheduleHour * 60 + scheduleMinute;
  
  // Break windows are 15 minutes for tea, 45 minutes for lunch
  const breakDuration = event.id === 'lunch' ? 45 : 15;
  const breakEnd = scheduleMinutes + breakDuration;
  
  return currentMinutes >= scheduleMinutes && currentMinutes < breakEnd;
}

// Get the next scheduled event
function getNextScheduledEvent(): NotificationEvent | null {
  const { hours, minutes } = getISTTime();
  const currentMinutes = hours * 60 + minutes;
  
  const scheduledEvents = NOTIFICATION_EVENTS.filter(e => e.scheduleTime);
  
  for (const event of scheduledEvents) {
    const [scheduleHour, scheduleMinute] = event.scheduleTime!.split(':').map(Number);
    const scheduleMinutes = scheduleHour * 60 + scheduleMinute;
    
    if (currentMinutes >= scheduleMinutes && currentMinutes < scheduleMinutes + 60) {
      return event;
    }
  }
  
  return null;
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<NotificationState>(INITIAL_NOTIFICATION_STATE);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const schedulerRef = useRef<NodeJS.Timeout | null>(null);
  const lastCheckRef = useRef<number>(0);

  // Initialize audio
  useEffect(() => {
    if (typeof window !== 'undefined') {
      audioRef.current = new Audio('/sounds/dreambyte-notification-beep.wav');
      audioRef.current.volume = 0.5; // Reasonable default volume
      audioRef.current.preload = 'auto';
    }
  }, []);

  // Play beep sound
  const playBeep = useCallback(() => {
    if (!state.soundEnabled || !audioRef.current) return;
    
    try {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch((error) => {
        console.warn('Beep playback failed:', error);
      });
    } catch (error) {
      console.warn('Beep playback error:', error);
    }
  }, [state.soundEnabled]);

  // Show notification
  const showNotification = useCallback((event: NotificationEvent) => {
    const now = Date.now();
    const { date } = getISTTime();
    
    // Check if already notified today
    if (state.lastNotifiedEvent === event.id && state.lastNotifiedDate === date) {
      return; // Already notified today
    }
    
    // Check cross-tab coordination using localStorage
    const storageKey = `notification_${event.id}_${date}`;
    const lastNotified = localStorage.getItem(storageKey);
    
    if (lastNotified) {
      const lastTime = parseInt(lastNotified);
      // Don't notify again within 5 minutes
      if (now - lastTime < 5 * 60 * 1000) {
        return;
      }
    }
    
    // Mark as notified
    localStorage.setItem(storageKey, now.toString());
    
    // Update state - use time-appropriate greeting for welcome event
    const displayEvent = event.id === 'welcome' 
      ? { ...event, title: `${getTimeGreeting()}! ☀️` }
      : event;
    
    setState(prev => ({
      ...prev,
      activeNotification: {
        event: displayEvent,
        timestamp: now,
        isActive: true,
      },
      currentAnnouncement: displayEvent,
      lastNotifiedEvent: event.id,
      lastNotifiedDate: date,
    }));
    
    // Play beep
    playBeep();
    
    // Auto-dismiss after 10 seconds
    setTimeout(() => {
      setState(prev => ({
        ...prev,
        activeNotification: prev.activeNotification?.event.id === event.id 
          ? { ...prev.activeNotification, isActive: false }
          : prev.activeNotification,
      }));
    }, 10000);
  }, [state.lastNotifiedEvent, state.lastNotifiedDate, playBeep]);

  // Dismiss notification
  const dismissNotification = useCallback(() => {
    setState(prev => ({
      ...prev,
      activeNotification: null,
    }));
  }, []);

  // Toggle sound
  const toggleSound = useCallback(() => {
    setState(prev => ({
      ...prev,
      soundEnabled: !prev.soundEnabled,
    }));
  }, []);

  // Get current announcement
  const getCurrentAnnouncement = useCallback((): NotificationEvent | null => {
    // Check if any break is currently active
    for (const event of NOTIFICATION_EVENTS) {
      if (isWithinBreakWindow(event)) {
        return event;
      }
    }
    
    // Check for next scheduled event
    return getNextScheduledEvent();
  }, []);

  // Scheduler for timed notifications
  useEffect(() => {
    const checkScheduledNotifications = () => {
      const now = Date.now();
      // Check every 30 seconds
      if (now - lastCheckRef.current < 30000) return;
      lastCheckRef.current = now;
      
      const { hours, minutes, date } = getISTTime();
      const currentMinutes = hours * 60 + minutes;
      
      // Check each scheduled event
      for (const event of NOTIFICATION_EVENTS) {
        if (!event.scheduleTime) continue;
        
        const [scheduleHour, scheduleMinute] = event.scheduleTime.split(':').map(Number);
        const scheduleMinutes = scheduleHour * 60 + scheduleMinute;
        
        // Trigger at exact scheduled time (within 1 minute window)
        if (Math.abs(currentMinutes - scheduleMinutes) <= 1) {
          // Check if already notified today
          const storageKey = `notification_${event.id}_${date}`;
          const lastNotified = localStorage.getItem(storageKey);
          
          if (!lastNotified || now - parseInt(lastNotified) > 60 * 60 * 1000) { // 1 hour window
            showNotification(event);
          }
        }
      }
    };
    
    // Initial check
    checkScheduledNotifications();
    
    // Set up interval
    schedulerRef.current = setInterval(checkScheduledNotifications, 30000); // Check every 30 seconds
    
    return () => {
      if (schedulerRef.current) {
        clearInterval(schedulerRef.current);
      }
    };
  }, [showNotification]);

  // Show welcome notification on mount (every login)
  useEffect(() => {
    const welcomeEvent = NOTIFICATION_EVENTS.find(e => e.id === 'welcome');
    if (welcomeEvent) {
      // Small delay to ensure user has interacted with the page
      setTimeout(() => {
        showNotification(welcomeEvent);
      }, 1000);
    }
  }, [showNotification]);

  // Cross-tab coordination
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key && e.key.startsWith('notification_')) {
        // Another tab triggered a notification
        const [, eventId, date] = e.key.split('_');
        const event = NOTIFICATION_EVENTS.find(e => e.id === eventId);
        
        if (event && e.newValue) {
          const lastTime = parseInt(e.newValue);
          const now = Date.now();
          
          // Don't show if notified recently in this tab
          if (now - lastTime < 5 * 60 * 1000) {
            return;
          }
          
          // Show notification in this tab too
          showNotification(event);
        }
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [showNotification]);

  // Check for current announcement on mount
  useEffect(() => {
    const announcement = getCurrentAnnouncement();
    if (announcement) {
      setState(prev => ({
        ...prev,
        currentAnnouncement: announcement,
      }));
    }
  }, [getCurrentAnnouncement]);

  const value: NotificationContextType = {
    ...state,
    showNotification,
    dismissNotification,
    toggleSound,
    playBeep,
    getCurrentAnnouncement,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}
