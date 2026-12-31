import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

const REQUIRED_FILES = [
  'README.md',
  '.gitignore',
  '.env.example',
  '.editorconfig',
  '.nvmrc',
  '.prettierrc.json',
  'package.json',
  'docker-compose.yml',
  'frontend/package.json',
  'frontend/tsconfig.json',
  'frontend/next.config.ts',
  'frontend/Dockerfile',
  'frontend/.env.example',
  'frontend/src/app/layout.tsx',
  'frontend/src/app/page.tsx',
  'frontend/src/app/api/health/route.ts',
  'frontend/src/app/api/v1/[...path]/route.ts',
  'frontend/src/auth/AuthContext.tsx',
  'frontend/src/components/LoginView.tsx',
  'backend/package.json',
  'backend/tsconfig.json',
  'backend/vitest.config.ts',
  'backend/Dockerfile',
  'backend/.env.example',
  'backend/src/server.ts',
  'backend/src/app.ts',
  'backend/src/config/env.ts',
  'backend/src/config/config.ts',
  'backend/src/logging/logger.ts',
  'backend/src/logging/redaction.ts',
  'backend/src/errors/error-catalog.ts',
  'backend/src/errors/app-error.ts',
  'backend/src/middleware/request-context.ts',
  'backend/src/middleware/error-handler.ts',
  'backend/src/database/connection.ts',
  'backend/src/cache/redis.ts',
  'backend/src/queue/queue.ts',
  'backend/src/queue/worker.ts',
  'backend/src/storage/storage.ts',
  'backend/src/health/health.ts',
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
  'backend/database/prisma.config.ts',
  'backend/database/migrations/migration_lock.toml',
  'backend/database/rls/tenant_rls_policies.sql',
  'backend/database/scripts/verify_rls_ct04.sql',
  'backend/database/scripts/ensure_partitions.sql',
  'backend/database/seeds/tier1_system_reference.ts',
  'backend/database/seeds/tier2_dev_demo_data.ts',
  'backend/database/seeds/tier3_test_fixtures.ts',
  'backend/database/seeds/run-seed.ts',
  'backend/src/database/prisma.ts',
  'backend/src/database/tenant-context.ts',
  'backend/src/database/repository.ts',
  'backend/src/database/uuid.ts',
  'backend/src/database/index.ts',
  'backend/scripts/db-status.ts',
  'backend/scripts/db-reset-guard.ts',
  'docs/database/25_DATABASE_IMPLEMENTATION.md',
  'docs/database/25_MIGRATION_OPERATIONS.md',
  'backend/src/auth/constants.ts',
  'backend/src/auth/identity.ts',
  'backend/src/auth/password.ts',
  'backend/src/auth/jwt.ts',
  'backend/src/auth/cookies.ts',
  'backend/src/auth/rate-limiter.ts',
  'backend/src/auth/token-store.ts',
  'backend/src/auth/repository.ts',
  'backend/src/auth/audit.ts',
  'backend/src/auth/service.ts',
  'backend/src/auth/middleware.ts',
  'backend/src/auth/routes.ts',
  'backend/src/auth/index.ts',
  'docs/authentication/26_AUTHENTICATION_ARCHITECTURE.md',
  'docs/authentication/26_AUTHENTICATION_API.md',
];

const REQUIRED_DIRS = [
  'frontend',
  'backend',
  'backend/database',
  'backend/tests',
  'packages',
  'infrastructure',
  'scripts',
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
  for (const rule of ['node_modules/', 'dist/', '.env', '!.env.example', 'coverage/', 'frontend/.next/']) {
    if (!gitignore.includes(rule)) {
      errors.push(`.gitignore missing expected rule: ${rule}`);
    }
  }
}

for (const envExampleRel of ['.env.example', 'backend/.env.example', 'frontend/.env.example']) {
  const envExamplePath = path.join(ROOT, envExampleRel);
  if (fs.existsSync(envExamplePath)) {
    const content = fs.readFileSync(envExamplePath, 'utf8');
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(content)) {
        errors.push(`${envExampleRel} matched secret pattern: ${pattern.label}`);
      }
    }
  }
}

const scanFiles = [
  'README.md',
  'backend/src/server.ts',
  'backend/src/config/env.ts',
  'backend/src/health/health.ts',
  '.github/workflows/ci.yml',
  '.github/workflows/pr-validation.yml',
  '.github/workflows/release-dry-run.yml',
  'docker-compose.yml',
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

for (const pkgRel of ['package.json', 'backend/package.json', 'frontend/package.json']) {
  const pkgPath = path.join(ROOT, pkgRel);
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
      engines?: { node?: string };
    };
    if (!pkg.engines?.node) {
      errors.push(`${pkgRel} missing engines.node runtime declaration`);
    }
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
