import { z } from 'zod';
import { PaginationQuery } from '@dream-byte/shared';
import { DEFAULT_PAGINATION } from '../../config/constants.js';
import { ValidationError } from '../../errors/AppError.js';

export const strictPaginationQuerySchema = z.object({
  page: z.coerce
    .number()
    .int('Page must be an integer.')
    .min(1, 'Page must be at least 1.')
    .default(DEFAULT_PAGINATION.page),
  limit: z.coerce
    .number()
    .int('Limit must be an integer.')
    .min(1, 'Limit must be at least 1.')
    .max(
      DEFAULT_PAGINATION.maxLimit,
      `Limit cannot exceed ${DEFAULT_PAGINATION.maxLimit}.`
    )
    .default(DEFAULT_PAGINATION.limit),
});

export interface ParsedPagination {
  page: number;
  limit: number;
  skip: number;
}

export function parsePaginationQuery(rawQuery: unknown): ParsedPagination {
  const result = strictPaginationQuerySchema.safeParse(rawQuery ?? {});

  if (!result.success) {
    throw new ValidationError('Invalid pagination parameters.', {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  const { page, limit }: Pick<PaginationQuery, 'page' | 'limit'> = result.data;
  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

export interface CursorPaginationQuery {
  cursor?: string;
  limit: number;
}

export interface CursorPaginationMeta {
  limit: number;
  nextCursor: string | null;
  hasMore: boolean;
}

export const cursorPaginationQuerySchema = z.object({
  cursor: z.string().trim().min(1).max(256).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(DEFAULT_PAGINATION.maxLimit)
    .default(DEFAULT_PAGINATION.limit),
});
