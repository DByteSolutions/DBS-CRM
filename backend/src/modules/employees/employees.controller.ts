import { Request, Response } from 'express';
import {
  sendCreated,
  sendPaginated,
  sendSuccess,
} from '../../api/contracts/response.js';
import {
  asyncHandler,
  getTrustedActor,
} from '../../api/controllers/controllerTypes.js';
import {
  createCanonicalEmployee,
  getEmployeeDirectoryById,
  listEmployeeDirectory,
  updateEmployeeDirectoryById,
} from './employees.service.js';
import {
  CreateEmployeeBody,
  ListEmployeesQuery,
  UpdateEmployeeDirectoryBody,
} from './employees.validation.js';

export const createEmployeeController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as CreateEmployeeBody;
    const employee = await createCanonicalEmployee(body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendCreated(req, res, { employee }, 'Canonical employee created successfully.');
  }
);

export const listEmployeesController = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListEmployeesQuery;
    const { items, pagination } = await listEmployeeDirectory(query);
    sendPaginated(req, res, items, pagination);
  }
);

export const getEmployeeByIdController = asyncHandler(
  async (req: Request, res: Response) => {
    const employee = await getEmployeeDirectoryById(req.params.id);
    sendSuccess(req, res, { employee });
  }
);

export const updateEmployeeController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UpdateEmployeeDirectoryBody;
    const employee = await updateEmployeeDirectoryById(
      req.params.id,
      body,
      actor,
      { requestId: req.requestId, ipAddress: req.ip }
    );
    sendSuccess(req, res, { employee }, { message: 'Employee directory updated.' });
  }
);
