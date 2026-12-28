import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { connectDatabase, disconnectDatabase } from './database/connection.js';
import {
  startGlobalOutboxWorker,
  stopGlobalOutboxWorker,
} from './modules/events/outbox.worker.js';
import { registerEmailNotificationHandlers } from './modules/email/email.events.js';
import {
  startGlobalEmailWorker,
  stopGlobalEmailWorker,
} from './modules/email/email.worker.js';
import {
  startAttendanceReminderScheduler,
  stopAttendanceReminderScheduler,
} from './modules/attendance/attendanceReminder.service.js';
import {
  startWeeklyAttendanceScheduler,
  stopWeeklyAttendanceScheduler,
} from './modules/attendance/weeklyAttendance.service.js';
import {
  startMonthlyAttendanceScheduler,
  stopMonthlyAttendanceScheduler,
} from './modules/attendance/monthlyAttendance.service.js';

let server: http.Server | null = null;
let isShuttingDown = false;

export function startServer(port: number = env.PORT): http.Server {
  const instance = app.listen(port, '0.0.0.0', () => {
    logger.info(
      { port, host: '0.0.0.0', nodeEnv: env.NODE_ENV },
      `Dream Byte CRM Backend server initialized on 0.0.0.0:${port} (${env.NODE_ENV})`
    );
  });

  instance.on('error', (err) => {
    logger.fatal({ err }, 'Failed to start HTTP server');
    process.exit(1);
  });

  return instance;
}

export async function shutdownServer(
  instance: http.Server | null,
  signal: string,
  timeoutMs = 10_000
): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, 'Graceful shutdown initiated');

  const closeWork = (async () => {
    if (instance && instance.listening) {
      await new Promise<void>((resolve, reject) => {
        instance.close((err) => {
          if (err) {
            logger.error({ err }, 'Error closing HTTP server');
            reject(err);
            return;
          }
          logger.info('HTTP server closed cleanly');
          resolve();
        });
      });
    }

    await stopGlobalOutboxWorker();
    await stopGlobalEmailWorker();
    stopAttendanceReminderScheduler();
    stopWeeklyAttendanceScheduler();
    stopMonthlyAttendanceScheduler();
    await disconnectDatabase();
  })();

  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<void>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Graceful shutdown timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    await Promise.race([closeWork, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
    isShuttingDown = false;
  }
}

async function bootstrap(): Promise<void> {
  if (env.MONGODB_URI) {
    try {
      await connectDatabase();
      registerEmailNotificationHandlers();
      startGlobalOutboxWorker();
      startGlobalEmailWorker();
      startAttendanceReminderScheduler();
      startWeeklyAttendanceScheduler();
      startMonthlyAttendanceScheduler();
    } catch (err) {
      logger.error(
        { errMessage: err instanceof Error ? err.message : 'Database startup failed' },
        'Initial MongoDB connection failed; readiness endpoint will report 503'
      );
    }
  } else {
    logger.warn('MONGODB_URI not configured; running in diagnostic-only liveness mode');
  }

  server = startServer(env.PORT);
}

if (process.env.NODE_ENV !== 'test') {
  void bootstrap();

  const handleSignal = (signal: string) => {
    shutdownServer(server, signal)
      .then(() => process.exit(0))
      .catch(() => process.exit(1));
  };

  process.on('SIGTERM', () => handleSignal('SIGTERM'));
  process.on('SIGINT', () => handleSignal('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error({ reason }, 'Unhandled promise rejection');
  });

  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'Uncaught exception — shutting down');
    shutdownServer(server, 'uncaughtException')
      .finally(() => process.exit(1));
  });
}
