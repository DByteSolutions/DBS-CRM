import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { seedCanonicalProjects } from '../database/seeds/seedData/canonicalProjectsSeed.js';
import { logger } from '../utils/logger.js';

async function main() {
  try {
    await connectDatabase();
    const count = await seedCanonicalProjects();
    logger.info({ count }, 'Project seeding script completed successfully');
  } catch (error) {
    logger.error({ error }, 'Failed to seed projects');
    process.exit(1);
  } finally {
    await disconnectDatabase();
  }
}

main();
