import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SERVER_DIR = path.join(ROOT, 'server');

interface BoundaryRule {
  label: string;
  pattern: RegExp;
  allowedFiles?: ReadonlySet<string>;
}

const RULES: readonly BoundaryRule[] = [
  {
    label: 'Direct pg driver import restricted to server/database/',
    pattern: /from\s+['"]pg['"]/,
    allowedFiles: new Set(['server/database/connection.ts']),
  },
  {
    label: 'Direct Prisma adapter import restricted to server/database/',
    pattern: /from\s+['"]@prisma\/adapter-pg['"]/,
    allowedFiles: new Set(['server/database/prisma.ts']),
  },
  {
    label: 'Direct ioredis import restricted to server/cache/',
    pattern: /from\s+['"]ioredis['"]/,
    allowedFiles: new Set(['server/cache/redis.ts']),
  },
  {
    label: 'Direct bullmq import restricted to server/queue/',
    pattern: /from\s+['"]bullmq['"]/,
    allowedFiles: new Set(['server/queue/queue.ts', 'server/queue/worker.ts']),
  },
  {
    label: 'Forbidden dynamic code execution (eval / new Function)',
    pattern: /\beval\s*\(|\bnew\s+Function\s*\(/,
  },
  {
    label: 'Forbidden shell execution in server runtime',
    pattern: /from\s+['"](?:node:)?child_process['"]/,
  },
  {
    label: 'Forbidden console.* in server modules (use structured Pino logger)',
    pattern: /\bconsole\.(?:log|info|warn|debug)\s*\(/,
    allowedFiles: new Set(['server/queue/worker.ts']),
  },
];

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'generated' && dir.endsWith(path.join('server', 'database'))) {
        continue;
      }
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

const files = [
  ...(fs.existsSync(path.join(ROOT, 'server.ts')) ? [path.join(ROOT, 'server.ts')] : []),
  ...collectTsFiles(SERVER_DIR),
];

const violations: string[] = [];

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const content = fs.readFileSync(file, 'utf8');

  for (const rule of RULES) {
    if (rule.allowedFiles?.has(rel)) continue;
    if (rule.pattern.test(content)) {
      violations.push(`${rel}: ${rule.label}`);
    }
  }
}

if (violations.length > 0) {
  console.error('Module boundary & code safety checks FAILED:');
  for (const violation of violations) {
    console.error(`  - ${violation}`);
  }
  process.exit(1);
}

console.log(
  `Boundary & code safety checks PASSED (${files.length} server files, ${RULES.length} rules enforced).`
);
