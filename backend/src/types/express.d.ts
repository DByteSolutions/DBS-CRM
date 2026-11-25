import { AuthenticatedActor } from '@dream-byte/shared';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      actor?: AuthenticatedActor;
    }
  }
}

export {};
