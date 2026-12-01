import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { validateRequest } from '../../middleware/validate.js';
import { objectIdParamSchema } from '../../api/contracts/filtering.js';
import * as ctrl from './team.controller.js';

export const teamsRouter = Router();

teamsRouter.use(authenticateSession);

// ---- KPIs & hierarchy (before :id to avoid route conflicts) ----
teamsRouter.get('/summary', requireModuleAccess('teams', 'view'), ctrl.getTeamSummaryController);
teamsRouter.get('/hierarchy', requireModuleAccess('teams', 'view'), ctrl.getTeamHierarchyController);

// ---- Reporting hierarchy ----
teamsRouter.get(
  '/reporting-hierarchy',
  requireModuleAccess('teams', 'view'),
  ctrl.getReportingHierarchyController
);
teamsRouter.patch(
  '/reporting-manager/:id',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: ctrl.setReportingManagerBodySchema }),
  ctrl.setReportingManagerController
);

// ---- Workday templates & holiday calendars ----
teamsRouter.get(
  '/workday-templates',
  requireModuleAccess('teams', 'view'),
  ctrl.listWorkdayTemplatesController
);
teamsRouter.post(
  '/workday-templates',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ body: ctrl.createWorkdayTemplateBodySchema }),
  ctrl.createWorkdayTemplateController
);
teamsRouter.patch(
  '/workday-templates/:id',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: ctrl.updateWorkdayTemplateBodySchema }),
  ctrl.updateWorkdayTemplateController
);

teamsRouter.get(
  '/holiday-calendars',
  requireModuleAccess('teams', 'view'),
  ctrl.listHolidayCalendarsController
);
teamsRouter.post(
  '/holiday-calendars',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ body: ctrl.createHolidayCalendarBodySchema }),
  ctrl.createHolidayCalendarController
);
teamsRouter.patch(
  '/holiday-calendars/:id',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: ctrl.updateHolidayCalendarBodySchema }),
  ctrl.updateHolidayCalendarController
);

// ---- Members transfer (before /:id to avoid conflict) ----
teamsRouter.post(
  '/members/transfer',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ body: ctrl.transferMemberBodySchema }),
  ctrl.transferTeamMemberController
);

// ---- Teams CRUD ----
teamsRouter.get(
  '/',
  requireModuleAccess('teams', 'view'),
  validateRequest({ query: ctrl.listTeamsQuerySchema }),
  ctrl.listTeamsController
);
teamsRouter.post(
  '/',
  csrfGuard,
  requireModuleAccess('teams', 'create'),
  validateRequest({ body: ctrl.createTeamBodySchema }),
  ctrl.createTeamController
);
teamsRouter.get(
  '/:id',
  requireModuleAccess('teams', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  ctrl.getTeamByIdController
);
teamsRouter.patch(
  '/:id',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: ctrl.updateTeamBodySchema }),
  ctrl.updateTeamController
);
teamsRouter.post(
  '/:id/archive',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ params: objectIdParamSchema }),
  ctrl.archiveTeamController
);

// ---- Team lead ----
teamsRouter.post(
  '/:id/lead',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: ctrl.setTeamLeadBodySchema }),
  ctrl.setTeamLeadController
);

// ---- Team members ----
teamsRouter.get(
  '/:id/members',
  requireModuleAccess('teams', 'view'),
  validateRequest({ params: objectIdParamSchema }),
  ctrl.getTeamMembersController
);
teamsRouter.post(
  '/:id/members',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ params: objectIdParamSchema, body: ctrl.addMembersBodySchema }),
  ctrl.addTeamMembersController
);
teamsRouter.delete(
  '/:id/members/:employeeId',
  csrfGuard,
  requireModuleAccess('teams', 'edit'),
  validateRequest({ params: objectIdParamSchema }),
  ctrl.removeTeamMemberController
);
