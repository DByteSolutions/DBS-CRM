'use client';

import React from 'react';
import { X } from 'lucide-react';
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

export function NotificationToast() {
  const { activeNotification, dismissNotification, soundEnabled, toggleSound } = useNotifications();

  if (!activeNotification?.isActive) return null;

  const { event } = activeNotification;
  
  // For welcome event, show time-appropriate greeting
  const displayTitle = event.id === 'welcome' 
    ? `${getTimeGreeting()}! ☀️`
    : event.title;

  return (
    <div className="fixed top-20 right-4 z-[9999] w-80 animate-in slide-in-from-top-2 fade-in duration-300">
      <div className="bg-white dark:bg-[#1F2937] rounded-2xl border border-slate-200 dark:border-[#334155] shadow-2xl overflow-hidden">
        <div className="p-4">
          <div className="flex items-start gap-3">
            {/* Icon */}
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center text-xl">
              {event.emoji}
            </div>
            
            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                  {displayTitle}
                </h4>
                <button
                  onClick={dismissNotification}
                  className="flex-shrink-0 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  aria-label="Close notification"
                >
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {event.message}
              </p>
              
              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2">
                {event.time} · Dream Byte Solutions
              </p>
            </div>
          </div>
        </div>
        
        {/* Sound toggle */}
        <div className="px-4 pb-3 flex justify-end">
          <button
            onClick={toggleSound}
            className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
          >
            {soundEnabled ? '🔊 Sound on' : '🔇 Sound off'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Helper function to get time-appropriate greeting
function getTimeGreeting(): string {
  const now = new Date();
  const istTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const hours = istTime.getHours();
  
  if (hours >= 5 && hours < 12) return 'Good Morning';
  if (hours >= 12 && hours < 17) return 'Good Afternoon';
  return 'Good Evening';
}
