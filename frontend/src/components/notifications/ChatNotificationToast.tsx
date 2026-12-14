'use client';

import React from 'react';
import { X, MessageSquare } from 'lucide-react';
import { useChatNotifications } from '@/context/ChatNotificationContext';
import { useRouter } from 'next/navigation';

export function ChatNotificationToast() {
  const { activeNotification, dismissNotification, isSoundEnabled, toggleSound } = useChatNotifications();
  const router = useRouter();

  if (!activeNotification?.isActive) return null;

  const { message, conversationName, timestamp } = activeNotification;
  
  // Format timestamp
  const timeAgo = getTimeAgo(timestamp);
  
  // Handle click to open conversation
  const handleViewMessage = () => {
    dismissNotification();
    // Navigate to chat page with conversation parameter
    router.push(`/chat?conversation=${message.conversationId}`);
  };

  return (
    <div className="fixed top-20 right-4 z-[9999] w-80 animate-in slide-in-from-top-2 fade-in duration-300">
      <div className="bg-white dark:bg-[#1F2937] rounded-2xl border border-slate-200 dark:border-[#334155] shadow-2xl overflow-hidden">
        <div className="p-4">
          <div className="flex items-start gap-3">
            {/* Icon */}
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            
            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                    New message from {message.senderName}
                  </h4>
                  {conversationName && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {conversationName}
                    </p>
                  )}
                </div>
                <button
                  onClick={dismissNotification}
                  className="flex-shrink-0 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Close notification"
                >
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed line-clamp-2">
                {message.content}
              </p>
              
              <div className="flex items-center justify-between mt-2">
                <p className="text-[10px] text-slate-400 dark:text-slate-500">
                  Internal Chat • {timeAgo}
                </p>
                <button
                  onClick={handleViewMessage}
                  className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                >
                  View Message
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Sound toggle */}
        <div className="px-4 pb-3 flex justify-end">
          <button
            onClick={toggleSound}
            className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
          >
            {isSoundEnabled ? '🔊 Sound on' : '🔇 Sound off'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Helper function to format time ago
function getTimeAgo(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (seconds < 60) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}
