/**
 * Dream Byte Solutions — Backend Foundation Constants
 * Phase 3 — Step 3.2
 */

export const API_PREFIX = '/api';
export const API_V1_PREFIX = '/api/v1';

export const REQUEST_ID_HEADER = 'x-request-id';
export const CLIENT_HEADER = 'x-dbs-client';
export const MAX_REQUEST_ID_LENGTH = 64;

export const SYSTEM_CURRENCY = 'INR' as const;
export const SYSTEM_CURRENCY_SYMBOL = '₹' as const;
export const SYSTEM_LOCALE = 'en-IN' as const;
export const SYSTEM_TIMEZONE = 'Asia/Kolkata' as const;

export const DEFAULT_PAGINATION = {
  page: 1,
  limit: 20,
  maxLimit: 100,
} as const;
