import { Request, Response, NextFunction } from 'express';
import { z, ZodError, ZodSchema } from 'zod';
import { DEFAULT_PAGINATION } from '../config/constants.js';
import { ValidationError } from '../errors/AppError.js';

export interface RequestValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(DEFAULT_PAGINATION.page),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(DEFAULT_PAGINATION.maxLimit)
    .default(DEFAULT_PAGINATION.limit),
  sortBy: z.string().trim().min(1).max(64).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

interface ValidationIssueDetail {
  location: 'body' | 'query' | 'params';
  field: string;
  message: string;
  code: string;
}

function formatZodIssues(
  location: 'body' | 'query' | 'params',
  error: ZodError
): ValidationIssueDetail[] {
  return error.issues.map((issue) => ({
    location,
    field: issue.path.length > 0 ? issue.path.join('.') : location,
    message: issue.message,
    code: issue.code,
  }));
}

export function validateRequest(schemas: RequestValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: ValidationIssueDetail[] = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        details.push(...formatZodIssues('params', result.error));
      } else {
        req.params = result.data as Request['params'];
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        details.push(...formatZodIssues('query', result.error));
      } else {
        req.query = result.data as Request['query'];
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        details.push(...formatZodIssues('body', result.error));
      } else {
        req.body = result.data;
      }
    }

    if (details.length > 0) {
      next(new ValidationError('The request failed input validation.', details));
      return;
    }

    next();
  };
}
