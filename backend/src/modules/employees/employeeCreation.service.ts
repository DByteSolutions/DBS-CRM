import { z } from 'zod';
import { env } from '../../config/env.js';
import {
  ConflictError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { EmployeeModel, IEmployee } from '../../models/identity/index.js';
import { CounterModel } from '../../models/system/index.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';

export const EMPLOYEE_DEPARTMENTS = [
  'Development',
  'Sales & Business Development',
  'Design',
  'Project Operations',
  'Human Resources',
  'Finance',
] as const;

export type EmployeeDepartment = string;

const CreateOperatorEmployeeSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  workEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email('A valid work email is required')
    .max(254),
  department: z.string().trim().min(2, 'Department is required').max(120),
  designation: z.string().trim().min(2, 'Designation is required').max(120),
  location: z.string().trim().min(2, 'Location is required').max(120),
  joinDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'joinDate must be in YYYY-MM-DD format'),
  workPhone: z.string().trim().max(32).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  initials: z.string().trim().min(1).max(4).optional(),
});

export interface CreateOperatorEmployeeParams {
  fullName: string;
  workEmail: string;
  department: EmployeeDepartment;
  designation: string;
  location: string;
  joinDate: string;
  workPhone?: string;
  skills?: string[];
  initials?: string;
  operatorConfirmed: boolean;
  operatorLabel?: string;
  nodeEnv?: string;
  requestId?: string;
}

export interface CreateOperatorEmployeeResult {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  workEmail: string;
  department: EmployeeDepartment;
  designation: string;
  employmentStatus: IEmployee['employmentStatus'];
  location: string;
  joinDate: string;
  initials: string;
}

export function deriveEmployeeInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'DB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Operator-controlled creation of a real non-confidential Employee identity
 * prior to initial Super Admin bootstrap.
 * - Blocked in production.
 * - Allocates employeeCode atomically from CounterModel (`key: 'employee'`).
 * - Never creates User accounts, passwords, or role assignments.
 */
export async function createOperatorEmployeeIdentity(
  params: CreateOperatorEmployeeParams
): Promise<CreateOperatorEmployeeResult> {
  const effectiveEnv = params.nodeEnv ?? env.NODE_ENV;
  if (effectiveEnv === 'production') {
    throw new PermissionDeniedError(
      'Operator employee creation CLI is disabled in production environments.'
    );
  }

  if (!params.operatorConfirmed) {
    throw new ValidationError(
      'Explicit operator confirmation is required before creating an employee identity.'
    );
  }

  const parsed = CreateOperatorEmployeeSchema.safeParse(params);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message ?? 'Invalid employee identity fields.'
    );
  }

  const data = parsed.data;
  const initials = (data.initials || deriveEmployeeInitials(data.fullName)).toUpperCase();
  const requestId = params.requestId ?? `cli-employee-create-${Date.now()}`;

  const existingByEmail = await EmployeeModel.exists({
    workEmail: data.workEmail,
    isDeleted: false,
  });
  if (existingByEmail) {
    throw new ConflictError(
      `An active employee with workEmail '${data.workEmail}' already exists.`
    );
  }

  const created = await withDatabaseTransaction(
    async (dbSession) => {
      const counter = await CounterModel.findOneAndUpdate(
        { key: 'employee' },
        { $inc: { seq: 1 } },
        { returnDocument: 'after', session: dbSession }
      ).exec();

      if (!counter) {
        throw new NotFoundError(
          'Canonical employee counter is not initialized. Run canonical seeds first.'
        );
      }

      const employeeCode = `${counter.prefix}${String(counter.seq).padStart(3, '0')}`;

      const [savedEmployee] = await EmployeeModel.create(
        [
          {
            employeeCode,
            userId: null,
            fullName: data.fullName,
            workEmail: data.workEmail,
            workPhone: data.workPhone || undefined,
            department: data.department,
            designation: data.designation,
            employmentStatus: 'Active',
            reportingManagerId: null,
            skills: data.skills ?? [],
            location: data.location,
            joinDate: data.joinDate,
            initials,
            isDeleted: false,
          },
        ],
        { session: dbSession }
      );

      await recordSecurityAuditEvent(
        {
          actorUserId: null,
          actorEmployeeId: savedEmployee._id,
          action: 'EMPLOYEE_IDENTITY_CREATED',
          targetResource: 'employees',
          targetId: savedEmployee._id.toHexString(),
          requestId,
          primaryRole: 'OPERATOR_CLI',
          roleIds: [],
          metadata: {
            employeeCode: savedEmployee.employeeCode,
            department: savedEmployee.department,
            designation: savedEmployee.designation,
            operator: params.operatorLabel ?? 'local-operator',
          },
        },
        dbSession
      );

      return savedEmployee;
    },
    { requestId }
  );

  return {
    employeeId: created._id.toHexString(),
    employeeCode: created.employeeCode,
    fullName: created.fullName,
    workEmail: created.workEmail,
    department: created.department,
    designation: created.designation,
    employmentStatus: created.employmentStatus,
    location: created.location,
    joinDate: created.joinDate,
    initials: created.initials,
  };
}
