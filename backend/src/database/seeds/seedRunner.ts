import { Types } from 'mongoose';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import {
  RoleModel,
  EmployeeModel,
  TeamModel,
  EmployeeRoleAssignmentModel,
  SystemSettingsModel,
  HolidayModel,
  CounterModel,
} from '../../models/index.js';
import {
  CANONICAL_EMPLOYEES_SEED,
  SYSTEM_ROLES_SEED,
  CANONICAL_TEAMS_SEED,
  CANONICAL_HOLIDAYS_2026_SEED,
  CANONICAL_COUNTERS_SEED,
} from './seedData/canonicalData.js';
import { SEED_VERSION, SeedRunOptions, SeedSummary } from './seedConfig.js';

/**
 * Idempotent, non-destructive development seed runner.
 * - Rejects execution in production.
 * - Never creates user login accounts or plaintext/hardcoded passwords.
 * - Never overwrites edited records ($setOnInsert only).
 */
export async function runCanonicalSeed(options: SeedRunOptions = {}): Promise<SeedSummary> {
  if (env.NODE_ENV === 'production') {
    throw new Error('Canonical development seed runner is strictly prohibited in production.');
  }

  const dryRun = Boolean(options.dryRun);
  const summary: SeedSummary = {
    seedVersion: SEED_VERSION,
    dryRun,
    roles: { inserted: 0, existing: 0 },
    employees: { inserted: 0, existing: 0 },
    teams: { inserted: 0, existing: 0 },
    roleAssignments: { inserted: 0, existing: 0 },
    settings: { inserted: 0, existing: 0 },
    holidays: { inserted: 0, existing: 0 },
    counters: { inserted: 0, existing: 0 },
  };

  // 1. Six Predefined System Roles
  const roleIdMap = new Map<string, Types.ObjectId>();
  for (const roleSeed of SYSTEM_ROLES_SEED) {
    const existing = await RoleModel.findOne({ code: roleSeed.code }).select('_id').lean();
    if (existing) {
      summary.roles.existing += 1;
      roleIdMap.set(roleSeed.code, existing._id as Types.ObjectId);
    } else {
      summary.roles.inserted += 1;
      if (!dryRun) {
        const res = await RoleModel.updateOne(
          { code: roleSeed.code },
          {
            $setOnInsert: {
              code: roleSeed.code,
              name: roleSeed.name,
              description: roleSeed.description,
              type: 'System',
              isSystem: true,
              isProtected: true,
              category: roleSeed.category,
              status: 'Active',
              permissions: roleSeed.permissions,
              sensitiveGrants: roleSeed.sensitiveGrants,
            },
          },
          { upsert: true }
        );
        const created = await RoleModel.findOne({ code: roleSeed.code }).select('_id').lean();
        if (created) roleIdMap.set(roleSeed.code, created._id as Types.ObjectId);
        void res;
      }
    }
  }

  // 2. Canonical 12 Fictional Employees (without login accounts)
  const empIdMap = new Map<string, Types.ObjectId>();
  for (const emp of CANONICAL_EMPLOYEES_SEED) {
    const existing = await EmployeeModel.findOne({ legacyMockId: emp.legacyMockId })
      .select('_id')
      .lean();
    if (existing) {
      summary.employees.existing += 1;
      empIdMap.set(emp.legacyMockId, existing._id as Types.ObjectId);
    } else {
      summary.employees.inserted += 1;
      if (!dryRun) {
        await EmployeeModel.updateOne(
          { legacyMockId: emp.legacyMockId },
          {
            $setOnInsert: {
              legacyMockId: emp.legacyMockId,
              employeeCode: emp.employeeCode,
              fullName: emp.fullName,
              workEmail: emp.workEmail,
              workPhone: emp.workPhone,
              department: emp.department,
              designation: emp.designation,
              employmentStatus: emp.employmentStatus,
              skills: emp.skills,
              location: emp.location,
              joinDate: emp.joinDate,
              initials: emp.initials,
              isDeleted: false,
            },
          },
          { upsert: true }
        );
        const created = await EmployeeModel.findOne({ legacyMockId: emp.legacyMockId })
          .select('_id')
          .lean();
        if (created) empIdMap.set(emp.legacyMockId, created._id as Types.ObjectId);
      }
    }
  }

  // Link reporting managers only if unset
  if (!dryRun) {
    for (const emp of CANONICAL_EMPLOYEES_SEED) {
      if (emp.reportingManagerLegacyId) {
        const empObjId = empIdMap.get(emp.legacyMockId);
        const mgrObjId = empIdMap.get(emp.reportingManagerLegacyId);
        if (empObjId && mgrObjId) {
          await EmployeeModel.updateOne(
            { _id: empObjId, reportingManagerId: null },
            { $set: { reportingManagerId: mgrObjId } }
          );
        }
      }
    }
  }

  // 3. Employee Role Assignments
  for (const emp of CANONICAL_EMPLOYEES_SEED) {
    const empObjId = empIdMap.get(emp.legacyMockId);
    const roleObjId = roleIdMap.get(emp.primaryRole);
    if (!empObjId || !roleObjId) {
      if (dryRun) summary.roleAssignments.inserted += 1;
      continue;
    }

    const existing = await EmployeeRoleAssignmentModel.findOne({
      employeeId: empObjId,
      roleId: roleObjId,
      status: 'Active',
    })
      .select('_id')
      .lean();

    if (existing) {
      summary.roleAssignments.existing += 1;
    } else {
      summary.roleAssignments.inserted += 1;
      if (!dryRun) {
        await EmployeeRoleAssignmentModel.updateOne(
          { employeeId: empObjId, roleId: roleObjId, status: 'Active' },
          {
            $setOnInsert: {
              employeeId: empObjId,
              roleId: roleObjId,
              roleCode: emp.primaryRole,
              isPrimary: true,
              status: 'Active',
            },
          },
          { upsert: true }
        );
      }
    }
  }

  // 4. Teams
  for (const team of CANONICAL_TEAMS_SEED) {
    const existing = await TeamModel.findOne({ code: team.code, isDeleted: false })
      .select('_id')
      .lean();
    if (existing) {
      summary.teams.existing += 1;
    } else {
      summary.teams.inserted += 1;
      if (!dryRun) {
        await TeamModel.updateOne(
          { code: team.code, isDeleted: false },
          {
            $setOnInsert: {
              code: team.code,
              name: team.name,
              department: team.department,
              leadEmployeeId: empIdMap.get(team.leadLegacyId) ?? null,
              description: team.description,
              isActive: true,
              isDeleted: false,
            },
          },
          { upsert: true }
        );
      }
    }
  }

  // 5. System Settings Singleton (6-day Mon-Sat schedule, INR, Asia/Kolkata)
  const existingSettings = await SystemSettingsModel.findOne({ settingsKey: 'organization_default' })
    .select('_id')
    .lean();
  if (existingSettings) {
    summary.settings.existing += 1;
  } else {
    summary.settings.inserted += 1;
    if (!dryRun) {
      await SystemSettingsModel.updateOne(
        { settingsKey: 'organization_default', version: 1 },
        {
          $setOnInsert: {
            settingsKey: 'organization_default',
            version: 1,
            companyProfile: {
              displayName: 'Dream Byte Solutions',
              legalName: 'Dream Byte Solutions Private Limited (Demonstration Profile)',
              email: 'demo-billing@dreambytesolutions.example.com',
              phone: '+91 80 0000 0000',
              website: 'https://demo.dreambytesolutions.internal',
              registeredAddress: 'Tower B, 4th Floor, TechPark One (Demo Campus), Bellandur',
              officeAddress: 'Tower B, 4th Floor, TechPark One (Demo Campus), Bellandur',
              city: 'Bengaluru',
              state: 'Karnataka',
              postalCode: '560103',
              country: 'India',
              description: 'Enterprise B2B software engineering and cloud platforms.',
            },
            branding: {
              companyName: 'Dream Byte Solutions',
              appDisplayName: 'Dream Byte CRM',
              themeAccent: '#4f46e5',
              faviconTitle: 'Dream Byte Solutions CRM',
              lightLogoMode: false,
            },
            regional: {
              currency: 'INR',
              currencySymbol: '₹',
              numberLocale: 'en-IN',
              timezone: 'Asia/Kolkata',
              dateFormat: 'DD MMM YYYY',
            },
            workingSchedule: {
              workingDays: [1, 2, 3, 4, 5, 6],
              weeklyOffDays: [0],
              workdayStart: '09:30',
              workdayEnd: '18:30',
              breakDurationMinutes: 60,
              lateGraceMinutes: 15,
              standardShiftName: 'General 6-Day Shift (Mon-Sat)',
              scheduleDescription: 'Standard 6-day shift (Monday to Saturday) with 1 hour lunch break.',
            },
          },
        },
        { upsert: true }
      );
    }
  }

  // 6. 2026 Holidays
  for (const h of CANONICAL_HOLIDAYS_2026_SEED) {
    const existing = await HolidayModel.findOne({ date: h.date, isDeleted: false })
      .select('_id')
      .lean();
    if (existing) {
      summary.holidays.existing += 1;
    } else {
      summary.holidays.inserted += 1;
      if (!dryRun) {
        await HolidayModel.updateOne(
          { date: h.date, isDeleted: false },
          {
            $setOnInsert: {
              date: h.date,
              name: h.name,
              isMandatory: h.isMandatory,
              year: h.year,
              isDeleted: false,
            },
          },
          { upsert: true }
        );
      }
    }
  }

  // 7. Sequential Business Counters
  for (const c of CANONICAL_COUNTERS_SEED) {
    const existing = await CounterModel.findOne({ key: c.key }).select('_id').lean();
    if (existing) {
      summary.counters.existing += 1;
    } else {
      summary.counters.inserted += 1;
      if (!dryRun) {
        await CounterModel.updateOne(
          { key: c.key },
          { $setOnInsert: { key: c.key, prefix: c.prefix, seq: c.seq } },
          { upsert: true }
        );
      }
    }
  }

  logger.info({ summary }, 'Canonical seed execution completed');
  return summary;
}
