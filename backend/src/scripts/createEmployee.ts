import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { env } from '../config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseConnection,
  getDatabaseStatus,
} from '../database/connection.js';
import { EmployeeModel } from '../models/identity/index.js';
import { CounterModel } from '../models/system/index.js';
import {
  createOperatorEmployeeIdentity,
  deriveEmployeeInitials,
  EMPLOYEE_DEPARTMENTS,
  EmployeeDepartment,
} from '../modules/employees/employeeCreation.service.js';

const ALLOWED_DEV_DB_NAMES = new Set([
  'dream_byte_crm_dev',
  'dream_byte_crm',
  'dream_byte_crm_integration_test',
]);

function readFlag(flagName: string): string | undefined {
  const prefix = `${flagName}=`;
  const eqArg = process.argv.find((a) => a.startsWith(prefix));
  if (eqArg) {
    return eqArg.slice(prefix.length).trim();
  }
  const idx = process.argv.indexOf(flagName);
  if (idx !== -1 && idx + 1 < process.argv.length && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1].trim();
  }
  return undefined;
}

async function promptRequired(
  rl: readline.Interface,
  label: string,
  defaultValue?: string
): Promise<string> {
  const suffix = defaultValue ? ` [${defaultValue}]` : '';
  const answer = (await rl.question(`${label}${suffix}: `)).trim();
  return answer || defaultValue || '';
}

async function promptDepartment(
  rl: readline.Interface,
  preset?: string
): Promise<EmployeeDepartment> {
  if (preset && (EMPLOYEE_DEPARTMENTS as readonly string[]).includes(preset)) {
    return preset as EmployeeDepartment;
  }

  console.log('\nApproved Departments:');
  EMPLOYEE_DEPARTMENTS.forEach((dept, idx) => {
    console.log(`  ${idx + 1}. ${dept}`);
  });

  const answer = (
    await rl.question('Select Department (number 1-6 or exact name): ')
  ).trim();

  const num = Number(answer);
  if (Number.isInteger(num) && num >= 1 && num <= EMPLOYEE_DEPARTMENTS.length) {
    return EMPLOYEE_DEPARTMENTS[num - 1];
  }
  if ((EMPLOYEE_DEPARTMENTS as readonly string[]).includes(answer)) {
    return answer as EmployeeDepartment;
  }
  throw new Error(
    `Invalid department '${answer}'. Must be one of: ${EMPLOYEE_DEPARTMENTS.join(', ')}`
  );
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');

  if (env.NODE_ENV === 'production') {
    console.error(
      'ERROR: employee:create CLI is strictly restricted to non-production environments.'
    );
    process.exit(1);
  }

  await connectDatabase();
  const status = getDatabaseStatus();
  const dbName = getDatabaseConnection().db?.databaseName ?? 'unknown';

  if (!ALLOWED_DEV_DB_NAMES.has(dbName)) {
    console.error(
      `ERROR: Refusing to create employee in database '${dbName}'. Allowed development/test databases: ${[...ALLOWED_DEV_DB_NAMES].join(', ')}.`
    );
    await disconnectDatabase();
    process.exit(1);
  }

  if (!status.transactionsSupported) {
    console.error(
      'ERROR: MongoDB replica-set topology with transaction support is required.'
    );
    await disconnectDatabase();
    process.exit(1);
  }

  const counter = await CounterModel.findOne({ key: 'employee' }).lean().exec();
  if (!counter) {
    console.error(
      'ERROR: Canonical employee counter is missing. Run `npm run db:seed --workspace=backend` first.'
    );
    await disconnectDatabase();
    process.exit(1);
  }

  const nextCodePreview = `${counter.prefix}${String(counter.seq + 1).padStart(3, '0')}`;
  const todayIso = new Date().toISOString().slice(0, 10);

  console.log('\n=== Dream Byte Solutions CRM — Create Real Employee Identity ===');
  console.log(`Target Database: ${dbName}`);
  console.log(`Topology: ${status.topologyType}`);
  console.log(`Mode: ${isDryRun ? 'DRY-RUN (no changes will be written)' : 'APPLY'}`);
  console.log(`Next Employee Code (from counter): ${nextCodePreview}`);

  const rl = readline.createInterface({ input, output });
  try {
    const fullName =
      readFlag('--full-name') || (await promptRequired(rl, 'Full Name'));
    const workEmail = (
      readFlag('--email') || (await promptRequired(rl, 'Work Email'))
    ).toLowerCase();
    const department = await promptDepartment(rl, readFlag('--department'));
    const designation =
      readFlag('--designation') || (await promptRequired(rl, 'Designation'));
    const location =
      readFlag('--location') || (await promptRequired(rl, 'Location (e.g. Bengaluru, India)'));
    const joinDate =
      readFlag('--join-date') || (await promptRequired(rl, 'Join Date (YYYY-MM-DD)', todayIso));
    const workPhone =
      readFlag('--phone') ?? (await promptRequired(rl, 'Work Phone (optional)', ''));
    const skillsRaw =
      readFlag('--skills') ?? (await promptRequired(rl, 'Skills comma-separated (optional)', ''));

    const skills = skillsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const initials = deriveEmployeeInitials(fullName);

    const existingEmail = await EmployeeModel.exists({
      workEmail,
      isDeleted: false,
    });
    if (existingEmail) {
      console.error(`\nERROR: An active employee with email '${workEmail}' already exists.`);
      process.exitCode = 1;
      return;
    }

    console.log('\nProposed Employee Identity (no user account, password, or role assigned):');
    console.log(`  - Employee Code:     ${nextCodePreview}`);
    console.log(`  - Full Name:         ${fullName}`);
    console.log(`  - Work Email:        ${workEmail}`);
    console.log(`  - Department:        ${department}`);
    console.log(`  - Designation:       ${designation}`);
    console.log(`  - Location:          ${location}`);
    console.log(`  - Join Date:         ${joinDate}`);
    console.log(`  - Initials:          ${initials}`);
    console.log(`  - Employment Status: Active`);
    if (workPhone) console.log(`  - Work Phone:        ${workPhone}`);
    if (skills.length > 0) console.log(`  - Skills:            ${skills.join(', ')}`);

    if (isDryRun) {
      console.log('\nDry-run complete. Zero database records were modified.\n');
      return;
    }

    const answer = (
      await rl.question(
        `\nConfirm creating employee '${nextCodePreview}' (${fullName}) in '${dbName}'? Type YES to proceed: `
      )
    ).trim();

    if (answer !== 'YES') {
      console.log('Employee creation cancelled by operator. Zero changes applied.');
      return;
    }

    const created = await createOperatorEmployeeIdentity({
      fullName,
      workEmail,
      department,
      designation,
      location,
      joinDate,
      workPhone: workPhone || undefined,
      skills,
      initials,
      operatorConfirmed: true,
      operatorLabel: process.env.USER ?? 'local-operator',
    });

    console.log('\n✅ Employee identity created successfully:');
    console.log(`   Employee ID:   ${created.employeeId}`);
    console.log(`   Employee Code: ${created.employeeCode}`);
    console.log(`   Full Name:     ${created.fullName}`);
    console.log(`   Work Email:    ${created.workEmail}`);
    console.log(`   Department:    ${created.department}`);
    console.log(`   Designation:   ${created.designation}`);
    console.log('\nNext step: Run `npm run admin:bootstrap --workspace=backend` to provision the initial Super Admin invite.\n');
  } finally {
    rl.close();
    await disconnectDatabase();
  }
}

main().catch(async (err) => {
  console.error('\n❌ Employee creation failed:', err instanceof Error ? err.message : err);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
