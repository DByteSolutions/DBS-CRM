'use client';

import React from 'react';
import { useNotifications } from '@/context/NotificationContext';
import { NOTIFICATION_EVENTS } from '@/lib/notifications';
import { cn } from '@/lib/utils';

export function OfficeAnnouncements() {
  const { currentAnnouncement, getCurrentAnnouncement } = useNotifications();
  const activeAnnouncement = currentAnnouncement || getCurrentAnnouncement();

  const getEventName = (event: typeof NOTIFICATION_EVENTS[0]) => {
    switch (event.id) {
      case 'welcome': 
        // Show time-appropriate greeting
        const now = new Date();
        const istTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const hours = istTime.getHours();
        if (hours >= 5 && hours < 12) return 'Good Morning';
        if (hours >= 12 && hours < 17) return 'Good Afternoon';
        return 'Good Evening';
      case 'tea1': return 'Morning Tea';
      case 'lunch': return 'Lunch Break';
      case 'tea2': return 'Evening Tea';
      case 'bye': return 'End of Day';
      default: return event.short;
    }
  };

  const isActive = (event: typeof NOTIFICATION_EVENTS[0]) => {
    return activeAnnouncement?.id === event.id;
  };

  return (
    <div className="bg-white dark:bg-[#1F2937] rounded-2xl border border-slate-200 dark:border-[#334155] p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Office Announcements</h3>
        <span className="text-[10px] text-slate-400 dark:text-slate-500">IST schedule</span>
      </div>
      
      <div className="space-y-2">
        {NOTIFICATION_EVENTS.map((event) => (
          <div
            key={event.id}
            className={cn(
              'flex items-center gap-3 p-3 rounded-xl transition-all',
              isActive(event)
                ? 'bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800'
                : 'bg-slate-50 dark:bg-slate-800/50 border border-transparent'
            )}
          >
            <div className={cn(
              'flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-sm',
              isActive(event)
                ? 'bg-blue-100 dark:bg-blue-900/50'
                : 'bg-slate-100 dark:bg-slate-700'
            )}>
              {event.emoji}
            </div>
            
            <div className="flex-1 min-w-0">
              <p className={cn(
                'text-xs font-semibold',
                isActive(event)
                  ? 'text-blue-900 dark:text-blue-100'
                  : 'text-slate-700 dark:text-slate-300'
              )}>
                {getEventName(event)}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {event.id === 'welcome' ? 'On login' : event.time}
              </p>
            </div>
            
            <div className={cn(
              'text-[10px] font-medium',
              isActive(event)
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-400 dark:text-slate-500'
            )}>
              {isActive(event) ? '🔔 Active' : 'Scheduled'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
