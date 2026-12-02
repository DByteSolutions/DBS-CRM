'use client';

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { CalendarWorkspaceView } from '@/components/modules/calendar/CalendarWorkspaceView';

export default function CalendarPage() {
  return (
    <PageContainer>
      <CalendarWorkspaceView />
    </PageContainer>
  );
}
