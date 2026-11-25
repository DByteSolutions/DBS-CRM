import { Router, Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { NotFoundError } from '../errors/AppError.js';
import { buildOpenApiSpecification } from '../api/openapi/specification.js';

export const docsRouter = Router();

docsRouter.get(
  '/openapi.json',
  (_req: Request, res: Response, next: NextFunction) => {
    if (env.NODE_ENV === 'production' && !env.ENABLE_OPENAPI_DOCS) {
      next(new NotFoundError('OpenAPI documentation is disabled in production.'));
      return;
    }

    res.status(200).json(buildOpenApiSpecification());
  }
);
