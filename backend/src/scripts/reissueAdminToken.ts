import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { env } from '../config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseConnection,
  getDatabaseStatus,
} from '../database/connection.js';
import {
  inspectInitialAdminEligibility,
  reissueInitialAdminActivationToken,
} from '../modules/auth/bootstrap.service.js';

const ALLOWED_DEV_DB_NAMES = new Set([
  'dream_byte_crm_dev',
  'dream_byte_crm',
  'dream_byte_crm_integration_test',
]);

async function main() {
  const isDryRun = process.argv.includes('--dry-run');

  if (env.NODE_ENV === 'production') {
    console.error(
      'ERROR: admin:reissue-token CLI is strictly restricted to non-production environments.'
    );
    process.exit(1);
  }

  await connectDatabase();
  const dbStatus = getDatabaseStatus();
  const dbName = getDatabaseConnection().db?.databaseName ?? 'unknown';

  if (!ALLOWED_DEV_DB_NAMES.has(dbName)) {
    console.error(
      `ERROR: Refusing to reissue admin token in database '${dbName}'. Allowed development/test databases: ${[...ALLOWED_DEV_DB_NAMES].join(', ')}.`
    );
    await disconnectDatabase();
    process.exit(1);
  }

  if (!dbStatus.transactionsSupported) {
    console.error(
      'ERROR: MongoDB replica-set transactions are required for initial admin token reissue.'
    );
    await disconnectDatabase();
    process.exit(1);
  }

  const report = await inspectInitialAdminEligibility();
  console.log('\n=== Dream Byte Solutions CRM — Reissue Initial Admin Activation Token ===');
  console.log(`Target Database:        ${dbName}`);
  console.log(`Topology:               ${dbStatus.topologyType}`);
  console.log(`Mode:                   ${isDryRun ? 'DRY-RUN (no changes will be written)' : 'APPLY'}`);
  console.log(`Eligibility Status:     ${report.status}`);
  console.log(`Single-Bootstrap Guard: ${report.bootstrapGuardPresent}`);

  if (report.status !== 'INVITED_ADMIN' || !report.bootstrapGuardPresent) {
    console.error(
      '\nERROR: Token reissue is only permitted when Eligibility Status is INVITED_ADMIN and the single-bootstrap guard is present.'
    );
    await disconnectDatabase();
    process.exit(1);
  }

  const pendingAdmin = report.existingAdmins.find((a) => a.status === 'INVITED');
  if (!pendingAdmin) {
    console.error('\nERROR: Pending INVITED Super Admin account not found.');
    await disconnectDatabase();
    process.exit(1);
  }

  console.log('\nPending Administrator Account:');
  console.log(`  - Account ID:  ${pendingAdmin.userId}`);
  console.log(`  - Login Email: ${pendingAdmin.email}`);
  console.log(`  - Status:      ${pendingAdmin.status}`);
  console.log(
    '\nAction Preview: Revoke previous activation token, store new SHA-256 hash (48h expiry), preserve User/Employee/Role/Guard, and record audit event.'
  );

  if (isDryRun) {
    console.log('\nDry-run complete. Zero database records were modified.\n');
    await disconnectDatabase();
    return;
  }

  const rl = readline.createInterface({ input, output });
  try {
    const confirm = (
      await rl.question(
        `\nConfirm revoking previous token and issuing a new 48h activation token for ${pendingAdmin.email}? Type YES to proceed: `
      )
    ).trim();

    if (confirm !== 'YES') {
      console.log('Token reissue cancelled by operator. Zero changes applied.');
      return;
    }

    const result = await reissueInitialAdminActivationToken({
      operatorConfirmed: true,
      operatorLabel: process.env.USER ?? 'local-operator',
    });

    const frontendOrigin = env.FRONTEND_ORIGINS[0] || 'http://localhost:3000';
    console.log('\n✅ Initial Super Admin activation token rotated successfully.');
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
  console.error('\n❌ Token reissue failed:', err instanceof Error ? err.message : err);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
