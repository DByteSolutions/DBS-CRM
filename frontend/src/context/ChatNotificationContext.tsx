'use client';

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
} from 'react';
import { ChatNotification, ChatNotificationState, ChatMessage } from '@/lib/chatNotifications';

interface ChatNotificationContextType {
  activeNotification: ChatNotification | null;
  isSoundEnabled: boolean;
  showChatNotification: (message: ChatMessage, conversationName?: string) => void;
  dismissNotification: () => void;
  toggleSound: () => void;
  clearNotifications: () => void;
}

const ChatNotificationContext = createContext<ChatNotificationContextType | undefined>(undefined);

export function ChatNotificationProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ChatNotificationState>({
    activeNotification: null,
    isSoundEnabled: true,
    lastNotifiedMessageId: null,
    lastNotifiedTimestamp: 0,
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const notificationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const audioUnlockedRef = useRef(false);

  // Initialize audio
  useEffect(() => {
    if (typeof window !== 'undefined') {
      audioRef.current = new Audio('/sounds/internal-chat-crystal-chime.mp3');
      audioRef.current.volume = 0.5; // 50% volume
      audioRef.current.preload = 'auto';
      
      // Try to unlock audio on first user interaction
      const unlockAudio = () => {
        if (audioRef.current && !audioUnlockedRef.current) {
          audioRef.current.play().then(() => {
            audioRef.current!.pause();
            audioRef.current!.currentTime = 0;
            audioUnlockedRef.current = true;
          }).catch(() => {
            // Audio still blocked, will try again on next interaction
          });
        }
      };
      
      // Add event listeners for user interaction
      document.addEventListener('click', unlockAudio, { once: true });
      document.addEventListener('keydown', unlockAudio, { once: true });
      document.addEventListener('touchstart', unlockAudio, { once: true });
      
      return () => {
        document.removeEventListener('click', unlockAudio);
        document.removeEventListener('keydown', unlockAudio);
        document.removeEventListener('touchstart', unlockAudio);
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
        }
      };
    }
  }, []);

  // Play chime sound
  const playChime = useCallback(() => {
    if (!state.isSoundEnabled || !audioRef.current) return;

    try {
      // Reset audio to beginning
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch((error) => {
        console.warn('Chat notification sound blocked:', error);
        // Try to unlock audio on next user interaction
        const unlockAudio = () => {
          if (audioRef.current) {
            audioRef.current.play().then(() => {
              audioRef.current!.pause();
              audioRef.current!.currentTime = 0;
              audioUnlockedRef.current = true;
            }).catch(() => {});
          }
        };
        document.addEventListener('click', unlockAudio, { once: true });
        document.addEventListener('keydown', unlockAudio, { once: true });
        document.addEventListener('touchstart', unlockAudio, { once: true });
      });
    } catch (error) {
      console.warn('Chat notification sound error:', error);
    }
  }, [state.isSoundEnabled]);

  // Show chat notification
  const showChatNotification = useCallback((message: ChatMessage, conversationName?: string) => {
    const now = Date.now();
    
    // Check for duplicate notification (same message ID within 5 seconds)
    if (
      state.lastNotifiedMessageId === message._id &&
      now - state.lastNotifiedTimestamp < 5000
    ) {
      return; // Duplicate notification, skip
    }

    // Clear existing timer
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }

    // Create notification
    const notification: ChatNotification = {
      message,
      conversationId: message.conversationId,
      conversationName,
      timestamp: now,
      isActive: true,
    };

    // Update state
    setState(prev => ({
      ...prev,
      activeNotification: notification,
      lastNotifiedMessageId: message._id,
      lastNotifiedTimestamp: now,
    }));

    // Play sound
    playChime();

    // Auto-dismiss after 7 seconds
    notificationTimerRef.current = setTimeout(() => {
      setState(prev => ({
        ...prev,
        activeNotification: prev.activeNotification?.message._id === message._id
          ? { ...prev.activeNotification, isActive: false }
          : prev.activeNotification,
      }));
    }, 7000);
  }, [state.lastNotifiedMessageId, state.lastNotifiedTimestamp, playChime]);

  // Dismiss notification
  const dismissNotification = useCallback(() => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    setState(prev => ({
      ...prev,
      activeNotification: prev.activeNotification
        ? { ...prev.activeNotification, isActive: false }
        : null,
    }));
  }, []);

  // Toggle sound
  const toggleSound = useCallback(() => {
    setState(prev => ({
      ...prev,
      isSoundEnabled: !prev.isSoundEnabled,
    }));
  }, []);

  // Clear all notifications
  const clearNotifications = useCallback(() => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
    }
    setState(prev => ({
      ...prev,
      activeNotification: null,
      lastNotifiedMessageId: null,
      lastNotifiedTimestamp: 0,
    }));
  }, []);

  const value: ChatNotificationContextType = {
    activeNotification: state.activeNotification,
    isSoundEnabled: state.isSoundEnabled,
    showChatNotification,
    dismissNotification,
    toggleSound,
    clearNotifications,
  };

  return (
    <ChatNotificationContext.Provider value={value}>
      {children}
    </ChatNotificationContext.Provider>
  );
}

export function useChatNotifications() {
  const context = useContext(ChatNotificationContext);
  if (context === undefined) {
    throw new Error('useChatNotifications must be used within a ChatNotificationProvider');
  }
  return context;
}
