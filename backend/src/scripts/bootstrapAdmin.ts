import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { env } from '../config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
} from '../database/connection.js';
import {
  bootstrapInitialSuperAdmin,
  inspectInitialAdminEligibility,
} from '../modules/auth/bootstrap.service.js';

async function main() {
  if (env.NODE_ENV === 'production') {
    console.error(
      'ERROR: admin:bootstrap CLI is strictly restricted to non-production environments.'
    );
    process.exit(1);
  }

  await connectDatabase();
  const dbStatus = getDatabaseStatus();
  if (!dbStatus.transactionsSupported) {
    console.error(
      'ERROR: MongoDB replica-set transactions are required for initial admin bootstrap.'
    );
    await disconnectDatabase();
    process.exit(1);
  }

  const report = await inspectInitialAdminEligibility();
  console.log('\n=== Dream Byte Solutions CRM — Initial Admin Bootstrap ===');
  console.log(`Database Topology: ${dbStatus.topologyType}`);
  console.log(`Eligibility Status: ${report.status}`);
  console.log(`Single-Bootstrap Guard Present: ${report.bootstrapGuardPresent}`);

  if (report.status !== 'NO_ADMIN_ACCOUNT' || report.bootstrapGuardPresent) {
    console.log('\nBootstrap is not eligible (an initial admin or guard already exists).');
    await disconnectDatabase();
    return;
  }

  if (report.eligibleEmployees.length === 0) {
    console.error('\nNo eligible active unlinked canonical employees found. Run seeds first.');
    await disconnectDatabase();
    process.exit(1);
  }

  console.log('\nEligible Canonical Employees:');
  for (const emp of report.eligibleEmployees) {
    console.log(
      `  - ${emp.employeeCode} | ${emp.fullName} | ${emp.workEmail} | ${emp.department}${emp.hasSuperAdminAssignment ? ' [Has SUPER_ADMIN role assignment]' : ''}`
    );
  }

  const rl = readline.createInterface({ input, output });
  try {
    const codeInput = (
      await rl.question('\nEnter Employee Code (e.g. EMP-DBS-001): ')
    )
      .trim()
      .toUpperCase();

    const selected = report.eligibleEmployees.find(
      (e) => e.employeeCode === codeInput
    );
    if (!selected) {
      console.error(`Employee code '${codeInput}' not found among eligible employees.`);
      process.exitCode = 1;
      return;
    }

    const emailAnswer = (
      await rl.question(`Enter Login Email [${selected.workEmail}]: `)
    ).trim();
    const loginEmail = emailAnswer || selected.workEmail;

    const confirm = (
      await rl.question(
        `\nConfirm provisioning initial INVITED SUPER_ADMIN for ${selected.fullName} (${loginEmail})? Type YES to proceed: `
      )
    ).trim();

    if (confirm !== 'YES') {
      console.log('Bootstrap cancelled by operator.');
      return;
    }

    const result = await bootstrapInitialSuperAdmin({
      employeeId: selected.id,
      loginEmail,
      operatorConfirmed: true,
      operatorLabel: process.env.USER || 'local-operator',
    });

    const frontendOrigin = env.FRONTEND_ORIGINS[0] || 'http://localhost:3000';
    console.log('\n✅ Initial Super Admin account provisioned in INVITED state.');
    console.log(`   Account ID: ${result.userId}`);
    console.log(`   Employee:   ${result.employeeCode}`);
    console.log(`   Expires At: ${result.expiresAt.toISOString()}`);
    console.log('\nOne-Time Local Setup URL (do NOT log or commit this URL):');
    console.log(`   ${frontendOrigin}/setup-account?token=${result.rawSetupToken}\n`);
  } finally {
    rl.close();
    await disconnectDatabase();
  }
}

main().catch(async (err) => {
  console.error('Bootstrap failed:', err instanceof Error ? err.message : err);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
