'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserRole } from '@dream-byte/shared';

interface MockUser {
  name: string;
  email: string;
  role: UserRole;
  title: string;
}

const MOCK_PROFILES: Record<UserRole, MockUser> = {
  SUPER_ADMIN: {
    name: 'Aditya Sharma',
    email: 'aditya.admin@dreambytesolutions.com',
    role: 'SUPER_ADMIN',
    title: 'Chief Technology Officer',
  },
  SALES_MANAGER: {
    name: 'Priya Verma',
    email: 'priya.v@dreambytesolutions.com',
    role: 'SALES_MANAGER',
    title: 'Head of Sales & Deals',
  },
  PROJECT_MANAGER: {
    name: 'Rohan Mehta',
    email: 'rohan.m@dreambytesolutions.com',
    role: 'PROJECT_MANAGER',
    title: 'Senior Delivery Manager',
  },
  EMPLOYEE: {
    name: 'Ananya Gupta',
    email: 'ananya.g@dreambytesolutions.com',
    role: 'EMPLOYEE',
    title: 'Operations & Sales Executive',
  },
  HR: {
    name: 'Neha Kapoor',
    email: 'neha.k@dreambytesolutions.com',
    role: 'HR',
    title: 'Talent Acquisition & HR Lead',
  },
  FINANCE: {
    name: 'Vikram Malhotra',
    email: 'vikram.m@dreambytesolutions.com',
    role: 'FINANCE',
    title: 'Finance & Accounts Lead',
  },
};

interface RolePreviewContextType {
  role: UserRole;
  setRole: (role: UserRole) => void;
  mockUser: MockUser;
}

const RolePreviewContext = createContext<RolePreviewContextType | undefined>(undefined);

const isDevelopmentEnv = process.env.NODE_ENV === 'development';

export function RolePreviewProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>('EMPLOYEE');

  useEffect(() => {
    if (!isDevelopmentEnv) {
      return;
    }
    const saved = localStorage.getItem('dbs_crm_simulated_role') as UserRole | null;
    if (saved && MOCK_PROFILES[saved]) {
      setRoleState(saved);
    }
  }, []);

  const setRole = (newRole: UserRole) => {
    if (!isDevelopmentEnv) {
      return;
    }
    setRoleState(newRole);
    try {
      localStorage.setItem('dbs_crm_simulated_role', newRole);
    } catch {
      // Ignore localStorage failure in restricted contexts
    }
  };

  return (
    <RolePreviewContext.Provider
      value={{
        role,
        setRole,
        mockUser: MOCK_PROFILES[role],
      }}
    >
      {children}
    </RolePreviewContext.Provider>
  );
}

export function useRolePreview() {
  const context = useContext(RolePreviewContext);
  if (!context) {
    throw new Error('useRolePreview must be used within a RolePreviewProvider');
  }
  return context;
}
