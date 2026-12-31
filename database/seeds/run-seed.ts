import 'dotenv/config';
import { buildAppConfig } from '../../server/config/config.ts';
import { loadEnvOrThrow } from '../../server/config/env.ts';
import { createPrismaClientManager } from '../../server/database/prisma.ts';
import { createLoggerFromConfig } from '../../server/logging/logger.ts';
import { seedTier1SystemReference } from './tier1_system_reference.ts';
import { seedTier2DevDemoData } from './tier2_dev_demo_data.ts';
import { seedTier3TestFixtures } from './tier3_test_fixtures.ts';

type SeedTier = 'system' | 'demo' | 'test' | 'all-dev';

function parseTier(argv: string[]): SeedTier {
  const arg = argv.find((item) => item.startsWith('--tier='));
  const value = arg ? arg.slice('--tier='.length).trim() : 'system';
  if (value === 'system' || value === 'demo' || value === 'test' || value === 'all-dev') {
    return value;
  }
  throw new Error(`Invalid --tier value "${value}". Use system, demo, test, or all-dev.`);
}

async function main(): Promise<void> {
  const tier = parseTier(process.argv.slice(2));
  const env = loadEnvOrThrow(process.env);
  const config = buildAppConfig(env);
  const logger = createLoggerFromConfig(config);

  if (!config.database.configured) {
    console.error(
      'Database seed aborted: DATABASE_URL is not configured. Configure .env and start PostgreSQL first.'
    );
    process.exit(1);
  }

  // CLI seed runner connects directly via DIRECT_DATABASE_URL when provided (db_migrator role)
  const seedConfig = config.database.directUrl
    ? {
        ...config,
        database: { ...config.database, url: config.database.directUrl },
      }
    : config;

  const db = createPrismaClientManager(seedConfig, logger);
  try {
    const prisma = db.getClient();
    const results: unknown[] = [];

    if (tier === 'system' || tier === 'all-dev') {
      results.push(await seedTier1SystemReference(prisma));
    }
    if (tier === 'demo' || tier === 'all-dev') {
      results.push(await seedTier2DevDemoData(prisma, env.NODE_ENV));
    }
    if (tier === 'test') {
      results.push(await seedTier3TestFixtures(prisma, env.NODE_ENV));
    }

    console.log(JSON.stringify({ status: 'ok', tier, env: env.NODE_ENV, results }, null, 2));
  } finally {
    await db.close();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Seed failed: ${message}`);
  process.exit(1);
});
