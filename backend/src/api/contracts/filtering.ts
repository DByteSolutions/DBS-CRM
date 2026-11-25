import { Types } from 'mongoose';
import { z } from 'zod';
import { ValidationError } from '../../errors/AppError.js';

export const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => Types.ObjectId.isValid(val), {
    message: 'Must be a valid 24-character MongoDB ObjectId.',
  });

export const objectIdParamSchema = z.object({
  id: objectIdSchema,
});

export function parseObjectIdParam(value: unknown, paramName = 'id'): string {
  const result = objectIdSchema.safeParse(value);
  if (!result.success) {
    throw new ValidationError(`Invalid '${paramName}' identifier.`, {
      param: paramName,
      reason: 'Expected a valid MongoDB ObjectId.',
    });
  }
  return result.data;
}

export const dateRangeSchema = z
  .object({
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.startDate.getTime() <= data.endDate.getTime();
      }
      return true;
    },
    {
      message: 'startDate must be earlier than or equal to endDate.',
      path: ['startDate'],
    }
  );

export interface ParsedDateRange {
  startDate?: Date;
  endDate?: Date;
}

export function parseDateRange(rawQuery: unknown): ParsedDateRange {
  const result = dateRangeSchema.safeParse(rawQuery ?? {});
  if (!result.success) {
    throw new ValidationError('Invalid date range filter.', {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

/**
 * Escapes all RegExp metacharacters so user search terms cannot cause ReDoS
 * or unintended regex injection when used in case-insensitive substring queries.
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface SearchParserOptions {
  maxLength?: number;
  minLength?: number;
}

export interface ParsedSearchQuery {
  raw?: string;
  escaped?: string;
}

export function createSearchParser(options: SearchParserOptions = {}) {
  const maxLength = options.maxLength ?? 100;
  const minLength = options.minLength ?? 1;

  const searchSchema = z
    .string()
    .trim()
    .min(minLength, `Search query must be at least ${minLength} character(s).`)
    .max(maxLength, `Search query cannot exceed ${maxLength} characters.`);

  return function parseSearch(rawQuery: unknown): ParsedSearchQuery {
    const query =
      rawQuery && typeof rawQuery === 'object'
        ? (rawQuery as Record<string, unknown>)
        : {};

    const raw = query.search;
    if (raw === undefined || raw === null || raw === '') {
      return {};
    }

    if (typeof raw !== 'string') {
      throw new ValidationError('Search parameter must be a string.', {
        field: 'search',
      });
    }

    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return {};
    }

    const result = searchSchema.safeParse(trimmed);
    if (!result.success) {
      throw new ValidationError('Invalid search query.', {
        field: 'search',
        issues: result.error.issues.map((issue) => issue.message),
      });
    }

    return {
      raw: result.data,
      escaped: escapeRegex(result.data),
    };
  };
}

export function createEnumFilterSchema<
  T extends readonly [string, ...string[]],
>(values: T) {
  return z.enum(values).optional();
}
