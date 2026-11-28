import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { seedCanonicalClients } from '../database/seeds/seedData/canonicalClientsSeed.js';
import { logger } from '../utils/logger.js';

async function main() {
  try {
    await connectDatabase();
    const count = await seedCanonicalClients();
    logger.info({ count }, 'Client seeding script completed successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to seed clients');
    process.exit(1);
  } finally {
    await disconnectDatabase();
  }
}

main();
