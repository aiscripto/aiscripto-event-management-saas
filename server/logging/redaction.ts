export const REDACTED_VALUE = '[REDACTED]';

/**
 * Case-insensitive exact or suffix key matches that must always be redacted in logs.
 */
const SENSITIVE_KEY_PATTERNS: readonly RegExp[] = [
  /pass(word|phrase|code)?/i,
  /secret/i,
  /token/i,
  /api[-_]?key/i,
  /access[-_]?key/i,
  /private[-_]?key/i,
  /authorization/i,
  /proxy[-_]?authorization/i,
  /cookie/i,
  /set[-_]?cookie/i,
  /session[-_]?id/i,
  /jwt/i,
  /bearer/i,
  /credential/i,
  /card[-_]?number/i,
  /\bpan\b/i,
  /\bcvv\b/i,
  /\bcvc\b/i,
  /\bssn\b/i,
  /tax[-_]?id/i,
  /database[-_]?url/i,
  /direct[-_]?database[-_]?url/i,
  /read[-_]?replica[-_]?url/i,
  /redis[-_].*url/i,
  /connection[-_]?string/i,
  /signature/i,
];

/**
 * PII key names that are partially masked or redacted when logged inadvertently.
 */
const EMAIL_KEY_PATTERN = /^email$|email[-_]?address$/i;
const PHONE_KEY_PATTERN = /phone|mobile|msisdn/i;

/**
 * Value-level regexes for accidentally embedded credentials in log messages.
 */
const SECRET_VALUE_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /(?:postgres(?:ql)?|rediss?|mysql|mongodb(?:\+srv)?):\/\/[^:\s]+:[^@\s]+@/gi,
  /\bsk_(?:live|test)_[0-9A-Za-z]{12,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
];

export const PINO_REDACT_PATHS: string[] = [
  'password',
  '*.password',
  'token',
  '*.token',
  'accessToken',
  '*.accessToken',
  'refreshToken',
  '*.refreshToken',
  'secret',
  '*.secret',
  'apiKey',
  '*.apiKey',
  'authorization',
  'headers.authorization',
  'req.headers.authorization',
  'cookie',
  'headers.cookie',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'cardNumber',
  '*.cardNumber',
  'cvv',
  '*.cvv',
  'cvc',
  '*.cvc',
  'pan',
  '*.pan',
  'ssn',
  '*.ssn',
];

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
}

export function scrubStringSecrets(value: string): string {
  let scrubbed = value;
  for (const pattern of SECRET_VALUE_PATTERNS) {
    scrubbed = scrubbed.replace(pattern, (match) => {
      if (match.toLowerCase().startsWith('bearer ')) {
        return `Bearer ${REDACTED_VALUE}`;
      }
      if (match.includes('://')) {
        return match.replace(/:\/\/[^:\s]+:[^@\s]+@/, `://${REDACTED_VALUE}:${REDACTED_VALUE}@`);
      }
      return REDACTED_VALUE;
    });
  }
  return scrubbed;
}

export function maskEmail(email: string): string {
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) return REDACTED_VALUE;
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex);
  const visible = local.length <= 1 ? '*' : `${local[0]}***`;
  return `${visible}${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return REDACTED_VALUE;
  return `***${digits.slice(-4)}`;
}

/**
 * Recursively redacts sensitive keys, PII fields, and credential patterns.
 * Safe against circular references and bounded by maxDepth.
 */
export function redactValue(value: unknown, maxDepth = 6, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'string') {
    return scrubStringSecrets(value);
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof Error) {
    const serialized: Record<string, unknown> = {
      name: value.name,
      message: scrubStringSecrets(value.message),
    };
    const errorWithCode = value as Error & { code?: unknown; errId?: unknown; status?: unknown };
    if (errorWithCode.code !== undefined) serialized['code'] = errorWithCode.code;
    if (errorWithCode.errId !== undefined) serialized['errId'] = errorWithCode.errId;
    if (errorWithCode.status !== undefined) serialized['status'] = errorWithCode.status;
    if (value.stack) serialized['stack'] = scrubStringSecrets(value.stack);
    return serialized;
  }

  if (typeof value !== 'object') {
    return String(value);
  }

  if (seen.has(value)) {
    return '[Circular]';
  }
  if (maxDepth <= 0) {
    return '[MaxDepth]';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, maxDepth - 1, seen));
  }

  const output: Record<string, unknown> = {};
  for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveKey(key)) {
      output[key] = REDACTED_VALUE;
    } else if (EMAIL_KEY_PATTERN.test(key) && typeof entryValue === 'string') {
      output[key] = maskEmail(entryValue);
    } else if (PHONE_KEY_PATTERN.test(key) && typeof entryValue === 'string') {
      output[key] = maskPhone(entryValue);
    } else {
      output[key] = redactValue(entryValue, maxDepth - 1, seen);
    }
  }
  return output;
}
