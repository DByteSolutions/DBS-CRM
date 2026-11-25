/**
 * Dream Byte Solutions — CRM System Shared Types
 * Phase 1 & Phase 3 Step 3.2 Shared Contracts
 */

import { PermissionModuleId, UserRole } from './permissions';

export * from './permissions';
export * from './auth';
export * from './audit';
export * from './currency';

export type CRMModule = PermissionModuleId;

export type SortOrder = 'asc' | 'desc';

export interface PaginationQuery {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: SortOrder;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'AUTHENTICATION_REQUIRED'
  | 'PERMISSION_DENIED'
  | 'MFA_REQUIRED'
  | 'CSRF_INVALID'
  | 'ACCOUNT_LOCKED'
  | 'NOT_FOUND'
  | 'DUPLICATE_RESOURCE'
  | 'CONFLICT'
  | 'INVALID_STATE_TRANSITION'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMIT_EXCEEDED'
  | 'UNSUPPORTED_OPERATION'
  | 'INTERNAL_SERVER_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'DATABASE_UNAVAILABLE'
  | 'DATABASE_TRANSACTIONS_UNAVAILABLE';

export interface ApiError {
  code: ApiErrorCode;
  details?: unknown;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: ApiError;
  meta?: {
    timestamp: string;
    requestId?: string;
    pagination?: PaginationMeta;
  };
}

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
