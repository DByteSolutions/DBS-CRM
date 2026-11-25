import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { env } from '../config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseConnection,
  getDatabaseStatus,
} from '../database/connection.js';
import { runCanonicalSeed } from '../database/seeds/seedRunner.js';

const ALLOWED_SEED_DB_NAMES = new Set([
  'dream_byte_crm_dev',
  'dream_byte_crm',
  'dream_byte_crm_integration_test',
]);

async function main() {
  const isDryRun = process.argv.includes('--dry-run');

  if (env.NODE_ENV === 'production') {
    console.error(
      'ERROR: db:seed CLI is strictly prohibited in production environments.'
    );
    process.exit(1);
  }

  await connectDatabase();
  const status = getDatabaseStatus();
  const dbName = getDatabaseConnection().db?.databaseName ?? 'unknown';

  if (!ALLOWED_SEED_DB_NAMES.has(dbName)) {
    console.error(
      `ERROR: Refusing to seed database '${dbName}'. Allowed development/test databases: ${[...ALLOWED_SEED_DB_NAMES].join(', ')}.`
    );
    await disconnectDatabase();
    process.exit(1);
  }

  if (!status.transactionsSupported) {
    console.error(
      'ERROR: Replica-set topology with transaction support is required.'
    );
    await disconnectDatabase();
    process.exit(1);
  }

  console.log('\n=== Dream Byte Solutions CRM — Canonical Database Seed ===');
  console.log(`Target Database: ${dbName}`);
  console.log(`Topology: ${status.topologyType}`);
  console.log(`Mode: ${isDryRun ? 'DRY-RUN (no changes will be written)' : 'APPLY'}`);

  const preview = await runCanonicalSeed({ dryRun: true });
  console.log('\nProposed Seed Summary (no login accounts or passwords):');
  console.log(`  - roles:                     +${preview.roles.inserted} insert, ${preview.roles.existing} existing`);
  console.log(`  - employees:                 +${preview.employees.inserted} insert, ${preview.employees.existing} existing`);
  console.log(`  - teams:                     +${preview.teams.inserted} insert, ${preview.teams.existing} existing`);
  console.log(`  - employee_role_assignments: +${preview.roleAssignments.inserted} insert, ${preview.roleAssignments.existing} existing`);
  console.log(`  - system_settings:           +${preview.settings.inserted} insert, ${preview.settings.existing} existing`);
  console.log(`  - holidays:                  +${preview.holidays.inserted} insert, ${preview.holidays.existing} existing`);
  console.log(`  - counters:                  +${preview.counters.inserted} insert, ${preview.counters.existing} existing`);

  if (isDryRun) {
    console.log('\nDry-run complete. Zero database records were modified.\n');
    await disconnectDatabase();
    return;
  }

  const rl = readline.createInterface({ input, output });
  try {
    const answer = (
      await rl.question(
        `\nConfirm applying canonical seed to '${dbName}'? Type YES to proceed: `
      )
    ).trim();

    if (answer !== 'YES') {
      console.log('Seed cancelled by operator. Zero changes applied.');
      return;
    }

    const applied = await runCanonicalSeed({ dryRun: false });
    console.log('\n✅ Canonical seed applied successfully.');
    console.log(JSON.stringify(applied, null, 2));
  } finally {
    rl.close();
    await disconnectDatabase();
  }
}

main().catch(async (err) => {
  console.error('Seed CLI failed:', err instanceof Error ? err.message : err);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
