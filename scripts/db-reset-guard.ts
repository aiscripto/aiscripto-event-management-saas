import 'dotenv/config';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'postgres', 'pgbouncer']);
const SAFE_DB_PATTERN = /(dev|test|local|ephemeral|ci)/i;

/**
 * Safety guard executed BEFORE any local/test database reset command.
 * Refuses production/staging environments, remote hosts, or non-dev/test database names.
 */
function assertSafeResetTarget(): void {
  const nodeEnv = (process.env.NODE_ENV ?? 'development').toLowerCase();
  if (nodeEnv === 'production' || nodeEnv === 'staging') {
    throw new Error(`BLOCKED: Database reset is forbidden when NODE_ENV=${nodeEnv}.`);
  }

  const targetUrl = process.env.DIRECT_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim();
  if (!targetUrl) {
    throw new Error('BLOCKED: Neither DIRECT_DATABASE_URL nor DATABASE_URL is configured.');
  }

  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    throw new Error('BLOCKED: Target database URL is invalid.');
  }

  const host = parsed.hostname.toLowerCase();
  const dbName = parsed.pathname.replace(/^\//, '');

  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(
      `BLOCKED: Refusing to reset non-local database host "${host}". Only local/CI hosts are allowed.`
    );
  }

  if (!SAFE_DB_PATTERN.test(dbName)) {
    throw new Error(
      `BLOCKED: Refusing to reset database "${dbName}" because name does not indicate dev/test/local/ci.`
    );
  }

  if (process.env.CONFIRM_DB_RESET !== 'YES_ISOLATED_DEV_OR_TEST') {
    throw new Error(
      'BLOCKED: Set CONFIRM_DB_RESET=YES_ISOLATED_DEV_OR_TEST explicitly to confirm resetting the isolated database.'
    );
  }

  console.log(`Reset guard PASSED for isolated ${nodeEnv} database "${dbName}" on ${host}.`);
}

try {
  assertSafeResetTarget();
} catch (err: unknown) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
