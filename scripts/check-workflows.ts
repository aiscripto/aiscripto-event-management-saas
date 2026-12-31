import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const WORKFLOWS_DIR = path.join(ROOT, '.github', 'workflows');

const SECRET_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'OpenAI/Stripe-style Secret Key', regex: /\bsk_(?:live|test)_[0-9a-zA-Z]{16,}\b/ },
  { label: 'GitHub PAT', regex: /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/ },
  { label: 'Private Key Header', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
];

const FORBIDDEN_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  {
    label: 'Unsafe pull_request_target trigger (use pull_request for fork safety)',
    regex: /^\s*pull_request_target\s*:/m,
  },
  {
    label: 'Broad write-all permissions (must use least-privilege permissions)',
    regex: /^\s*permissions\s*:\s*write-all\b/m,
  },
  {
    label: 'Unauthorized force push command',
    regex: /\bgit\s+push\b[^\n]*(?:--force|-f\b)/,
  },
  {
    label: 'Unauthorized production deployment command in foundation workflow',
    regex:
      /\b(?:terraform\s+apply|tofu\s+apply|kubectl\s+apply|helm\s+upgrade|aws\s+ecs\s+update-service|gcloud\s+run\s+deploy|vercel\s+--prod)\b/,
  },
];

function extractJobIds(content: string): string[] {
  const lines = content.split('\n');
  let inJobs = false;
  const ids: string[] = [];

  for (const line of lines) {
    if (/^jobs:\s*$/.test(line)) {
      inJobs = true;
      continue;
    }
    if (inJobs && /^[a-zA-Z0-9_-]+:/.test(line)) {
      break;
    }
    if (inJobs) {
      const match = /^ {2}([a-zA-Z0-9_-]+):\s*$/.exec(line);
      if (match?.[1]) {
        ids.push(match[1]);
      }
    }
  }
  return ids;
}

if (!fs.existsSync(WORKFLOWS_DIR)) {
  console.error(`Missing workflows directory: ${WORKFLOWS_DIR}`);
  process.exit(1);
}

const workflowFiles = fs
  .readdirSync(WORKFLOWS_DIR)
  .filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'))
  .sort();

if (workflowFiles.length === 0) {
  console.error('No GitHub Actions workflow files found in .github/workflows/.');
  process.exit(1);
}

const errors: string[] = [];

for (const fileName of workflowFiles) {
  const rel = `.github/workflows/${fileName}`;
  const content = fs.readFileSync(path.join(WORKFLOWS_DIR, fileName), 'utf8');

  if (!/^name:\s+.+/m.test(content)) {
    errors.push(`${rel}: missing top-level 'name:' field`);
  }
  if (!/^on:/m.test(content)) {
    errors.push(`${rel}: missing top-level 'on:' trigger block`);
  }
  if (!/^permissions:/m.test(content)) {
    errors.push(`${rel}: missing explicit least-privilege 'permissions:' block`);
  }
  if (!/^jobs:\s*$/m.test(content)) {
    errors.push(`${rel}: missing top-level 'jobs:' block`);
  }

  const jobIds = extractJobIds(content);
  if (jobIds.length === 0) {
    errors.push(`${rel}: no job definitions found under 'jobs:'`);
  }

  const seenJobs = new Set<string>();
  for (const jobId of jobIds) {
    if (seenJobs.has(jobId)) {
      errors.push(`${rel}: duplicate job ID '${jobId}'`);
    }
    seenJobs.add(jobId);
  }

  const timeoutMatches = content.match(/timeout-minutes:\s*\d+/g) ?? [];
  if (timeoutMatches.length < jobIds.length) {
    errors.push(
      `${rel}: expected timeout-minutes on all ${jobIds.length} jobs (found ${timeoutMatches.length})`
    );
  }

  const needsMatches = content.matchAll(/^\s+needs:\s*\[([^\]]+)\]/gm);
  for (const match of needsMatches) {
    const rawDeps = match[1] ?? '';
    for (const dep of rawDeps.split(',').map((item) => item.trim())) {
      if (dep && !seenJobs.has(dep)) {
        errors.push(`${rel}: job references unknown dependency '${dep}' in needs:`);
      }
    }
  }

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.regex.test(content)) {
      errors.push(`${rel}: ${rule.label}`);
    }
  }

  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(content)) {
      errors.push(`${rel}: matched secret pattern (${pattern.label})`);
    }
  }

  if (/\$\{\{\s*github\.event\.pull_request\.title\s*\}\}/.test(content)) {
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? '';
      if (line.includes('github.event.pull_request.title') && !/^\s*[A-Z0-9_]+:\s*/.test(line)) {
        errors.push(
          `${rel}:${i + 1}: pass github.event.pull_request.title through env: to prevent shell injection`
        );
      }
    }
  }
}

if (errors.length > 0) {
  console.error('GitHub Actions workflow policy validation FAILED:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `GitHub Actions workflow policy validation PASSED (${workflowFiles.length} workflow files checked).`
);
