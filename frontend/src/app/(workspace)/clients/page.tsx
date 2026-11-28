'use client';

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { AccountsListView } from '@/components/modules/clients/AccountsListView';

export default function ClientsPage() {
  return (
    <PageContainer>
      <AccountsListView />
    </PageContainer>
  );
}
