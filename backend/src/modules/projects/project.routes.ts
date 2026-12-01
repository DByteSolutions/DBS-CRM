import { Router } from 'express';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import * as ctrl from './project.controller.js';

export const projectsRouter = Router();

projectsRouter.use(authenticateSession);

// Metrics & Workload & Export
projectsRouter.get('/kpis', requireModuleAccess('projects', 'view'), ctrl.getProjectKpisController);
projectsRouter.get('/workload', requireModuleAccess('projects', 'view'), ctrl.getTeamWorkloadController);
projectsRouter.get('/export', requireModuleAccess('projects', 'export'), ctrl.exportProjectsCsvController);

// Project CRUD
projectsRouter.get('/', requireModuleAccess('projects', 'view'), ctrl.queryProjectsController);
projectsRouter.post('/', csrfGuard, requireModuleAccess('projects', 'create'), ctrl.createProjectController);
projectsRouter.get('/:id', requireModuleAccess('projects', 'view'), ctrl.getProjectByIdController);
projectsRouter.patch('/:id', csrfGuard, requireModuleAccess('projects', 'edit'), ctrl.updateProjectController);

// Kanban & Gantt
projectsRouter.get('/:id/kanban', requireModuleAccess('projects', 'view'), ctrl.getKanbanTasksController);
projectsRouter.patch('/:id/tasks/:taskId/status', csrfGuard, requireModuleAccess('projects', 'edit'), ctrl.updateTaskStatusController);
projectsRouter.post('/:id/tasks', csrfGuard, requireModuleAccess('projects', 'edit'), ctrl.createProjectTaskController);
projectsRouter.post('/:id/activities', csrfGuard, requireModuleAccess('projects', 'edit'), ctrl.createProjectActivityController);
projectsRouter.post('/:id/team', csrfGuard, requireModuleAccess('projects', 'edit'), ctrl.assignProjectMemberController);
projectsRouter.get('/:id/gantt', requireModuleAccess('projects', 'view'), ctrl.getGanttDataController);
