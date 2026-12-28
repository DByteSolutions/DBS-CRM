import mongoose, { Schema, Types } from 'mongoose';
import { USER_ROLES, UserRole } from '@dream-byte/shared';

export interface IUser {
  email: string;
  passwordHash?: string;
  primaryRole: UserRole;
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'DEACTIVATED';
  isEmailVerified: boolean;
  failedLoginAttempts: number;
  lockoutUntil?: Date | null;
  totpEnabled: boolean;
  totpSecretEncrypted?: string;
  pendingTotpSecretEncrypted?: string;
  lastTotpStep?: number | null;
  backupCodesHash?: string[];
  inviteTokenHash?: string;
  inviteExpiresAt?: Date | null;
  resetPasswordTokenHash?: string;
  resetPasswordExpiresAt?: Date | null;
  lastLoginAt?: Date | null;
  lastLoginIp?: string;
  deactivatedAt?: Date | null;
  deactivatedBy?: Types.ObjectId | null;
  deactivationReason?: string;
  preferences?: {
    notifications?: {
      enabled?: boolean;
      projectTaskUpdates?: boolean;
      teamEmployeeUpdates?: boolean;
      systemSecurityAlerts?: boolean;
    };
    emailAlerts?: {
      dailySummary?: boolean;
      projectUpdates?: boolean;
      employeeHrUpdates?: boolean;
      securityAlerts?: boolean;
    };
    inApp?: {
      mentionsAssignments?: boolean;
      approvalsRequests?: boolean;
      announcements?: boolean;
    };
    display?: {
      language?: string;
      timezone?: string;
      dateFormat?: string;
      currencyDisplay?: string;
      theme?: 'light' | 'dark' | 'system';
    };
    dashboardDefault?: string;
    tableDensity?: 'comfortable' | 'standard' | 'compact';
  };
  securityPreferences?: {
    notifyNewLogins?: boolean;
    requireMfaAllLogins?: boolean;
  };
  recoveryOptions?: {
    recoveryEmail?: string;
    recoveryEmailVerified?: boolean;
    recoveryPhone?: string;
    recoveryPhoneVerified?: boolean;
  };
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletedBy?: Types.ObjectId | null;
  deletionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    passwordHash: { type: String, select: false },
    primaryRole: {
      type: String,
      enum: USER_ROLES,
      required: true,
      default: 'EMPLOYEE',
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INVITED', 'SUSPENDED', 'DEACTIVATED'],
      required: true,
      default: 'INVITED',
    },
    isEmailVerified: { type: Boolean, default: false },
    failedLoginAttempts: { type: Number, default: 0, min: 0 },
    lockoutUntil: { type: Date, default: null },
    totpEnabled: { type: Boolean, default: false },
    totpSecretEncrypted: { type: String, select: false },
    pendingTotpSecretEncrypted: { type: String, select: false },
    lastTotpStep: { type: Number, default: null, select: false },
    backupCodesHash: { type: [String], select: false, default: undefined },
    inviteTokenHash: { type: String, select: false },
    inviteExpiresAt: { type: Date, default: null },
    resetPasswordTokenHash: { type: String, select: false },
    resetPasswordExpiresAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    lastLoginIp: { type: String, select: false },
    deactivatedAt: { type: Date, default: null },
    deactivatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    deactivationReason: { type: String, trim: true, maxlength: 300 },
    preferences: {
      notifications: {
        enabled: { type: Boolean, default: true },
        projectTaskUpdates: { type: Boolean, default: true },
        teamEmployeeUpdates: { type: Boolean, default: true },
        systemSecurityAlerts: { type: Boolean, default: true },
      },
      emailAlerts: {
        dailySummary: { type: Boolean, default: true },
        projectUpdates: { type: Boolean, default: true },
        employeeHrUpdates: { type: Boolean, default: false },
        securityAlerts: { type: Boolean, default: true },
      },
      inApp: {
        mentionsAssignments: { type: Boolean, default: true },
        approvalsRequests: { type: Boolean, default: true },
        announcements: { type: Boolean, default: false },
      },
      display: {
        language: { type: String, trim: true, default: 'English (India)' },
        timezone: { type: String, trim: true, default: 'Asia/Kolkata' },
        dateFormat: { type: String, trim: true, default: 'DD MMM, YYYY' },
        currencyDisplay: { type: String, trim: true, default: 'INR' },
        theme: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
      },
      dashboardDefault: { type: String, trim: true, default: '/dashboard' },
      tableDensity: {
        type: String,
        enum: ['comfortable', 'standard', 'compact'],
        default: 'comfortable',
      },
    },
    securityPreferences: {
      notifyNewLogins: { type: Boolean, default: true },
      requireMfaAllLogins: { type: Boolean, default: true },
    },
    recoveryOptions: {
      recoveryEmail: { type: String, trim: true, lowercase: true, maxlength: 254 },
      recoveryEmailVerified: { type: Boolean, default: false },
      recoveryPhone: { type: String, trim: true, maxlength: 32 },
      recoveryPhoneVerified: { type: Boolean, default: false },
    },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    deletionReason: { type: String, trim: true, maxlength: 300 },
  },
  {
    timestamps: true,
    collection: 'users',
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.passwordHash;
        delete ret.totpSecretEncrypted;
        delete ret.pendingTotpSecretEncrypted;
        delete ret.lastTotpStep;
        delete ret.backupCodesHash;
        delete ret.inviteTokenHash;
        delete ret.resetPasswordTokenHash;
        delete ret.lastLoginIp;
        return ret;
      },
    },
  }
);

UserSchema.index(
  { email: 1 },
  {
    name: 'uniq_active_user_email',
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);

export interface IEmployee {
  legacyMockId?: string;
  employeeCode: string;
  userId?: Types.ObjectId | null;
  fullName: string;
  workEmail: string;
  workPhone?: string;
  department: string;
  designation: string;
  employmentStatus: 'Active' | 'Probation' | 'Notice Period' | 'Inactive' | 'Exited';
  reportingManagerId?: Types.ObjectId | null;
  skills: string[];
  location: string;
  joinDate: string;
  initials: string;
  avatarUrl?: string;
  alternatePhone?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pinCode?: string;
    country?: string;
  };
  workArrangement?: 'In Office' | 'Remote' | 'Hybrid';
  employmentType?:
    | 'Full-time Permanent'
    | 'Full-time Contract'
    | 'Part-time'
    | 'Internship'
    | 'Contract'
    | 'Intern'
    | 'Consultant';
  attendanceLoginBlocked?: boolean;
  attendanceLoginBlockedAt?: Date | null;
  attendanceLoginBlockedReason?: string;
  attendanceLoginBlockedBy?: Types.ObjectId | null;
  attendanceLoginUnblockedAt?: Date | null;
  attendanceLoginUnblockedBy?: Types.ObjectId | null;
  isDeleted: boolean;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const EmployeeSchema = new Schema<IEmployee>(
  {
    legacyMockId: { type: String, trim: true },
    employeeCode: { type: String, required: true, trim: true, uppercase: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    workEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    workPhone: { type: String, trim: true, maxlength: 32 },
    department: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    designation: { type: String, required: true, trim: true, maxlength: 120 },
    employmentStatus: {
      type: String,
      required: true,
      enum: ['Active', 'Probation', 'Notice Period', 'Inactive', 'Exited'],
      default: 'Active',
    },
    reportingManagerId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    skills: { type: [String], default: [] },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    joinDate: { type: String, required: true, trim: true },
    initials: { type: String, required: true, trim: true, maxlength: 4 },
    avatarUrl: { type: String, trim: true },
    alternatePhone: { type: String, trim: true, maxlength: 32 },
    dateOfBirth: { type: String, trim: true, maxlength: 32 },
    gender: { type: String, trim: true, maxlength: 32 },
    address: {
      line1: { type: String, trim: true, maxlength: 200 },
      line2: { type: String, trim: true, maxlength: 200 },
      city: { type: String, trim: true, maxlength: 100 },
      state: { type: String, trim: true, maxlength: 100 },
      pinCode: { type: String, trim: true, maxlength: 20 },
      country: { type: String, trim: true, maxlength: 100 },
    },
    workArrangement: {
      type: String,
      enum: ['In Office', 'Remote', 'Hybrid'],
      default: 'In Office',
    },
    employmentType: {
      type: String,
      enum: [
        'Full-time Permanent',
        'Full-time Contract',
        'Part-time',
        'Internship',
        'Contract',
        'Intern',
        'Consultant',
      ],
      default: 'Full-time Permanent',
    },
    attendanceLoginBlocked: { type: Boolean, default: false },
    attendanceLoginBlockedAt: { type: Date, default: null },
    attendanceLoginBlockedReason: { type: String, trim: true, maxlength: 500, default: '' },
    attendanceLoginBlockedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    attendanceLoginUnblockedAt: { type: Date, default: null },
    attendanceLoginUnblockedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'employees',
  }
);

EmployeeSchema.index(
  { employeeCode: 1 },
  {
    name: 'uniq_active_employee_code',
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);
EmployeeSchema.index(
  { legacyMockId: 1 },
  {
    name: 'uniq_employee_legacy_mock_id',
    unique: true,
    partialFilterExpression: { legacyMockId: { $exists: true, $type: 'string' } },
  }
);
EmployeeSchema.index(
  { userId: 1 },
  {
    name: 'uniq_employee_user_id',
    unique: true,
    partialFilterExpression: { userId: { $exists: true, $type: 'objectId' } },
  }
);
EmployeeSchema.index({ department: 1, employmentStatus: 1 }, { name: 'idx_employee_dept_status' });

export interface ITeam {
  code: string;
  name: string;
  department: string;
  parentTeamId?: Types.ObjectId | null;
  leadEmployeeId?: Types.ObjectId | null;
  description?: string;
  workdayTemplateId?: Types.ObjectId | null;
  holidayCalendarId?: Types.ObjectId | null;
  defaultDashboardId?: string | null;
  smartViewIds?: string[];
  homepagePreference?: {
    type: 'standard' | 'team-dashboard' | 'smart-view';
    targetId?: string;
  };
  createdBy?: Types.ObjectId | null;
  version: number;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
}

const TeamSchema = new Schema<ITeam>(
  {
    code: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    department: { type: String, required: true, trim: true },
    parentTeamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
    leadEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    description: { type: String, trim: true, maxlength: 500 },
    workdayTemplateId: { type: Schema.Types.ObjectId, ref: 'WorkdayTemplate', default: null },
    holidayCalendarId: { type: Schema.Types.ObjectId, ref: 'HolidayCalendar', default: null },
    defaultDashboardId: { type: String, trim: true, default: null },
    smartViewIds: { type: [String], default: [] },
    homepagePreference: {
      type: {
        type: String,
        enum: ['standard', 'team-dashboard', 'smart-view'],
        default: 'standard',
      },
      targetId: { type: String, trim: true },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
    version: { type: Number, default: 1, min: 1 },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'teams' }
);

TeamSchema.index(
  { code: 1 },
  {
    name: 'uniq_active_team_code',
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);
TeamSchema.index({ parentTeamId: 1 }, { name: 'idx_team_parent' });
TeamSchema.index({ leadEmployeeId: 1 }, { name: 'idx_team_lead' });

export interface ITeamMembership {
  teamId: Types.ObjectId;
  employeeId: Types.ObjectId;
  roleInTeam: 'Lead' | 'Senior Member' | 'Member' | 'Contributor';
  joinedAt: Date;
}

const TeamMembershipSchema = new Schema<ITeamMembership>(
  {
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    roleInTeam: {
      type: String,
      enum: ['Lead', 'Senior Member', 'Member', 'Contributor'],
      default: 'Member',
    },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'team_memberships' }
);

TeamMembershipSchema.index(
  { teamId: 1, employeeId: 1 },
  { name: 'uniq_team_employee_membership', unique: true }
);

export const UserModel = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
export const EmployeeModel =
  mongoose.models.Employee || mongoose.model<IEmployee>('Employee', EmployeeSchema);
export const TeamModel = mongoose.models.Team || mongoose.model<ITeam>('Team', TeamSchema);
export const TeamMembershipModel =
  mongoose.models.TeamMembership ||
  mongoose.model<ITeamMembership>('TeamMembership', TeamMembershipSchema);
