/**
 * Dream Byte Solutions — CRM System Shared Types
 * Phase 1 — Step 1.1 Architecture & Core Enums/Contracts
 */

// User Roles
export type UserRole =
  | 'SUPER_ADMIN'
  | 'SALES_MANAGER'
  | 'PROJECT_MANAGER'
  | 'EMPLOYEE'
  | 'HR'
  | 'FINANCE';

export const USER_ROLES: readonly UserRole[] = [
  'SUPER_ADMIN',
  'SALES_MANAGER',
  'PROJECT_MANAGER',
  'EMPLOYEE',
  'HR',
  'FINANCE',
] as const;

// Module Registry (13 Mandatory Functional Areas)
export type CRMModule =
  | 'dashboard'
  | 'leads'
  | 'clients'
  | 'deals'
  | 'employees'
  | 'projects'
  | 'tasks'
  | 'finance'
  | 'reports'
  | 'super_admin'
  | 'chat'
  | 'data_collection'
  | 'resume_database';

// Generic API Response Contract
export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    timestamp: string;
    requestId?: string;
    pagination?: {
      page: number;
      limit: number;
      totalCount: number;
      totalPages: number;
    };
  };
}

// User Profile Summary Type
export interface UserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  department?: string;
  avatarUrl?: string;
  isActive: boolean;
}

// Currency & Financial Architecture Standards
export * from './currency';

