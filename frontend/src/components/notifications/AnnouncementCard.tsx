'use client';

import React from 'react';
import { useNotifications } from '@/context/NotificationContext';
import { NOTIFICATION_EVENTS } from '@/lib/notifications';

export function AnnouncementCard() {
  const { currentAnnouncement, getCurrentAnnouncement } = useNotifications();
  const announcement = currentAnnouncement || getCurrentAnnouncement();

  if (!announcement) return null;

  // For welcome event, show time-appropriate greeting
  const displayTitle = announcement.id === 'welcome' 
    ? `${getTimeGreeting()}! ☀️`
    : announcement.title;

  return (
    <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 p-4 mb-4">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-xl">
          {announcement.emoji}
        </div>
        
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-bold text-blue-900 dark:text-blue-100 leading-tight">
            {displayTitle}
          </h4>
          
          <p className="text-xs text-blue-700 dark:text-blue-300 mt-1 leading-relaxed">
            {announcement.message}
          </p>
          
          <p className="text-[10px] text-blue-500 dark:text-blue-400 mt-2">
            {announcement.time}
          </p>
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
