/**
 * Dream Byte Solutions — Mongoose Schema Field Validators
 * Phase 3 — Step 3.4
 */

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Validates non-negative safe integer paise (no floats, no NaN/Infinity, no negative values).
 */
export function isSafeIntegerPaise(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

/**
 * Validates strictly positive safe integer paise (> 0).
 */
export function isPositiveIntegerPaise(value: unknown): value is number {
  return isSafeIntegerPaise(value) && value > 0;
}

/**
 * Validates canonical YYYY-MM-DD local date string.
 */
export function isValidISODate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validates HH:MM 24-hour time string.
 */
export function isValidTimeHHmm(value: unknown): value is string {
  return typeof value === 'string' && TIME_HH_MM_REGEX.test(value);
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export const SAFE_PAISE_VALIDATOR = {
  validator: isSafeIntegerPaise,
  message: 'Monetary amount must be a non-negative safe integer in paise.',
};

export const POSITIVE_PAISE_VALIDATOR = {
  validator: isPositiveIntegerPaise,
  message: 'Monetary amount must be a positive safe integer in paise.',
};

/**
 * Validates canonical YYYY-MM month string.
 */
export function isValidYearMonth(value: unknown): value is string {
  return typeof value === 'string' && YEAR_MONTH_REGEX.test(value);
}

export const ISO_DATE_VALIDATOR = {
  validator: isValidISODate,
  message: 'Date must be a valid YYYY-MM-DD calendar date.',
};

export const YEAR_MONTH_VALIDATOR = {
  validator: isValidYearMonth,
  message: 'Period must be a valid YYYY-MM month.',
};

export const TIME_HHMM_VALIDATOR = {
  validator: isValidTimeHHmm,
  message: 'Time must be in HH:MM 24-hour format.',
};
