import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { buildAppConfig } from '../server/config/config.ts';
import { loadEnvOrThrow } from '../server/config/env.ts';
import { createDatabaseManager } from '../server/database/connection.ts';
import { createLoggerFromConfig } from '../server/logging/logger.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const MIGRATIONS_DIR = path.join(ROOT, 'database', 'migrations');
const SCHEMA_DIR = path.join(ROOT, 'database', 'prisma', 'schema');

function redactUrl(rawUrl: string | undefined): string {
  if (!rawUrl) return 'not_configured';
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.protocol}//${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}${parsed.pathname}`;
  } catch {
    return 'invalid_url';
  }
}

async function main(): Promise<void> {
  const env = loadEnvOrThrow(process.env);
  const config = buildAppConfig(env);
  const logger = createLoggerFromConfig(config);

  const schemaFiles = fs.existsSync(SCHEMA_DIR)
    ? fs.readdirSync(SCHEMA_DIR).filter((f) => f.endsWith('.prisma')).sort()
    : [];
  const migrationDirs = fs.existsSync(MIGRATIONS_DIR)
    ? fs
        .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort()
    : [];

  let modelCount = 0;
  for (const file of schemaFiles) {
    const content = fs.readFileSync(path.join(SCHEMA_DIR, file), 'utf8');
    modelCount += (content.match(/^model\s+\w+\s*\{/gm) ?? []).length;
  }

  const report: Record<string, unknown> = {
    environment: env.NODE_ENV,
    databaseUrl: redactUrl(config.database.url),
    directDatabaseUrl: redactUrl(config.database.directUrl),
    schemaFiles: schemaFiles.length,
    modelCount,
    checkedInMigrations: migrationDirs,
    liveConnection: {
      configured: config.database.configured,
      reachable: false,
    },
  };

  if (config.database.configured) {
    const db = createDatabaseManager(config, logger);
    try {
      const ping = await db.ping();
      report.liveConnection = { configured: true, ...ping };
      if (ping.connected) {
        const appliedRes = await db.query<{ migration_name: string; finished_at: Date | null }>(
          'SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY migration_name ASC'
        );
        const appliedSet = new Set(
          appliedRes.rows.filter((r) => r.finished_at !== null).map((r) => r.migration_name)
        );
        const pending = migrationDirs.filter((dir) => !appliedSet.has(dir));
        report.migrationsApplied = appliedSet.size;
        report.migrationsPending = pending;
      }
    } catch {
      report.migrationsNote =
        'Connected to PostgreSQL, but _prisma_migrations table is absent or inaccessible (run migrations first).';
    } finally {
      await db.close();
    }
  } else {
    report.migrationsNote =
      'Live migration check skipped because DATABASE_URL is not configured in this environment.';
  }

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
