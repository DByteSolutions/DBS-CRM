import { Request, Response } from 'express';
import { ApiResponse, PaginationMeta } from '@dream-byte/shared';

export interface SuccessResponseOptions {
  statusCode?: number;
  message?: string;
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  totalCount: number
): PaginationMeta {
  const safeLimit = Math.max(1, limit);
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / safeLimit);

  return {
    page,
    limit: safeLimit,
    totalCount,
    totalPages,
  };
}

export function sendSuccess<T>(
  req: Request,
  res: Response,
  data: T,
  options: SuccessResponseOptions = {}
): Response<ApiResponse<T>> {
  const statusCode = options.statusCode ?? 200;

  const payload: ApiResponse<T> = {
    success: true,
    ...(options.message ? { message: options.message } : {}),
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.requestId,
    },
  };

  return res.status(statusCode).json(payload);
}

export function sendCreated<T>(
  req: Request,
  res: Response,
  data: T,
  message?: string
): Response<ApiResponse<T>> {
  return sendSuccess(req, res, data, {
    statusCode: 201,
    message: message ?? 'Resource created successfully.',
  });
}

export function sendPaginated<T>(
  req: Request,
  res: Response,
  items: T[],
  pagination: PaginationMeta,
  message?: string
): Response<ApiResponse<{ items: T[]; pagination: PaginationMeta }>> {
  const payload: ApiResponse<{ items: T[]; pagination: PaginationMeta }> = {
    success: true,
    ...(message ? { message } : {}),
    data: { items, pagination },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.requestId,
    },
  };

  return res.status(200).json(payload);
}
