import { ClientSession, Types } from 'mongoose';
import { UserRole } from '@dream-byte/shared';
import { EmployeeModel, IEmployee, IUser, UserModel } from '../../models/identity/index.js';

export type UserDocWithId = IUser & { _id: Types.ObjectId };
export type EmployeeDocWithId = IEmployee & { _id: Types.ObjectId };

export async function findUserByEmailWithSecrets(
  email: string
): Promise<UserDocWithId | null> {
  return UserModel.findOne({
    email: email.trim().toLowerCase(),
    isDeleted: false,
  })
    .select(
      '+passwordHash +totpSecretEncrypted +pendingTotpSecretEncrypted +lastTotpStep +backupCodesHash +inviteTokenHash +resetPasswordTokenHash'
    )
    .lean<UserDocWithId | null>()
    .exec();
}

export async function findUserByIdWithPassword(
  userId: string
): Promise<UserDocWithId | null> {
  return UserModel.findOne({
    _id: new Types.ObjectId(userId),
    isDeleted: false,
  })
    .select('+passwordHash')
    .lean<UserDocWithId | null>()
    .exec();
}

export async function findActiveEmployeeForUser(
  userId: Types.ObjectId
): Promise<EmployeeDocWithId | null> {
  return EmployeeModel.findOne({
    userId,
    isDeleted: false,
  })
    .lean<EmployeeDocWithId | null>()
    .exec();
}

export async function incrementFailedLoginAttempts(
  userId: Types.ObjectId,
  lockoutUntil: Date | null,
  dbSession?: ClientSession
): Promise<number> {
  const updated = await UserModel.findOneAndUpdate(
    { _id: userId },
    {
      $inc: { failedLoginAttempts: 1 },
      ...(lockoutUntil ? { $set: { lockoutUntil } } : {}),
    },
    { new: true, session: dbSession }
  )
    .lean<UserDocWithId | null>()
    .exec();

  return updated?.failedLoginAttempts ?? 0;
}

export async function markSuccessfulLogin(
  userId: Types.ObjectId,
  ipAddress?: string,
  dbSession?: ClientSession
): Promise<void> {
  await UserModel.updateOne(
    { _id: userId },
    {
      $set: {
        failedLoginAttempts: 0,
        lockoutUntil: null,
        lastLoginAt: new Date(),
        ...(ipAddress ? { lastLoginIp: ipAddress } : {}),
      },
    },
    { session: dbSession }
  ).exec();
}

export async function createInvitedUserForEmployee(
  params: {
    email: string;
    primaryRole: UserRole;
    inviteTokenHash: string;
    inviteExpiresAt: Date;
    employeeId: Types.ObjectId;
  },
  dbSession: ClientSession
): Promise<UserDocWithId> {
  const userDoc = new UserModel({
    email: params.email.trim().toLowerCase(),
    primaryRole: params.primaryRole,
    status: 'INVITED',
    isEmailVerified: false,
    inviteTokenHash: params.inviteTokenHash,
    inviteExpiresAt: params.inviteExpiresAt,
  });

  const savedUser = await userDoc.save({ session: dbSession });

  await EmployeeModel.updateOne(
    { _id: params.employeeId, isDeleted: false },
    { $set: { userId: savedUser._id } },
    { session: dbSession }
  ).exec();

  return savedUser.toObject() as UserDocWithId;
}
