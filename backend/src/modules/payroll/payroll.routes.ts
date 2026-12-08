import { Router, Request } from 'express';
import {
  AuthActorContext,
  createSalaryStructure,
  getEmployeeSalary,
  getSalaryHistory,
  createOrUpdatePayrollPolicy,
  getActivePayrollPolicy,
  createPayrollRun,
  calculatePayrollRun,
  getPayrollRunDetails,
  approvePayrollRun,
  publishPayrollRun,
  getEmployeePayrollEntry,
  getMyPayrollHistory,
  getPayrollRunsList,
} from './payroll.service.js';
import { authenticateSession } from '../../middleware/authenticateSession.js';
import { AuthenticationRequiredError } from '../../errors/AppError.js';
import { sendSuccess } from '../../api/contracts/response.js';

const router = Router();

function getPayrollActor(req: Request): AuthActorContext {
  const actor = req.actor;
  if (!actor) {
    throw new AuthenticationRequiredError('Authentication session is required.');
  }
  return {
    userId: actor.user.id,
    employeeId: actor.employee.id,
    role: actor.user.primaryRole,
    fullName: actor.employee.fullName,
    requestId: req.requestId,
  };
}

// Salary Structure Routes
router.post('/employees/:employeeId/salary', authenticateSession, async (req, res, next) => {
  try {
    const actor = getPayrollActor(req);
    const { employeeId } = req.params;
    const components = req.body.components;
    const effectiveFrom = req.body.effectiveFrom;

    const result = await createSalaryStructure(
      employeeId,
      components,
      effectiveFrom,
      {
        userId: actor.userId,
        employeeId: actor.employeeId,
        role: actor.role,
        fullName: actor.fullName,
      }
    );

    sendSuccess(req, res, result, { message: 'Salary structure created successfully' });
  } catch (error) {
    next(error);
  }
});

router.get('/employees/:employeeId/salary', authenticateSession, async (req, res, next) => {
  try {
    const actor = getPayrollActor(req);
    const { employeeId } = req.params;

    const result = await getEmployeeSalary(
      employeeId,
      {
        userId: actor.userId,
        employeeId: actor.employeeId,
        role: actor.role,
        fullName: actor.fullName,
      }
    );

    sendSuccess(req, res, result, { message: 'Salary structure retrieved' });
  } catch (error) {
    next(error);
  }
});

router.get('/employees/:employeeId/salary/history', authenticateSession, async (req, res, next) => {
  try {
    const { employeeId } = req.params;
    const history = await getSalaryHistory(employeeId);
    sendSuccess(req, res, history, { message: 'Salary history retrieved' });
  } catch (error) {
    next(error);
  }
});

// Payroll Policy Routes
router.post('/rules', authenticateSession, async (req, res, next) => {
  try {
    const actor = getPayrollActor(req);
    const result = await createOrUpdatePayrollPolicy(req.body, {
      userId: actor.userId,
      employeeId: actor.employeeId,
      role: actor.role,
      fullName: actor.fullName,
    });

    sendSuccess(req, res, result, { message: 'Payroll policy updated successfully' });
  } catch (error) {
    next(error);
  }
});

router.get('/rules', authenticateSession, async (req, res, next) => {
  try {
    const policy = await getActivePayrollPolicy();
    sendSuccess(req, res, policy, { message: 'Payroll policy retrieved' });
  } catch (error) {
    next(error);
  }
});

// Payroll Run Routes
router.post('/runs', authenticateSession, async (req, res, next) => {
  try {
    const actor = getPayrollActor(req);
    const { period } = req.body;

    const result = await createPayrollRun(period, {
      userId: actor.userId,
      employeeId: actor.employeeId,
      role: actor.role,
      fullName: actor.fullName,
    });

    sendSuccess(req, res, result, { message: 'Payroll run created successfully' });
  } catch (error) {
    next(error);
  }
});

router.post('/runs/:runId/calculate', authenticateSession, async (req, res, next) => {
  try {
    const actor = getPayrollActor(req);
    const { runId } = req.params;

    const result = await calculatePayrollRun(runId, {
      userId: actor.userId,
      employeeId: actor.employeeId,
      role: actor.role,
      fullName: actor.fullName,
    });

    sendSuccess(req, res, result, { message: 'Payroll calculated successfully' });
  } catch (error) {
    next(error);
  }
});

router.get('/runs', authenticateSession, async (req, res, next) => {
  try {
    const { period } = req.query;
    const runs = await getPayrollRunsList(period as string);
    sendSuccess(req, res, runs, { message: 'Payroll runs retrieved' });
  } catch (error) {
    next(error);
  }
});

router.get('/runs/:runId', authenticateSession, async (req, res, next) => {
  try {
    const { runId } = req.params;
    const result = await getPayrollRunDetails(runId);
    sendSuccess(req, res, result, { message: 'Payroll run details retrieved' });
  } catch (error) {
    next(error);
  }
});

router.post('/runs/:runId/approve', authenticateSession, async (req, res, next) => {
  try {
    const actor = getPayrollActor(req);
    const { runId } = req.params;

    const result = await approvePayrollRun(runId, {
      userId: actor.userId,
      employeeId: actor.employeeId,
      role: actor.role,
      fullName: actor.fullName,
    });

    sendSuccess(req, res, result, { message: 'Payroll approved successfully' });
  } catch (error) {
    next(error);
  }
});

router.post('/runs/:runId/publish', authenticateSession, async (req, res, next) => {
  try {
    const actor = getPayrollActor(req);
    const { runId } = req.params;

    const result = await publishPayrollRun(runId, {
      userId: actor.userId,
      employeeId: actor.employeeId,
      role: actor.role,
      fullName: actor.fullName,
    });

    sendSuccess(req, res, result, { message: 'Payslips published successfully' });
  } catch (error) {
    next(error);
  }
});

// Employee Payroll Entry Routes
router.get('/entries/:entryId', authenticateSession, async (req, res, next) => {
  try {
    const actor = getPayrollActor(req);
    const { entryId } = req.params;

    const result = await getEmployeePayrollEntry(entryId, {
      userId: actor.userId,
      employeeId: actor.employeeId,
      role: actor.role,
      fullName: actor.fullName,
    });

    sendSuccess(req, res, result, { message: 'Payroll entry retrieved' });
  } catch (error) {
    next(error);
  }
});

// Employee Self-Service Routes
router.get('/me', authenticateSession, async (req, res, next) => {
  try {
    const actor = getPayrollActor(req);
    if (!actor.employeeId) {
      return res.status(400).json({ success: false, message: 'Employee ID not found' });
    }

    const history = await getMyPayrollHistory(actor.employeeId);
    sendSuccess(req, res, history, { message: 'Payroll history retrieved' });
  } catch (error) {
    next(error);
  }
});

export default router;
