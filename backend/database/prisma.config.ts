import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * Prisma 7.x configuration for the Enterprise AI Event & Workflow SaaS.
 *
 * Connection strategy:
 * - CLI migrations / introspection use DIRECT_DATABASE_URL (bypassing PgBouncer transaction pool).
 * - Falls back to DATABASE_URL for single-URL local/test environments.
 * - Never embeds credentials or fallback secret literals in source code.
 */
const datasourceUrl =
  process.env.DIRECT_DATABASE_URL?.trim() ||
  process.env.DATABASE_URL?.trim() ||
  'postgresql://invalid:invalid@127.0.0.1:5432/unconfigured';

export default defineConfig({
  schema: 'prisma/schema',
  migrations: {
    path: 'migrations',
    seed: 'tsx database/seeds/run-seed.ts --tier=system',
  },
  datasource: {
    url: datasourceUrl,
  },
});
