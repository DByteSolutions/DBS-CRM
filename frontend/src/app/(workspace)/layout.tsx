import React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRouteGuard } from '@/components/auth/ProtectedRouteGuard';
import { LeadProvider } from '@/context/LeadContext';
import { ProspectProvider } from '@/context/ProspectContext';
import { ClientProvider } from '@/context/ClientContext';
import { DealProvider } from '@/context/DealContext';
import { TeamProvider } from '@/context/TeamContext';
import { ProjectProvider } from '@/context/ProjectContext';
import { TaskProvider } from '@/context/TaskContext';
import { CalendarProvider } from '@/context/CalendarContext';
import { ChatProvider } from '@/context/ChatContext';
import { HRProvider } from '@/context/HRContext';
import { CandidateProvider } from '@/context/CandidateContext';
import { FinanceProvider } from '@/context/FinanceContext';
import { PermissionProvider } from '@/context/PermissionContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { AttendanceProvider } from '@/context/AttendanceContext';
import { NotificationProvider } from '@/context/NotificationContext';
import { ChatNotificationProvider } from '@/context/ChatNotificationContext';

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRouteGuard>
      <NotificationProvider>
        <ChatNotificationProvider>
          <AppShell>
            <LeadProvider>
              <ProspectProvider>
                <ClientProvider>
                  <DealProvider>
                    <TeamProvider>
                      <ProjectProvider>
                        <TaskProvider>
                          <CalendarProvider>
                            <ChatProvider>
                              <HRProvider>
                                <CandidateProvider>
                                  <FinanceProvider>
                                    <PermissionProvider>
                                      <SettingsProvider>
                                        <AttendanceProvider>{children}</AttendanceProvider>
                                      </SettingsProvider>
                                    </PermissionProvider>
                                  </FinanceProvider>
                                </CandidateProvider>
                              </HRProvider>
                            </ChatProvider>
                          </CalendarProvider>
                        </TaskProvider>
                      </ProjectProvider>
                    </TeamProvider>
                  </DealProvider>
                </ClientProvider>
              </ProspectProvider>
            </LeadProvider>
          </AppShell>
        </ChatNotificationProvider>
      </NotificationProvider>
    </ProtectedRouteGuard>
  );
}
