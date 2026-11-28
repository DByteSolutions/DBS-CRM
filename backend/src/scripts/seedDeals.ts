import { env } from '../config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseConnection,
  getDatabaseStatus,
} from '../database/connection.js';
import { seedCanonicalDeals } from '../database/seeds/seedData/canonicalDealsSeed.js';

const ALLOWED_SEED_DB_NAMES = new Set([
  'dream_byte_crm_dev',
  'dream_byte_crm',
  'dream_byte_crm_integration_test',
]);

async function main() {
  if (env.NODE_ENV === 'production') {
    console.error('ERROR: deals:seed CLI is strictly prohibited in production environments.');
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

  console.log('\n=== Dream Byte Solutions CRM — Canonical Deals Seed (Dev / Test) ===');
  console.log(`Target Database: ${dbName}`);
  console.log(`Topology: ${status.topologyType}`);

  const seededCount = await seedCanonicalDeals();
  console.log(`Successfully seeded ${seededCount} realistic sample opportunities.\n`);

  await disconnectDatabase();
  process.exit(0);
}

main().catch(async (err) => {
  console.error('Failed to seed deals:', err);
  try {
    await disconnectDatabase();
  } catch {}
  process.exit(1);
});
