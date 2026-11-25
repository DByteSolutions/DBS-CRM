import { z } from 'zod';
import { SortOrder } from '@dream-byte/shared';
import { ValidationError } from '../../errors/AppError.js';

export type MongoSortSpec = Record<string, 1 | -1>;

export interface SortConfig {
  field: string;
  order: SortOrder;
}

export interface ParsedSort {
  field: string;
  order: SortOrder;
  mongoSort: MongoSortSpec;
}

const sortOrderSchema = z.enum(['asc', 'desc']);

function hasUnsafeOperatorChars(value: string): boolean {
  return value.includes('$') || value.includes('.') || value.includes('\0');
}

/**
 * Creates a strict allowlist-enforced sort parser.
 * Rejects any field outside the allowlist, rejects MongoDB operator/dot-path strings,
 * and always appends `_id` as a deterministic tie-breaker.
 */
export function createSortParser(
  allowedFields: readonly string[],
  defaultSort: SortConfig
) {
  const allowedSet = new Set(allowedFields);

  return function parseSort(rawQuery: unknown): ParsedSort {
    const query =
      rawQuery && typeof rawQuery === 'object'
        ? (rawQuery as Record<string, unknown>)
        : {};

    const rawSortBy = query.sortBy;
    const rawSortOrder = query.sortOrder;

    let field = defaultSort.field;
    if (rawSortBy !== undefined && rawSortBy !== '') {
      if (typeof rawSortBy !== 'string' || hasUnsafeOperatorChars(rawSortBy)) {
        throw new ValidationError('Invalid sortBy parameter.', {
          field: 'sortBy',
        });
      }
      if (!allowedSet.has(rawSortBy)) {
        throw new ValidationError(
          `Sort field '${rawSortBy}' is not allowed.`,
          {
            field: 'sortBy',
            allowedFields: [...allowedFields],
          }
        );
      }
      field = rawSortBy;
    }

    let order: SortOrder = defaultSort.order;
    if (rawSortOrder !== undefined && rawSortOrder !== '') {
      const orderResult = sortOrderSchema.safeParse(rawSortOrder);
      if (!orderResult.success) {
        throw new ValidationError("sortOrder must be 'asc' or 'desc'.", {
          field: 'sortOrder',
        });
      }
      order = orderResult.data;
    }

    const direction: 1 | -1 = order === 'asc' ? 1 : -1;
    const mongoSort: MongoSortSpec =
      field === '_id'
        ? { _id: direction }
        : { [field]: direction, _id: direction };

    return {
      field,
      order,
      mongoSort,
    };
  };
}
