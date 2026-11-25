import pino, { DestinationStream, Logger } from 'pino';
import { env } from '../config/env.js';

export const REDACTED_PATHS: string[] = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'headers.authorization',
  'headers.cookie',
  'password',
  'passwordHash',
  'newPassword',
  'currentPassword',
  'token',
  'resetToken',
  'sessionToken',
  'inviteToken',
  'apiKey',
  'secret',
  'mongodbUri',
  'MONGODB_URI',
  'connectionString',
  'pan',
  'aadhaar',
  'bankAccount',
  'ifscCode',
  'salary',
  'compensation',
  '*.password',
  '*.passwordHash',
  '*.newPassword',
  '*.currentPassword',
  '*.token',
  '*.resetToken',
  '*.sessionToken',
  '*.inviteToken',
  '*.apiKey',
  '*.secret',
  '*.mongodbUri',
  '*.connectionString',
  '*.pan',
  '*.aadhaar',
  '*.bankAccount',
  '*.ifscCode',
  '*.salary',
  '*.compensation',
];

export function createLogger(destination?: DestinationStream, level: string = env.LOG_LEVEL): Logger {
  return pino(
    {
      level: env.NODE_ENV === 'test' && !destination ? 'silent' : level,
      redact: {
        paths: REDACTED_PATHS,
        censor: '[REDACTED]',
      },
      base: {
        service: 'dream-byte-crm-backend',
        env: env.NODE_ENV,
      },
      timestamp: pino.stdTimeFunctions.isoTime,
    },
    destination
  );
}

export const logger: Logger = createLogger();
