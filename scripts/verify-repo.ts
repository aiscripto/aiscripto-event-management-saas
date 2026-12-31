import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');

const REQUIRED_FILES = [
  'README.md',
  '.gitignore',
  '.env.example',
  '.editorconfig',
  '.nvmrc',
  '.prettierrc.json',
  'package.json',
  'tsconfig.json',
  'tsconfig.strict.json',
  'vitest.config.ts',
  'vite.config.ts',
  'server.ts',
  'server/app.ts',
  'server/config/env.ts',
  'server/config/config.ts',
  'server/logging/logger.ts',
  'server/logging/redaction.ts',
  'server/errors/error-catalog.ts',
  'server/errors/app-error.ts',
  'server/middleware/request-context.ts',
  'server/middleware/error-handler.ts',
  'server/database/connection.ts',
  'server/cache/redis.ts',
  'server/queue/queue.ts',
  'server/queue/worker.ts',
  'server/storage/storage.ts',
  'server/health/health.ts',
  '.github/workflows/ci.yml',
  '.github/workflows/pr-validation.yml',
  '.github/workflows/release-dry-run.yml',
  '.github/pull_request_template.md',
  'infrastructure/docker/docker-compose.yml',
  'infrastructure/docker/init-postgres.sql',
  'docs/PROJECT_STATUS.md',
  'docs/development/LOCAL_SETUP.md',
  'docs/development/ENVIRONMENT_VARIABLES.md',
  'docs/development/REPOSITORY_STRUCTURE.md',
  'docs/development/TROUBLESHOOTING.md',
  'docs/development/20_ENGINEERING_STANDARDS.md',
  'docs/development/20_INFRASTRUCTURE_GUIDE.md',
  'docs/development/20_TESTING_STRATEGY.md',
  'docs/development/21_ENVIRONMENT_VALIDATION.md',
  'docs/development/22_CI_CD_WORKFLOW.md',
  'docs/development/22_RELEASE_PROCESS.md',
  'database/prisma.config.ts',
  'database/migrations/migration_lock.toml',
  'database/rls/tenant_rls_policies.sql',
  'database/scripts/verify_rls_ct04.sql',
  'database/scripts/ensure_partitions.sql',
  'database/seeds/tier1_system_reference.ts',
  'database/seeds/tier2_dev_demo_data.ts',
  'database/seeds/tier3_test_fixtures.ts',
  'database/seeds/run-seed.ts',
  'server/database/prisma.ts',
  'server/database/tenant-context.ts',
  'server/database/repository.ts',
  'server/database/uuid.ts',
  'server/database/index.ts',
  'scripts/db-status.ts',
  'scripts/db-reset-guard.ts',
  'docs/database/25_DATABASE_IMPLEMENTATION.md',
  'docs/database/25_MIGRATION_OPERATIONS.md',
  'server/auth/constants.ts',
  'server/auth/identity.ts',
  'server/auth/password.ts',
  'server/auth/jwt.ts',
  'server/auth/cookies.ts',
  'server/auth/rate-limiter.ts',
  'server/auth/token-store.ts',
  'server/auth/repository.ts',
  'server/auth/audit.ts',
  'server/auth/service.ts',
  'server/auth/middleware.ts',
  'server/auth/routes.ts',
  'server/auth/index.ts',
  'docs/authentication/26_AUTHENTICATION_ARCHITECTURE.md',
  'docs/authentication/26_AUTHENTICATION_API.md',
];

const REQUIRED_DIRS = [
  'apps',
  'packages',
  'database',
  'infrastructure',
  'scripts',
  'tests',
  'docs/development',
];

const SECRET_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'OpenAI/Stripe-style Secret Key', regex: /\bsk_(?:live|test)_[0-9a-zA-Z]{16,}\b/ },
  { label: 'GitHub PAT', regex: /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/ },
  { label: 'Private Key Header', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
];

const errors: string[] = [];

for (const file of REQUIRED_FILES) {
  if (!fs.existsSync(path.join(ROOT, file))) {
    errors.push(`Missing required file: ${file}`);
  }
}

for (const dir of REQUIRED_DIRS) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full) || !fs.statSync(full).isDirectory()) {
    errors.push(`Missing required directory: ${dir}`);
  }
}

const gitignorePath = path.join(ROOT, '.gitignore');
if (fs.existsSync(gitignorePath)) {
  const gitignore = fs.readFileSync(gitignorePath, 'utf8');
  for (const rule of ['node_modules/', 'dist/', '.env', '!.env.example', 'coverage/']) {
    if (!gitignore.includes(rule)) {
      errors.push(`.gitignore missing expected rule: ${rule}`);
    }
  }
}

const envExamplePath = path.join(ROOT, '.env.example');
if (fs.existsSync(envExamplePath)) {
  const content = fs.readFileSync(envExamplePath, 'utf8');
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(content)) {
      errors.push(`.env.example matched secret pattern: ${pattern.label}`);
    }
  }
}

const scanFiles = [
  'README.md',
  'server.ts',
  'server/config/env.ts',
  'server/health/health.ts',
  '.github/workflows/ci.yml',
  '.github/workflows/pr-validation.yml',
  '.github/workflows/release-dry-run.yml',
  'infrastructure/docker/docker-compose.yml',
  'docs/development/21_ENVIRONMENT_VALIDATION.md',
  'docs/development/22_CI_CD_WORKFLOW.md',
  'docs/development/22_RELEASE_PROCESS.md',
];
for (const rel of scanFiles) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const content = fs.readFileSync(full, 'utf8');
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(content)) {
      errors.push(`${rel} matched secret pattern: ${pattern.label}`);
    }
  }
}

const pkgPath = path.join(ROOT, 'package.json');
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
    engines?: { node?: string };
  };
  if (!pkg.engines?.node) {
    errors.push('package.json missing engines.node runtime declaration');
  }
}

if (errors.length > 0) {
  console.error('Repository verification FAILED:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `Repository verification PASSED (${REQUIRED_FILES.length} files, ${REQUIRED_DIRS.length} directories checked, no secret patterns detected).`
);
