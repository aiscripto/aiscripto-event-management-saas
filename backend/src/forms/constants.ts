/**
 * Authoritative Form Builder Domain Constants & Sanitizers (PROMPT 051–052).
 */

export const FORM_KINDS = [
  'CLASSIC',
  'CARD',
  'SURVEY',
  'REGISTRATION',
  'APPLICATION',
] as const;
export type FormKind = (typeof FORM_KINDS)[number];

export const FORM_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'PAUSED',
  'CLOSED',
  'ARCHIVED',
] as const;
export type FormStatus = (typeof FORM_STATUSES)[number];

export const FORM_VISIBILITIES = ['PUBLIC', 'UNLISTED', 'PRIVATE'] as const;
export type FormVisibility = (typeof FORM_VISIBILITIES)[number];

export const FORM_SECTION_TYPES = ['PAGE', 'SECTION'] as const;
export type FormSectionType = (typeof FORM_SECTION_TYPES)[number];

export const FORM_FIELD_TYPES = [
  'SHORT_TEXT',
  'LONG_TEXT',
  'EMAIL',
  'PHONE',
  'WEBSITE',
  'ADDRESS',
  'NUMBER',
  'CURRENCY',
  'RATING',
  'SCALE',
  'DATE',
  'TIME',
  'DATETIME',
  'DATE_RANGE',
  'DROPDOWN',
  'SEARCHABLE_DROPDOWN',
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'MULTI_SELECT',
  'CHECKBOX',
  'YES_NO',
  'FILE_UPLOAD',
  'IMAGE_UPLOAD',
  'SIGNATURE',
  'HIDDEN',
  'HEADING',
  'DESCRIPTION',
  'DIVIDER',
  'SPACER',
  'PAGE_BREAK',
  'CALCULATION',
  'MATRIX',
] as const;
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export const FORM_PII_CLASSIFICATIONS = [
  'NONE',
  'LOW',
  'PII',
  'SENSITIVE_PII',
] as const;
export type FormPiiClassification = (typeof FORM_PII_CLASSIFICATIONS)[number];

export const FORM_ACCESS_MODES = [
  'PUBLIC',
  'UNLISTED',
  'AUTHENTICATED_USER',
  'AUTHENTICATED_ORG',
  'PASSWORD_PROTECTED',
  'INVITE_ONLY',
  'EVENT_REGISTRATION',
] as const;
export type FormAccessMode = (typeof FORM_ACCESS_MODES)[number];

export const FORM_COLLABORATOR_ROLES = [
  'OWNER',
  'EDITOR',
  'VIEWER',
  'SUBMISSION_REVIEWER',
] as const;
export type FormCollaboratorRole = (typeof FORM_COLLABORATOR_ROLES)[number];

export const RESERVED_FORM_SLUGS = new Set([
  'new',
  'edit',
  'draft',
  'drafts',
  'templates',
  'themes',
  'submissions',
  'versions',
  'api',
  'admin',
  'public',
  'settings',
]);

export function normalizeFormSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 63);
}
