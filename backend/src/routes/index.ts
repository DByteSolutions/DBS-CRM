import { Router } from 'express';
import { healthRouter } from './health.js';
import { readinessRouter } from './readiness.js';
import { docsRouter } from './docs.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { employeesRouter } from '../modules/employees/employees.routes.js';
import { adminAccountsRouter } from '../modules/accounts/accounts.routes.js';
import {
  adminPermissionsRouter,
  adminRoleAssignmentsRouter,
  adminRolesRouter,
} from '../modules/roles/roles.routes.js';
import { settingsRouter } from '../modules/settings/settings.routes.js';
import { officeNetworkRouter } from '../modules/office-networks/officeNetwork.routes.js';
import { auditRouter } from '../modules/audit/audit.routes.js';
import { eventsRouter } from '../modules/events/events.routes.js';
import { leadsRouter } from '../modules/leads/lead.routes.js';
import { dataCollectionRouter } from '../modules/data-collection/data-collection.routes.js';
import { dealsRouter } from '../modules/deals/deal.routes.js';
import { clientsRouter } from '../modules/clients/client.routes.js';
import { projectsRouter } from '../modules/projects/project.routes.js';
import { teamsRouter } from '../modules/teams/team.routes.js';
import tasksRouter from '../modules/tasks/task.routes.js';
import { calendarRouter } from '../modules/calendar/calendar.routes.js';
import { chatRouter } from '../modules/chat/chat.routes.js';
import { reportsRouter } from '../modules/reports/report.routes.js';
import { dashboardRouter } from '../modules/dashboard/dashboard.routes.js';
import { attendanceRouter } from '../modules/attendance/attendance.routes.js';
import { candidatesRouter } from '../modules/candidates/candidates.routes.js';
import { employeeDocumentsRouter } from '../modules/employee-documents/employeeDocuments.routes.js';
import { financeRouter } from '../modules/finance/finance.routes.js';
import { employeeRequestsRouter } from '../modules/employee-requests/employeeRequests.routes.js';
import { adminProfileRouter } from '../modules/admin-profile/adminProfile.routes.js';
import { userPreferencesRouter } from '../modules/admin-profile/userPreferences.routes.js';
import { inquiriesRouter } from '../modules/internal-inquiries/inquiries.routes.js';
import {
  accessRequestsRouter,
  adminAccessRequestsRouter,
} from '../modules/access-requests/accessRequests.routes.js';
import payrollRouter from '../modules/payroll/payroll.routes.js';
import { adminEmailRouter, emailRouter } from '../modules/email/email.routes.js';

export const apiRouter = Router();
export const apiV1Router = Router();

// Preserve top-level /api/health compatibility
apiRouter.use(healthRouter);

// Versioned /api/v1 foundation
apiV1Router.use(healthRouter);
apiV1Router.use(readinessRouter);
apiV1Router.use(docsRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/employees', employeesRouter);
apiV1Router.use('/attendance', attendanceRouter);
apiV1Router.use('/candidates', candidatesRouter);
apiV1Router.use('/employee-documents', employeeDocumentsRouter);
apiV1Router.use('/finance', financeRouter);
apiV1Router.use('/leads', leadsRouter);
apiV1Router.use('/data-collection', dataCollectionRouter);
apiV1Router.use('/deals', dealsRouter);
apiV1Router.use('/clients', clientsRouter);
apiV1Router.use('/projects', projectsRouter);
apiV1Router.use('/tasks', tasksRouter);
apiV1Router.use('/calendar', calendarRouter);
apiV1Router.use('/chat', chatRouter);
apiV1Router.use('/reports', reportsRouter);
apiV1Router.use('/dashboard', dashboardRouter);
apiV1Router.use('/teams', teamsRouter);
apiV1Router.use('/admin/accounts', adminAccountsRouter);
apiV1Router.use('/admin/profile', adminProfileRouter);
apiV1Router.use('/users', userPreferencesRouter);
apiV1Router.use('/internal-inquiries', inquiriesRouter);
apiV1Router.use('/admin/roles', adminRolesRouter);
apiV1Router.use('/admin/permissions', adminPermissionsRouter);
apiV1Router.use('/admin/role-assignments', adminRoleAssignmentsRouter);
apiV1Router.use('/admin/access-requests', adminAccessRequestsRouter);
apiV1Router.use('/access-requests', accessRequestsRouter);
apiV1Router.use('/employee-requests', employeeRequestsRouter);
apiV1Router.use('/admin/audit', auditRouter);
apiV1Router.use('/admin/events', eventsRouter);
apiV1Router.use('/settings', settingsRouter);
apiV1Router.use('/admin/office-networks', officeNetworkRouter);
apiV1Router.use('/payroll', payrollRouter);
apiV1Router.use('/admin/email', adminEmailRouter);
apiV1Router.use('/email', emailRouter);
apiRouter.use('/v1', apiV1Router);
