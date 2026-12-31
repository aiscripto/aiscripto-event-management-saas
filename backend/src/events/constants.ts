/**
 * Authoritative Event Management Domain Constants & Sanitizers (PROMPT 041–042).
 */

export const EVENT_TYPES = [
  'CONFERENCE',
  'CORPORATE',
  'SEMINAR',
  'WORKSHOP',
  'WEBINAR',
  'TRAINING',
  'TRADE_SHOW',
  'EXHIBITION',
  'NETWORKING',
  'COMMUNITY',
  'PRODUCT_LAUNCH',
  'FUNDRAISING',
  'HYBRID_SUMMIT',
  'PRIVATE_GATHERING',
  'CUSTOM',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_FORMATS = ['IN_PERSON', 'VIRTUAL', 'HYBRID'] as const;
export type EventFormat = (typeof EVENT_FORMATS)[number];

export const EVENT_STATUSES = [
  'DRAFT',
  'SCHEDULED',
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'CANCELLED',
  'ARCHIVED',
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_REGISTRATION_STATUSES = [
  'NOT_OPEN',
  'OPEN',
  'PAUSED',
  'WAITLIST_ONLY',
  'FULL',
  'APPROVAL_REQUIRED',
  'CLOSED',
] as const;
export type EventRegistrationStatus = (typeof EVENT_REGISTRATION_STATUSES)[number];

export const EVENT_VISIBILITIES = ['PUBLIC', 'UNLISTED', 'PRIVATE'] as const;
export type EventVisibility = (typeof EVENT_VISIBILITIES)[number];

export const EVENT_MEDIA_KINDS = ['BANNER', 'LOGO', 'GALLERY'] as const;
export type EventMediaKind = (typeof EVENT_MEDIA_KINDS)[number];

export const EVENT_MEDIA_ALLOWED_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const EVENT_MEDIA_MAX_BYTES = 5 * 1024 * 1024; // 5 MiB

export const RESERVED_EVENT_SLUGS = new Set([
  'new',
  'create',
  'edit',
  'settings',
  'archive',
  'archived',
  'categories',
  'media',
  'venues',
  'slug-availability',
  'api',
  'admin',
  'public',
  'discover',
  'search',
  'health',
  'login',
  'register',
]);

export const EVENT_AUDIT_ACTIONS = Object.freeze({
  EVENT_CREATED: 'EVENT_CREATED',
  EVENT_UPDATED: 'EVENT_UPDATED',
  EVENT_PUBLISHED: 'EVENT_PUBLISHED',
  EVENT_REPUBLISHED: 'EVENT_REPUBLISHED',
  EVENT_SCHEDULED: 'EVENT_SCHEDULED',
  EVENT_UNPUBLISHED: 'EVENT_UNPUBLISHED',
  EVENT_STARTED: 'EVENT_STARTED',
  EVENT_COMPLETED: 'EVENT_COMPLETED',
  EVENT_CANCELLED: 'EVENT_CANCELLED',
  EVENT_ARCHIVED: 'EVENT_ARCHIVED',
  EVENT_RESTORED: 'EVENT_RESTORED',
  EVENT_DELETED: 'EVENT_DELETED',
  EVENT_REGISTRATION_STATUS_CHANGED: 'EVENT_REGISTRATION_STATUS_CHANGED',
  EVENT_MEDIA_UPLOADED: 'EVENT_MEDIA_UPLOADED',
  EVENT_CATEGORY_CREATED: 'EVENT_CATEGORY_CREATED',
});

export const VALID_EVENT_STATUS_TRANSITIONS: Readonly<Record<EventStatus, readonly EventStatus[]>> =
  Object.freeze({
    DRAFT: ['SCHEDULED', 'PUBLISHED', 'ARCHIVED'],
    SCHEDULED: ['DRAFT', 'PUBLISHED', 'CANCELLED'],
    PUBLISHED: ['DRAFT', 'ONGOING', 'CANCELLED'],
    ONGOING: ['COMPLETED', 'CANCELLED'],
    COMPLETED: ['ARCHIVED'],
    CANCELLED: ['ARCHIVED'],
    ARCHIVED: ['DRAFT'],
  });

export const VALID_REGISTRATION_STATUS_BY_EVENT_STATUS: Readonly<
  Record<EventStatus, readonly EventRegistrationStatus[]>
> = Object.freeze({
  DRAFT: ['NOT_OPEN'],
  SCHEDULED: ['NOT_OPEN'],
  PUBLISHED: ['NOT_OPEN', 'OPEN', 'PAUSED', 'WAITLIST_ONLY', 'FULL', 'APPROVAL_REQUIRED', 'CLOSED'],
  ONGOING: ['NOT_OPEN', 'OPEN', 'PAUSED', 'WAITLIST_ONLY', 'FULL', 'APPROVAL_REQUIRED', 'CLOSED'],
  COMPLETED: ['CLOSED'],
  CANCELLED: ['CLOSED'],
  ARCHIVED: ['CLOSED'],
});

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;

export function normalizeEventSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 63);
}

export function suggestEventSlug(title: string): string {
  const base = normalizeEventSlug(title);
  if (base.length >= 3 && !RESERVED_EVENT_SLUGS.has(base)) {
    return base;
  }
  return `event-${base || 'draft'}`.slice(0, 63);
}

export function isValidEventSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && !RESERVED_EVENT_SLUGS.has(slug);
}

export function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Strips executable/dangerous HTML constructs from rich event descriptions
 * before persistence to prevent stored XSS.
 */
export function sanitizeEventHtml(raw: string): string {
  return raw
    .replace(/<\s*(script|iframe|object|embed|style|svg|math|form|input|button)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|style|svg|math|link|meta|base)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(?:"\s*(?:javascript|vbscript|data):[^"]*"|'\s*(?:javascript|vbscript|data):[^']*')/gi, '$1=""')
    .trim();
}

/**
 * Verifies image magic bytes against declared MIME type to block spoofed uploads.
 */
export function detectImageMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}
