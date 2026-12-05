import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import {
  getCalendarEventsHandler,
  getCalendarRelatedRecordsHandler,
  getCalendarMyAttendanceHandler,
  createCalendarActivityHandler,
  rescheduleCalendarActivityHandler,
  completeCalendarActivityHandler,
  cancelCalendarActivityHandler,
} from './calendar.controller.js';

export const calendarRouter = Router();

calendarRouter.use(authenticateSession);

calendarRouter.get('/events', getCalendarEventsHandler);
calendarRouter.get('/related-records', getCalendarRelatedRecordsHandler);
calendarRouter.get('/my-attendance', getCalendarMyAttendanceHandler);

calendarRouter.post(
  '/activities',
  csrfGuard,
  requireModuleAccess('calendar', 'create'),
  createCalendarActivityHandler
);

calendarRouter.post(
  '/events/:id/reschedule',
  csrfGuard,
  requireModuleAccess('calendar', 'edit'),
  rescheduleCalendarActivityHandler
);

calendarRouter.post(
  '/events/:id/complete',
  csrfGuard,
  requireModuleAccess('calendar', 'edit'),
  completeCalendarActivityHandler
);

calendarRouter.post(
  '/events/:id/cancel',
  csrfGuard,
  requireModuleAccess('calendar', 'edit'),
  cancelCalendarActivityHandler
);
