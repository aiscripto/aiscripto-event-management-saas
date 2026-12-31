import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { formatEnvIssues, validateEnv } from '../server/config/env.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const MIN_NODE_MAJOR = 22;
const MIN_NODE_MINOR = 12;

function parseEnvFlag(): string | undefined {
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--env=')) {
      return arg.slice('--env='.length).trim();
    }
  }
  return undefined;
}

function checkNodeRuntime(): { ok: boolean; label: string; note?: string } {
  const raw = process.versions.node;
  const [majorStr, minorStr] = raw.split('.');
  const major = Number(majorStr);
  const minor = Number(minorStr);
  const nvmrcPath = path.join(ROOT, '.nvmrc');
  const targetNvmrc = fs.existsSync(nvmrcPath)
    ? fs.readFileSync(nvmrcPath, 'utf8').trim()
    : undefined;

  if (major < MIN_NODE_MAJOR || (major === MIN_NODE_MAJOR && minor < MIN_NODE_MINOR)) {
    return {
      ok: false,
      label: `v${raw}`,
      note: `Unsupported runtime — requires Node.js >= ${MIN_NODE_MAJOR}.${MIN_NODE_MINOR}.0`,
    };
  }

  if (targetNvmrc && String(major) !== targetNvmrc) {
    return {
      ok: true,
      label: `v${raw}`,
      note: `Compatible (target production LTS in .nvmrc is Node ${targetNvmrc}.x per DOC-013)`,
    };
  }

  return { ok: true, label: `v${raw}` };
}

function probeBinary(cmd: string): boolean {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const isStrictFlag = process.argv.includes('--strict');
const explicitEnv = parseEnvFlag();
const rawEnv: Record<string, string | undefined> = { ...process.env };

if (explicitEnv) {
  rawEnv['NODE_ENV'] = explicitEnv;
} else if (
  isStrictFlag &&
  rawEnv['NODE_ENV'] !== 'production' &&
  rawEnv['NODE_ENV'] !== 'staging'
) {
  rawEnv['NODE_ENV'] = 'production';
}

const targetMode = isStrictFlag
  ? `strict (${rawEnv['NODE_ENV'] ?? 'production'})`
  : (rawEnv['NODE_ENV'] ?? 'development');
const runtimeCheck = checkNodeRuntime();
const result = validateEnv(rawEnv);

const TRACKED_GROUPS: Array<{ label: string; keys: string[] }> = [
  { label: 'Core', keys: ['NODE_ENV', 'APP_NAME', 'APP_ROLE', 'HOST', 'PORT', 'LOG_LEVEL'] },
  {
    label: 'URLs & Origins',
    keys: ['APP_URL', 'API_BASE_URL', 'PUBLIC_SITE_BASE_URL', 'CORS_ALLOWED_ORIGINS'],
  },
  { label: 'PostgreSQL', keys: ['DATABASE_URL', 'DIRECT_DATABASE_URL', 'READ_REPLICA_URL'] },
  { label: 'Redis (Isolated Pools)', keys: ['REDIS_CACHE_URL', 'REDIS_QUEUE_URL'] },
  {
    label: 'Storage & Malware',
    keys: [
      'STORAGE_PROVIDER',
      'S3_ENDPOINT',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
      'CLAMAV_HOST',
    ],
  },
  {
    label: 'Auth & Cryptography',
    keys: [
      'ENCRYPTION_MASTER_KEY',
      'JWT_PRIVATE_KEY',
      'JWT_PUBLIC_KEY',
      'GOOGLE_OAUTH_CLIENT_ID',
      'GOOGLE_OAUTH_CLIENT_SECRET',
    ],
  },
  {
    label: 'AI Providers',
    keys: ['AI_DEFAULT_PROVIDER', 'GEMINI_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY'],
  },
  {
    label: 'Payments & Tax',
    keys: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'TAX_PROVIDER'],
  },
  {
    label: 'Email & Messaging',
    keys: [
      'EMAIL_PROVIDER',
      'SMTP_HOST',
      'SMTP_USER',
      'SMTP_PASSWORD',
      'TWILIO_ACCOUNT_SID',
      'TWILIO_AUTH_TOKEN',
    ],
  },
  {
    label: 'Edge & Observability',
    keys: [
      'TURNSTILE_SITE_KEY',
      'TURNSTILE_SECRET_KEY',
      'OTEL_EXPORTER_OTLP_ENDPOINT',
      'SENTRY_DSN',
    ],
  },
];

const PLACEHOLDERS = new Set(['MY_GEMINI_API_KEY', 'MY_APP_URL']);

console.log(`Environment Validation Summary (${targetMode}):`);
console.log(
  `\n[Runtime]\n  Node.js                        ${runtimeCheck.label}${runtimeCheck.note ? ` — ${runtimeCheck.note}` : ''}`
);
console.log(`  Platform                       ${process.platform} (${process.arch})`);

console.log('\n[Optional Local Toolchain]');
for (const tool of ['git', 'npm', 'bun', 'pnpm', 'docker', 'psql', 'redis-cli']) {
  const present = probeBinary(tool);
  console.log(`  ${tool.padEnd(30)} ${present ? 'AVAILABLE' : 'NOT INSTALLED'}`);
}

for (const group of TRACKED_GROUPS) {
  console.log(`\n[${group.label}]`);
  for (const key of group.keys) {
    const val = rawEnv[key]?.trim();
    const state = !val ? 'UNSET' : PLACEHOLDERS.has(val) ? 'PLACEHOLDER' : 'SET';
    console.log(`  ${key.padEnd(30)} ${state}`);
  }
}

if (!runtimeCheck.ok) {
  console.error(`\nRuntime Check FAILED:\n  - Node.js ${runtimeCheck.label}: ${runtimeCheck.note}`);
  process.exit(1);
}

if (!result.success) {
  console.error(`\nValidation FAILED:\n${formatEnvIssues(result.issues)}`);
  process.exit(1);
}

console.log('\nValidation PASSED (no secret values printed).');
