import { Router } from 'express';
import {
  getTaskKpisHandler,
  queryTasksHandler,
  getTaskByIdHandler,
  createTaskHandler,
  updateTaskHandler,
  completeTaskHandler,
  reopenTaskHandler,
  deleteTaskHandler,
  addTaskCommentHandler,
  getTaskCommentsHandler,
} from './task.controller.js';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { csrfGuard } from '../../middleware/csrfGuard.js';
import { requireModuleAccess } from '../../middleware/authorizeModule.js';

const router = Router();

// Apply authentication to all routes
router.use(authenticateSession);

// GET /api/v1/tasks/kpis - Get KPI metrics
router.get('/kpis', getTaskKpisHandler);

// GET /api/v1/tasks - Query tasks with filters
router.get('/', queryTasksHandler);

// GET /api/v1/tasks/:id - Get single task
router.get('/:id', getTaskByIdHandler);

// POST /api/v1/tasks - Create task (requires CSRF, tasks:create permission)
router.post(
  '/',
  csrfGuard,
  requireModuleAccess('tasks', 'create'),
  createTaskHandler
);

// PATCH /api/v1/tasks/:id - Update task (requires CSRF, tasks:edit permission)
router.patch(
  '/:id',
  csrfGuard,
  requireModuleAccess('tasks', 'edit'),
  updateTaskHandler
);

// POST /api/v1/tasks/:id/complete - Complete task (requires CSRF, tasks:edit permission)
router.post(
  '/:id/complete',
  csrfGuard,
  requireModuleAccess('tasks', 'edit'),
  completeTaskHandler
);

// POST /api/v1/tasks/:id/reopen - Reopen task (requires CSRF, tasks:edit permission)
router.post(
  '/:id/reopen',
  csrfGuard,
  requireModuleAccess('tasks', 'edit'),
  reopenTaskHandler
);

// DELETE /api/v1/tasks/:id - Delete task (requires CSRF, tasks:delete permission)
router.delete(
  '/:id',
  csrfGuard,
  requireModuleAccess('tasks', 'delete'),
  deleteTaskHandler
);

// POST /api/v1/tasks/:id/comments - Add comment (requires CSRF, tasks:edit permission)
router.post(
  '/:id/comments',
  csrfGuard,
  requireModuleAccess('tasks', 'edit'),
  addTaskCommentHandler
);

// GET /api/v1/tasks/:id/comments - Get comments
router.get('/:id/comments', getTaskCommentsHandler);

export default router;
