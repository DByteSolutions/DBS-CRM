'use client';

import React from 'react';
import { NotificationToast } from './NotificationToast';
import { ChatNotificationToast } from './ChatNotificationToast';

export function NotificationToasts() {
  return (
    <>
      <NotificationToast />
      <ChatNotificationToast />
    </>
  );
}
