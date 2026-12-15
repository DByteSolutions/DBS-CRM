import fs from 'node:fs/promises';
import path from 'node:path';
import { Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import { ConflictError, NotFoundError } from '../../errors/AppError.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import {
  AccessRequestModel,
  EmployeeRoleAssignmentModel,
  SessionModel,
} from '../../models/access/index.js';
import {
  ReportDashboardModel,
  ReportPinModel,
  ReportScheduleModel,
  SavedReportModel,
  WorkspacePreferenceModel,
} from '../../models/analytics/index.js';
import {
  ConversationMemberModel,
  MessageModel,
  MessageReceiptModel,
} from '../../models/communication/index.js';
import { InternalInquiryModel } from '../../models/communication/inquiry.model.js';
import {
  ClientModel,
  DealModel,
  LeadModel,
  ProspectModel,
} from '../../models/crm/index.js';
import {
  AttendanceCorrectionModel,
  AttendanceRecordModel,
  EmployeeConfidentialModel,
  EmployeeDocumentActivityModel,
  EmployeeDocumentModel,
  EmployeeRequestModel,
  HRRecordModel,
  RequestApprovalHistoryModel,
  WorkArrangementOverrideModel,
} from '../../models/hr/index.js';
import {
  EmployeeModel,
  TeamMembershipModel,
  TeamModel,
  UserModel,
} from '../../models/identity/index.js';
import {
  EmployeePayrollEntryModel,
  SalaryStructureModel,
} from '../../models/payroll/index.js';
import {
  CalendarEventModel,
  NotificationModel,
  ProjectMemberModel,
  TaskModel,
} from '../../models/projects/index.js';
import { CandidateModel } from '../../models/recruitment/index.js';
import { CounterModel } from '../../models/system/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';

const AVATAR_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'avatars');
const EMP_DBS_CODE_REGEX = /^EMP-DBS-(\d+)$/i;

/**
 * Renumbers all remaining EMP-DBS-NNN employees sequentially in ascending order
 * (EMP-DBS-001, EMP-DBS-002, ...) and syncs HRRecordModel + CounterModel.
 */
export async function resequenceEmployeeCodes(dbSession?: any) {
  const opts = dbSession ? { session: dbSession } : {};
  const employees = await EmployeeModel.find(
    { employeeCode: EMP_DBS_CODE_REGEX },
    null,
    opts
  )
    .select('_id employeeCode')
    .lean<Array<{ _id: Types.ObjectId; employeeCode: string }>>()
    .exec();

  const sorted = employees
    .map((emp) => {
      const m = EMP_DBS_CODE_REGEX.exec(emp.employeeCode);
      return { ...emp, num: m ? Number(m[1]) : Number.MAX_SAFE_INTEGER };
    })
    .sort((a, b) => a.num - b.num);

  for (let i = 0; i < sorted.length; i++) {
    const emp = sorted[i];
    const targetCode = `EMP-DBS-${String(i + 1).padStart(3, '0')}`;
    if (emp.employeeCode !== targetCode) {
      await EmployeeModel.updateOne(
        { _id: emp._id },
        { $set: { employeeCode: targetCode } },
        opts
      ).exec();
      await HRRecordModel.updateMany(
        { employeeId: emp._id },
        { $set: { employeeCode: targetCode } },
        opts
      ).exec();
    }
  }

  await CounterModel.updateOne(
    { key: 'employee' },
    { $set: { prefix: 'EMP-DBS-', seq: sorted.length } },
    { upsert: true, ...opts }
  ).exec();
}

/**
 * Permanently deletes an employee and all employee-owned CRM data,
 * while unlinking references on shared records (leads, deals, tasks, teams).
 */
export async function deleteEmployeePermanentlyAdmin(
  employeeId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const employee = await EmployeeModel.findById(employeeId).lean<any>().exec();
  if (!employee) {
    throw new NotFoundError('Employee not found.');
  }

  const empId = employee._id as Types.ObjectId;
  if (empId.toHexString() === actor.employee.id) {
    throw new ConflictError('Administrators cannot delete their own employee record.');
  }

  const userId = employee.userId as Types.ObjectId | null | undefined;

  await withDatabaseTransaction(async (dbSession) => {
    const opts = { session: dbSession };

    // MongoDB ClientSession cannot execute concurrent operations inside a transaction;
    // run each delete/unlink sequentially.
    await EmployeeModel.deleteOne({ _id: empId }, opts).exec();
    if (userId) {
      await UserModel.deleteOne({ _id: userId }, opts).exec();
      await SessionModel.deleteMany({ userId }, opts).exec();
    }
    await EmployeeRoleAssignmentModel.deleteMany({ employeeId: empId }, opts).exec();
    await AccessRequestModel.deleteMany(
      { $or: [{ employeeId: empId }, { submittedBy: empId }] },
      opts
    ).exec();
    await TeamMembershipModel.deleteMany({ employeeId: empId }, opts).exec();
    await HRRecordModel.deleteMany({ employeeId: empId }, opts).exec();
    await EmployeeConfidentialModel.deleteMany({ employeeId: empId }, opts).exec();
    await EmployeeDocumentModel.deleteMany({ employeeId: empId }, opts).exec();
    await EmployeeDocumentActivityModel.deleteMany({ employeeId: empId }, opts).exec();
    await AttendanceRecordModel.deleteMany({ employeeId: empId }, opts).exec();
    await AttendanceCorrectionModel.deleteMany({ employeeId: empId }, opts).exec();
    await WorkArrangementOverrideModel.deleteMany({ employeeId: empId }, opts).exec();
    await EmployeeRequestModel.deleteMany({ employeeId: empId }, opts).exec();
    await RequestApprovalHistoryModel.deleteMany({ actorEmployeeId: empId }, opts).exec();
    await SalaryStructureModel.deleteMany({ employeeId: empId }, opts).exec();
    await EmployeePayrollEntryModel.deleteMany({ employeeId: empId }, opts).exec();
    await ProjectMemberModel.deleteMany({ employeeId: empId }, opts).exec();
    await NotificationModel.deleteMany({ recipientEmployeeId: empId }, opts).exec();
    await CalendarEventModel.deleteMany({ ownerEmployeeId: empId }, opts).exec();
    await ConversationMemberModel.deleteMany({ employeeId: empId }, opts).exec();
    await MessageReceiptModel.deleteMany({ employeeId: empId }, opts).exec();
    await MessageModel.deleteMany({ senderEmployeeId: empId }, opts).exec();
    await WorkspacePreferenceModel.deleteMany({ employeeId: empId }, opts).exec();
    await ReportPinModel.deleteMany({ employeeId: empId }, opts).exec();
    await SavedReportModel.deleteMany({ ownerEmployeeId: empId }, opts).exec();
    await ReportDashboardModel.deleteMany({ ownerEmployeeId: empId }, opts).exec();

    // 2. Unlink employee references from shared CRM/project/team records
    await EmployeeModel.updateMany(
      { reportingManagerId: empId },
      { $set: { reportingManagerId: null } },
      opts
    ).exec();
    await TeamModel.updateMany(
      { leadEmployeeId: empId },
      { $set: { leadEmployeeId: null } },
      opts
    ).exec();
    await CalendarEventModel.updateMany(
      { participantEmployeeIds: empId },
      { $pull: { participantEmployeeIds: empId } },
      opts
    ).exec();
    await TaskModel.updateMany({ assignedTo: empId }, { $set: { assignedTo: null } }, opts).exec();
    await LeadModel.updateMany({ assignedTo: empId }, { $set: { assignedTo: null } }, opts).exec();
    await ProspectModel.updateMany(
      { assignedOwnerId: empId },
      { $set: { assignedOwnerId: null } },
      opts
    ).exec();
    await ClientModel.updateMany(
      { accountManagerId: empId },
      { $set: { accountManagerId: null } },
      opts
    ).exec();
    await DealModel.updateMany({ ownerId: empId }, { $set: { ownerId: null } }, opts).exec();
    await CandidateModel.updateMany(
      { assignedRecruiterId: empId },
      { $set: { assignedRecruiterId: null } },
      opts
    ).exec();
    await CandidateModel.updateMany(
      { onboardedEmployeeId: empId },
      { $set: { onboardedEmployeeId: null } },
      opts
    ).exec();
    await InternalInquiryModel.updateMany(
      { assignedUserId: empId },
      { $set: { assignedUserId: null } },
      opts
    ).exec();
    await InternalInquiryModel.updateMany(
      { currentApproverEmployeeId: empId },
      { $set: { currentApproverEmployeeId: null } },
      opts
    ).exec();
    await InternalInquiryModel.updateMany(
      {},
      { $pull: { managerIds: empId, allowedParticipantIds: empId } },
      opts
    ).exec();
    await ReportScheduleModel.updateMany(
      { recipientEmployeeIds: empId },
      { $pull: { recipientEmployeeIds: empId } },
      opts
    ).exec();

    // 3. Re-sequence remaining EMP-DBS-NNN employee codes in ascending order
    await resequenceEmployeeCodes(dbSession);
  });

  // Best-effort cleanup of local avatar file if present
  if (typeof employee.avatarUrl === 'string' && employee.avatarUrl.includes('/avatar')) {
    const base = path.basename(employee.avatarUrl.split('?')[0]);
    if (base && base !== 'avatar') {
      await fs.unlink(path.join(AVATAR_UPLOAD_ROOT, base)).catch(() => {});
    }
  }

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'employees',
    action: 'EMPLOYEE_PERMANENTLY_DELETED',
    targetResource: 'employees',
    targetId: empId.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: {
      employeeCode: employee.employeeCode,
      fullName: employee.fullName,
      workEmail: employee.workEmail,
      hadUserAccount: Boolean(userId),
    },
  });

  return {
    employeeId: empId.toHexString(),
    fullName: employee.fullName,
    deleted: true,
  };
}
