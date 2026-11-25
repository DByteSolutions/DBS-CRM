/**
 * Dream Byte Solutions — Shared Audit Event Contract
 * Phase 3 — Step 3.2: Audit Logging Foundation Types
 */

import { PermissionModuleId } from './permissions';

export interface AuditEvent {
  eventId: string;
  actorUserId: string;
  actorEmployeeId: string;
  module: PermissionModuleId | 'auth' | 'system';
  action: string;
  targetResource: string;
  targetId?: string;
  timestamp: string; // ISO-8601 UTC
  requestId: string;
  sanitizedChanges?: Record<string, { previous?: unknown; next?: unknown }>;
  authorizedContext: {
    primaryRole: string;
    roleIds: string[];
    ipAddress?: string;
  };
}
