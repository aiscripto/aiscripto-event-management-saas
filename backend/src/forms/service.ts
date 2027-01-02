import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Logger } from 'pino';
import { hashIdentifier, hashPassword, verifyPassword } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { mapPrismaError } from '../database/repository.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from '../errors/app-error.ts';
import type { ObjectStoragePort } from '../storage/storage.ts';
import { authorizeResourceOrThrow } from '../tenancy/authorization.ts';
import { toDbTenantContext, type TrustedTenantContext } from '../tenancy/context.ts';
import { normalizeFormSlug, RESERVED_FORM_SLUGS, type FormStatus } from './constants.ts';
import {
  AISCRIPTO_THEME_PRESETS,
  DEFAULT_THEME_TOKENS,
  sanitizeThemeText,
  type FormThemeTokens,
} from './theme-presets.ts';
import {
  PLATFORM_FORM_TEMPLATES,
  type FormTemplateSchemaSnapshot,
} from './template-catalog.ts';
import {
  validateFormLogicRules,
  validateSubmissionWithLogic,
  type FormLogicRuleInput,
  type LogicAction,
  type LogicConditionGroup,
} from './logic-engine.ts';
import { serializeFieldAnswer, type FieldAdapterInput } from './field-adapters.ts';
import type {
  CreateFormInput,
  SaveFormDraftInput,
  UpdateFormInput,
  UpsertFormAccessRuleInput,
  UpsertFormCollaboratorInput,
} from './schemas.ts';

export interface FormThemeRecord {
  readonly id: string;
  readonly tenantId: string | null;
  readonly slug: string;
  readonly name: string;
  readonly isSystemPreset: boolean;
  readonly tokens: FormThemeTokens;
  readonly createdAt: Date | null;
  readonly updatedAt: Date | null;
}

export interface FormRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly workspaceId: string;
  readonly eventId: string | null;
  readonly themeId: string | null;
  readonly templateId: string | null;
  readonly activeVersionId: string | null;
  readonly slug: string;
  readonly title: string;
  readonly description: string | null;
  readonly formKind: string;
  readonly status: string;
  readonly visibility: string;
  readonly draftSchemaJson: Record<string, unknown>;
  readonly settingsJson: Record<string, unknown>;
  readonly submissionLimit: number | null;
  readonly closesAt: Date | null;
  readonly requiresCaptcha: boolean;
  readonly allowSaveContinue: boolean;
  readonly totalSubmissionsCount: number;
  readonly lockVersion: number;
  readonly publishedAt: Date | null;
  readonly archivedAt: Date | null;
  readonly createdByUserId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface FormSectionRecord {
  readonly id: string;
  readonly sectionKey: string;
  readonly parentSectionId: string | null;
  readonly title: string;
  readonly description: string | null;
  readonly sectionType: string;
  readonly pageIndex: number;
  readonly sortOrder: number;
  readonly layout: Record<string, unknown>;
}

export interface FormFieldRecord {
  readonly id: string;
  readonly sectionId: string | null;
  readonly fieldKey: string;
  readonly fieldType: string;
  readonly label: string;
  readonly isRequired: boolean;
  readonly isHiddenDefault: boolean;
  readonly piiClassification: string;
  readonly isIndexedForBi: boolean;
  readonly validation: Record<string, unknown>;
  readonly options: unknown;
  readonly sortOrder: number;
}

export interface FormVersionRecord {
  readonly id: string;
  readonly formId: string;
  readonly versionNumber: number;
  readonly schemaJson: Record<string, unknown>;
  readonly schemaHash: string;
  readonly isPublished: boolean;
  readonly changeSummary: string | null;
  readonly publishedByUserId: string | null;
  readonly publishedAt: Date;
}

export interface FormAccessRuleRecord {
  readonly id: string;
  readonly formId: string;
  readonly accessMode: string;
  readonly hasPassword: boolean;
  readonly allowedDomains: readonly string[];
  readonly requireEmailVerification: boolean;
  readonly maxSubmissionsPerEmail: number | null;
}

export interface FormCollaboratorRecord {
  readonly id: string;
  readonly formId: string;
  readonly userId: string;
  readonly collaboratorRole: string;
  readonly addedByUserId: string | null;
  readonly createdAt: Date;
}

export interface FormLogicRuleRecord {
  readonly id: string;
  readonly ruleKey: string;
  readonly ruleType: string;
  readonly conditionAst: LogicConditionGroup;
  readonly action: LogicAction;
  readonly priority: number;
  readonly isEnabled: boolean;
}

export interface FormTemplateRecord {
  readonly id: string;
  readonly tenantId: string | null;
  readonly slug: string;
  readonly name: string;
  readonly category: string;
  readonly formKind: string;
  readonly description: string | null;
  readonly isPlatformTemplate: boolean;
  readonly isFeatured: boolean;
  readonly schemaJson: FormTemplateSchemaSnapshot;
  readonly createdAt: Date | null;
  readonly updatedAt: Date | null;
}

export interface FormVersionDiff {
  readonly fromVersionNumber: number;
  readonly toVersionNumber: number;
  readonly addedFields: readonly string[];
  readonly removedFields: readonly string[];
  readonly modifiedFields: readonly string[];
  readonly sectionCountDelta: number;
  readonly ruleCountDelta: number;
}

export interface FormDetailBundle {
  readonly form: FormRecord;
  readonly sections: readonly FormSectionRecord[];
  readonly fields: readonly FormFieldRecord[];
  readonly logicRules: readonly FormLogicRuleRecord[];
  readonly accessRule: FormAccessRuleRecord | null;
  readonly collaborators: readonly FormCollaboratorRecord[];
}

export interface FormService {
  createForm(
    ctx: TrustedTenantContext,
    input: CreateFormInput,
    meta: AuthRequestMeta
  ): Promise<FormDetailBundle>;
  listForms(
    ctx: TrustedTenantContext,
    query?: {
      readonly q?: string;
      readonly status?: string;
      readonly formKind?: string;
      readonly eventId?: string;
      readonly includeArchived?: boolean;
      readonly limit?: number;
      readonly offset?: number;
    }
  ): Promise<{ readonly forms: readonly FormRecord[]; readonly totalCount: number }>;
  getFormById(ctx: TrustedTenantContext, formId: string): Promise<FormDetailBundle>;
  updateForm(
    ctx: TrustedTenantContext,
    formId: string,
    patch: UpdateFormInput,
    meta: AuthRequestMeta
  ): Promise<FormRecord>;
  saveDraftStructure(
    ctx: TrustedTenantContext,
    formId: string,
    input: SaveFormDraftInput,
    meta: AuthRequestMeta
  ): Promise<FormDetailBundle>;
  saveLogicRules(
    ctx: TrustedTenantContext,
    formId: string,
    rules: ReadonlyArray<FormLogicRuleInput>,
    lockVersion: number | undefined,
    meta: AuthRequestMeta
  ): Promise<{ readonly bundle: FormDetailBundle; readonly warnings: readonly string[] }>;
  validateSubmissionPreview(
    ctx: TrustedTenantContext,
    formId: string,
    answers: Record<string, unknown>
  ): Promise<ReturnType<typeof validateSubmissionWithLogic>>;
  publishForm(
    ctx: TrustedTenantContext,
    formId: string,
    changeSummary: string | undefined,
    meta: AuthRequestMeta
  ): Promise<{ readonly form: FormRecord; readonly version: FormVersionRecord }>;
  listVersions(ctx: TrustedTenantContext, formId: string): Promise<readonly FormVersionRecord[]>;
  listTemplates(
    ctx: TrustedTenantContext,
    query?: { readonly q?: string; readonly category?: string }
  ): Promise<readonly FormTemplateRecord[]>;
  createTemplateFromForm(
    ctx: TrustedTenantContext,
    formId: string,
    input: { readonly name: string; readonly category: string; readonly description?: string | null },
    meta: AuthRequestMeta
  ): Promise<FormTemplateRecord>;
  createFormFromTemplate(
    ctx: TrustedTenantContext,
    templateId: string,
    input: { readonly title?: string; readonly eventId?: string | null },
    meta: AuthRequestMeta
  ): Promise<FormDetailBundle>;
  duplicateTemplate(
    ctx: TrustedTenantContext,
    templateId: string,
    meta: AuthRequestMeta
  ): Promise<FormTemplateRecord>;
  deleteTemplate(
    ctx: TrustedTenantContext,
    templateId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly deleted: true; readonly templateId: string }>;
  duplicateForm(
    ctx: TrustedTenantContext,
    formId: string,
    input: { readonly title?: string },
    meta: AuthRequestMeta
  ): Promise<FormDetailBundle>;
  restoreVersionAsDraft(
    ctx: TrustedTenantContext,
    formId: string,
    versionId: string,
    meta: AuthRequestMeta
  ): Promise<FormDetailBundle>;
  compareVersions(
    ctx: TrustedTenantContext,
    formId: string,
    fromVersionId: string,
    toVersionId: string
  ): Promise<FormVersionDiff>;
  getVersionById(
    ctx: TrustedTenantContext,
    formId: string,
    versionId: string
  ): Promise<FormVersionRecord>;
  getPublicFormBySlug(
    orgSlug: string,
    formSlug: string,
    callerUserId?: string
  ): Promise<{
    readonly requiresPassword: boolean;
    readonly organization: { readonly name: string; readonly slug: string };
    readonly form: {
      readonly id: string;
      readonly title: string;
      readonly slug: string;
      readonly description: string | null;
      readonly formKind: string;
      readonly visibility: string;
      readonly accessMode: string;
      readonly submissionOpen: boolean;
      readonly closedReason: string | null;
      readonly settingsJson: Record<string, unknown>;
    };
    readonly version: {
      readonly id: string;
      readonly versionNumber: number;
      readonly schemaJson: Record<string, unknown>;
    } | null;
  }>;
  verifyPublicFormPassword(
    orgSlug: string,
    formSlug: string,
    password: string,
    ip?: string
  ): Promise<{
    readonly formAccessToken: string;
    readonly expiresInSeconds: number;
    readonly version: {
      readonly id: string;
      readonly versionNumber: number;
      readonly schemaJson: Record<string, unknown>;
    };
  }>;
  submitPublicForm(
    orgSlug: string,
    formSlug: string,
    input: {
      readonly answers: Record<string, unknown>;
      readonly respondentEmail?: string;
      readonly idempotencyKey?: string;
      readonly formAccessToken?: string;
    },
    callerUserId: string | undefined,
    meta: AuthRequestMeta
  ): Promise<{
    readonly submissionId: string;
    readonly referenceCode: string;
    readonly confirmation: {
      readonly mode: string;
      readonly title: string;
      readonly message: string;
      readonly redirectUrl: string | null;
      readonly nextStepsText: string | null;
    };
  }>;
  transitionStatus(
    ctx: TrustedTenantContext,
    formId: string,
    targetStatus: FormStatus,
    reason: string | undefined,
    meta: AuthRequestMeta
  ): Promise<FormRecord>;
  softDeleteForm(
    ctx: TrustedTenantContext,
    formId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly deleted: true; readonly formId: string }>;
  upsertAccessRule(
    ctx: TrustedTenantContext,
    formId: string,
    input: UpsertFormAccessRuleInput,
    meta: AuthRequestMeta
  ): Promise<FormAccessRuleRecord>;
  listCollaborators(
    ctx: TrustedTenantContext,
    formId: string
  ): Promise<readonly FormCollaboratorRecord[]>;
  upsertCollaborator(
    ctx: TrustedTenantContext,
    formId: string,
    input: UpsertFormCollaboratorInput,
    meta: AuthRequestMeta
  ): Promise<FormCollaboratorRecord>;
  removeCollaborator(
    ctx: TrustedTenantContext,
    formId: string,
    userId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly removed: true }>;
  listThemes(ctx: TrustedTenantContext): Promise<readonly FormThemeRecord[]>;
  createTheme(
    ctx: TrustedTenantContext,
    input: { readonly name: string; readonly slug?: string; readonly tokens: FormThemeTokens },
    meta: AuthRequestMeta
  ): Promise<FormThemeRecord>;
  updateTheme(
    ctx: TrustedTenantContext,
    themeId: string,
    patch: { readonly name?: string; readonly tokens?: FormThemeTokens },
    meta: AuthRequestMeta
  ): Promise<FormThemeRecord>;
  duplicateTheme(
    ctx: TrustedTenantContext,
    themeId: string,
    meta: AuthRequestMeta
  ): Promise<FormThemeRecord>;
  deleteTheme(
    ctx: TrustedTenantContext,
    themeId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly deleted: true; readonly themeId: string }>;
  uploadThemeAsset(
    ctx: TrustedTenantContext,
    input: { readonly fileName: string; readonly mimeType: 'image/png' | 'image/jpeg' | 'image/webp'; readonly base64Data: string }
  ): Promise<{ readonly url: string; readonly fileId: string; readonly mimeType: string; readonly sizeBytes: number }>;
  downloadThemeAsset(
    tenantId: string,
    fileId: string
  ): Promise<{ readonly buffer: Buffer; readonly mimeType: string }>;
}

const FORM_ACCESS_HMAC_SECRET =
  process.env['JWT_ACCESS_SECRET'] ||
  process.env['AUTH_PEPPER'] ||
  randomBytes(32).toString('hex');

const passwordAttempts = new Map<string, { count: number; lockedUntil: number }>();

const ALLOWED_TRANSITIONS: Record<string, readonly FormStatus[]> = {
  DRAFT: ['PUBLISHED', 'ARCHIVED'],
  PUBLISHED: ['PAUSED', 'CLOSED', 'ARCHIVED'],
  PAUSED: ['PUBLISHED', 'CLOSED', 'ARCHIVED'],
  CLOSED: ['PUBLISHED', 'ARCHIVED'],
  ARCHIVED: ['DRAFT'],
};

interface RawFormRow {
  id: string;
  tenant_id: string;
  workspace_id: string;
  event_id: string | null;
  theme_id: string | null;
  template_id: string | null;
  active_version_id: string | null;
  slug: string;
  title: string;
  description: string | null;
  form_kind: string;
  status: string;
  visibility: string;
  draft_schema_jsonb: Record<string, unknown>;
  settings_jsonb: Record<string, unknown>;
  submission_limit: number | null;
  closes_at: Date | null;
  requires_captcha: boolean;
  allow_save_continue: boolean;
  total_submissions_count: bigint;
  lock_version: number;
  published_at: Date | null;
  archived_at: Date | null;
  created_by_user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

function mapFormRow(r: RawFormRow): FormRecord {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    workspaceId: r.workspace_id,
    eventId: r.event_id,
    themeId: r.theme_id,
    templateId: r.template_id,
    activeVersionId: r.active_version_id,
    slug: r.slug,
    title: r.title,
    description: r.description,
    formKind: r.form_kind,
    status: r.status,
    visibility: r.visibility,
    draftSchemaJson: r.draft_schema_jsonb ?? {},
    settingsJson: r.settings_jsonb ?? {},
    submissionLimit: r.submission_limit,
    closesAt: r.closes_at ? new Date(r.closes_at) : null,
    requiresCaptcha: r.requires_captcha,
    allowSaveContinue: r.allow_save_continue,
    totalSubmissionsCount: Number(r.total_submissions_count),
    lockVersion: Number(r.lock_version),
    publishedAt: r.published_at ? new Date(r.published_at) : null,
    archivedAt: r.archived_at ? new Date(r.archived_at) : null,
    createdByUserId: r.created_by_user_id,
    createdAt: new Date(r.created_at),
    updatedAt: new Date(r.updated_at),
  };
}

export function createFormService(deps: {
  readonly prisma: PrismaDatabaseClient;
  readonly storage?: ObjectStoragePort;
  readonly logger: Logger;
}): FormService {
  const { prisma, storage, logger } = deps;

  function sanitizeTokens(tokens: FormThemeTokens): FormThemeTokens {
    return {
      ...tokens,
      branding: {
        ...tokens.branding,
        footerText: sanitizeThemeText(tokens.branding.footerText),
        successTitle: sanitizeThemeText(tokens.branding.successTitle),
        successMessage: sanitizeThemeText(tokens.branding.successMessage),
      },
    };
  }

  function hasValidImageMagic(buf: Buffer, mimeType: string): boolean {
    if (buf.length < 12) return false;
    if (mimeType === 'image/png') {
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mimeType === 'image/jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mimeType === 'image/webp') {
      return (
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  }

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError('Form service is unavailable because PostgreSQL is not configured.');
    }
  }

  async function resolveWorkspaceId(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    ctx: TrustedTenantContext
  ): Promise<string> {
    if (ctx.workspaceId && isValidEntityUuid(ctx.workspaceId)) {
      const ws = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "workspaces"
        WHERE "tenant_id" = ${ctx.tenantId}::uuid
          AND "id" = ${ctx.workspaceId}::uuid
          AND "archived_at" IS NULL
        LIMIT 1
      `;
      if (ws[0]) return ws[0].id;
    }
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "workspaces"
      WHERE "tenant_id" = ${ctx.tenantId}::uuid
        AND "organization_id" = ${ctx.organizationId}::uuid
        AND "archived_at" IS NULL
      ORDER BY "created_at" ASC
      LIMIT 1
    `;
    if (!rows[0]) {
      throw new ConflictError('Organization has no active workspace to host forms.');
    }
    return rows[0].id;
  }

  async function loadFormRow(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    formId: string
  ): Promise<RawFormRow> {
    const rows = await tx.$queryRaw<RawFormRow[]>`
      SELECT
        "id", "tenant_id", "workspace_id", "event_id", "theme_id", "template_id",
        "active_version_id", "slug"::text AS "slug", "title", "description",
        "form_kind", "status", "visibility", "draft_schema_jsonb", "settings_jsonb",
        "submission_limit", "closes_at", "requires_captcha", "allow_save_continue",
        "total_submissions_count", "lock_version", "published_at", "archived_at",
        "created_by_user_id", "created_at", "updated_at"
      FROM "forms"
      WHERE "tenant_id" = ${tenantId}::uuid
        AND "id" = ${formId}::uuid
        AND "deleted_at" IS NULL
      LIMIT 1
    `;
    if (!rows[0]) throw new NotFoundError('Form not found.');
    return rows[0];
  }

  async function loadBundle(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    formId: string
  ): Promise<FormDetailBundle> {
    const formRow = await loadFormRow(tx, tenantId, formId);

    const sectionRows = await tx.$queryRaw<
      Array<{
        id: string;
        section_key: string;
        parent_section_id: string | null;
        title: string;
        description: string | null;
        section_type: string;
        page_index: number;
        sort_order: number;
        layout_jsonb: Record<string, unknown>;
      }>
    >`
      SELECT "id", "section_key", "parent_section_id", "title", "description", "section_type", "page_index", "sort_order", "layout_jsonb"
      FROM "form_sections"
      WHERE "tenant_id" = ${tenantId}::uuid AND "form_id" = ${formId}::uuid
      ORDER BY "page_index" ASC, "sort_order" ASC, "section_key" ASC
    `;

    const fieldRows = await tx.$queryRaw<
      Array<{
        id: string;
        section_id: string | null;
        field_key: string;
        field_type: string;
        label: string;
        is_required: boolean;
        is_hidden_default: boolean;
        pii_classification: string;
        is_indexed_for_bi: boolean;
        validation_jsonb: Record<string, unknown>;
        options_jsonb: unknown;
        sort_order: number;
      }>
    >`
      SELECT "id", "section_id", "field_key", "field_type", "label",
             "is_required", "is_hidden_default", "pii_classification", "is_indexed_for_bi",
             "validation_jsonb", "options_jsonb", "sort_order"
      FROM "form_fields"
      WHERE "tenant_id" = ${tenantId}::uuid AND "form_id" = ${formId}::uuid
      ORDER BY "sort_order" ASC, "field_key" ASC
    `;

    const accessRows = await tx.$queryRaw<
      Array<{
        id: string;
        form_id: string;
        access_mode: string;
        password_hash: string | null;
        allowed_domains: string[];
        require_email_verification: boolean;
        max_submissions_per_email: number | null;
      }>
    >`
      SELECT "id", "form_id", "access_mode", "password_hash", "allowed_domains",
             "require_email_verification", "max_submissions_per_email"
      FROM "form_access_rules"
      WHERE "tenant_id" = ${tenantId}::uuid AND "form_id" = ${formId}::uuid
      LIMIT 1
    `;

    const collabRows = await tx.$queryRaw<
      Array<{
        id: string;
        form_id: string;
        user_id: string;
        collaborator_role: string;
        added_by_user_id: string | null;
        created_at: Date;
      }>
    >`
      SELECT "id", "form_id", "user_id", "collaborator_role", "added_by_user_id", "created_at"
      FROM "form_collaborators"
      WHERE "tenant_id" = ${tenantId}::uuid AND "form_id" = ${formId}::uuid
      ORDER BY "created_at" ASC
    `;

    const logicRows = await tx.$queryRaw<
      Array<{
        id: string;
        rule_key: string;
        rule_type: string;
        condition_ast_jsonb: LogicConditionGroup;
        action_jsonb: LogicAction;
        priority: number;
        is_enabled: boolean;
      }>
    >`
      SELECT "id", "rule_key", "rule_type", "condition_ast_jsonb", "action_jsonb", "priority", "is_enabled"
      FROM "form_logic_rules"
      WHERE "tenant_id" = ${tenantId}::uuid AND "form_id" = ${formId}::uuid
      ORDER BY "priority" ASC, "rule_key" ASC
    `;

    return {
      form: mapFormRow(formRow),
      sections: sectionRows.map((s) => ({
        id: s.id,
        sectionKey: s.section_key,
        parentSectionId: s.parent_section_id,
        title: s.title,
        description: s.description,
        sectionType: s.section_type,
        pageIndex: s.page_index,
        sortOrder: s.sort_order,
        layout: s.layout_jsonb ?? {},
      })),
      fields: fieldRows.map((f) => ({
        id: f.id,
        sectionId: f.section_id,
        fieldKey: f.field_key,
        fieldType: f.field_type,
        label: f.label,
        isRequired: f.is_required,
        isHiddenDefault: f.is_hidden_default,
        piiClassification: f.pii_classification,
        isIndexedForBi: f.is_indexed_for_bi,
        validation: f.validation_jsonb ?? {},
        options: f.options_jsonb ?? null,
        sortOrder: f.sort_order,
      })),
      logicRules: logicRows.map((r) => ({
        id: r.id,
        ruleKey: r.rule_key,
        ruleType: r.rule_type,
        conditionAst: r.condition_ast_jsonb,
        action: r.action_jsonb,
        priority: r.priority,
        isEnabled: r.is_enabled,
      })),
      accessRule: accessRows[0]
        ? {
            id: accessRows[0].id,
            formId: accessRows[0].form_id,
            accessMode: accessRows[0].access_mode,
            hasPassword: Boolean(accessRows[0].password_hash),
            allowedDomains: Array.isArray(accessRows[0].allowed_domains)
              ? accessRows[0].allowed_domains
              : [],
            requireEmailVerification: accessRows[0].require_email_verification,
            maxSubmissionsPerEmail: accessRows[0].max_submissions_per_email,
          }
        : null,
      collaborators: collabRows.map((c) => ({
        id: c.id,
        formId: c.form_id,
        userId: c.user_id,
        collaboratorRole: c.collaborator_role,
        addedByUserId: c.added_by_user_id,
        createdAt: new Date(c.created_at),
      })),
    };
  }

  return {
    async createForm(ctx, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'create' }, logger);
      ensureConfigured();

      const slug = normalizeFormSlug(input.slug ?? input.title);
      if (slug.length < 2 || RESERVED_FORM_SLUGS.has(slug)) {
        throw new ValidationError([
          { field: 'slug', rule: 'INVALID_SLUG', message: 'Form slug is invalid or reserved.' },
        ]);
      }

      const formId = generateUuidV7();
      const pageId = generateUuidV7();
      const now = new Date();

      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const workspaceId = await resolveWorkspaceId(tx, ctx);

          if (input.eventId) {
            const evRows = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "events"
              WHERE "tenant_id" = ${ctx.tenantId}::uuid
                AND "id" = ${input.eventId}::uuid
                AND "deleted_at" IS NULL
              LIMIT 1
            `;
            if (!evRows[0]) {
              throw new NotFoundError('Referenced event was not found in this organization.');
            }
          }

          if (input.themeId) {
            const themeRows = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "form_themes"
              WHERE ("tenant_id" IS NULL OR "tenant_id" = ${ctx.tenantId}::uuid)
                AND "id" = ${input.themeId}::uuid
              LIMIT 1
            `;
            if (!themeRows[0]) throw new NotFoundError('Form theme not found.');
          }

          const initialDraftSchema = {
            pages: [{ sectionKey: 'page-1', title: 'Page 1', pageIndex: 0 }],
            fields: [],
          };

          await tx.$executeRaw`
            INSERT INTO "forms" (
              "id", "tenant_id", "workspace_id", "event_id", "theme_id", "template_id",
              "slug", "title", "description", "form_kind", "status", "visibility",
              "draft_schema_jsonb", "settings_jsonb", "submission_limit", "closes_at",
              "requires_captcha", "allow_save_continue", "created_by_user_id", "created_at", "updated_at"
            ) VALUES (
              ${formId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid,
              ${input.eventId ?? null}::uuid, ${input.themeId ?? null}::uuid, ${input.templateId ?? null}::uuid,
              ${slug}::citext, ${input.title}, ${input.description ?? null},
              ${input.formKind}, 'DRAFT', ${input.visibility},
              ${JSON.stringify(initialDraftSchema)}::jsonb,
              ${JSON.stringify(input.settings ?? {})}::jsonb,
              ${input.submissionLimit ?? null}, ${input.closesAt ? new Date(input.closesAt) : null},
              ${input.requiresCaptcha ?? true}, ${input.allowSaveContinue ?? false},
              ${ctx.userId}::uuid, ${now}, ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "form_sections" (
              "id", "tenant_id", "workspace_id", "form_id", "section_key", "title", "section_type", "page_index", "sort_order"
            ) VALUES (
              ${pageId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid, ${formId}::uuid,
              'page-1', 'Page 1', 'PAGE', 0, 0
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'FORM_CREATED', 'FORM', ${formId}::uuid,
              ${JSON.stringify({ slug, title: input.title, formKind: input.formKind, eventId: input.eventId ?? null })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;

          return loadBundle(tx, ctx.tenantId, formId);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async listForms(ctx, query = {}) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'read' }, logger);
      ensureConfigured();

      const limit = Math.min(100, Math.max(1, Number(query.limit ?? 20)));
      const offset = Math.max(0, Number(query.offset ?? 0));
      const includeArchived = Boolean(query.includeArchived);
      const qLike = query.q?.trim() ? `%${query.q.trim()}%` : null;
      const statusFilter = query.status?.trim().toUpperCase() || null;
      const kindFilter = query.formKind?.trim().toUpperCase() || null;
      const eventFilter = query.eventId && isValidEntityUuid(query.eventId) ? query.eventId : null;

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const countRows = await tx.$queryRaw<Array<{ total: number }>>`
          SELECT COUNT(*)::int AS "total"
          FROM "forms"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "deleted_at" IS NULL
            AND (${includeArchived}::boolean = true OR "status" <> 'ARCHIVED')
            AND (${statusFilter}::text IS NULL OR "status" = ${statusFilter})
            AND (${kindFilter}::text IS NULL OR "form_kind" = ${kindFilter})
            AND (${eventFilter}::uuid IS NULL OR "event_id" = ${eventFilter}::uuid)
            AND (
              ${qLike}::text IS NULL
              OR "title" ILIKE ${qLike}
              OR "slug"::text ILIKE ${qLike}
            )
        `;

        const rows = await tx.$queryRaw<RawFormRow[]>`
          SELECT
            "id", "tenant_id", "workspace_id", "event_id", "theme_id", "template_id",
            "active_version_id", "slug"::text AS "slug", "title", "description",
            "form_kind", "status", "visibility", "draft_schema_jsonb", "settings_jsonb",
            "submission_limit", "closes_at", "requires_captcha", "allow_save_continue",
            "total_submissions_count", "lock_version", "published_at", "archived_at",
            "created_by_user_id", "created_at", "updated_at"
          FROM "forms"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "deleted_at" IS NULL
            AND (${includeArchived}::boolean = true OR "status" <> 'ARCHIVED')
            AND (${statusFilter}::text IS NULL OR "status" = ${statusFilter})
            AND (${kindFilter}::text IS NULL OR "form_kind" = ${kindFilter})
            AND (${eventFilter}::uuid IS NULL OR "event_id" = ${eventFilter}::uuid)
            AND (
              ${qLike}::text IS NULL
              OR "title" ILIKE ${qLike}
              OR "slug"::text ILIKE ${qLike}
            )
          ORDER BY "updated_at" DESC
          LIMIT ${limit}::integer
          OFFSET ${offset}::integer
        `;

        return {
          forms: rows.map(mapFormRow),
          totalCount: Number(countRows[0]?.total ?? 0),
        };
      });
    },

    async getFormById(ctx, formId) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), (tx) =>
        loadBundle(tx, ctx.tenantId, formId)
      );
    },

    async updateForm(ctx, formId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      const now = new Date();
      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const existing = await loadFormRow(tx, ctx.tenantId, formId);
          if (patch.lockVersion !== undefined && patch.lockVersion !== Number(existing.lock_version)) {
            throw new ConflictError('Form has been modified concurrently. Refresh and retry.');
          }

          let nextSlug = existing.slug;
          if (patch.slug !== undefined) {
            nextSlug = normalizeFormSlug(patch.slug);
            if (nextSlug.length < 2 || RESERVED_FORM_SLUGS.has(nextSlug)) {
              throw new ValidationError([
                { field: 'slug', rule: 'INVALID_SLUG', message: 'Form slug is invalid or reserved.' },
              ]);
            }
          }

          if (patch.eventId) {
            const evRows = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "events"
              WHERE "tenant_id" = ${ctx.tenantId}::uuid
                AND "id" = ${patch.eventId}::uuid
                AND "deleted_at" IS NULL
              LIMIT 1
            `;
            if (!evRows[0]) throw new NotFoundError('Referenced event not found in this organization.');
          }

          const mergedSettings = patch.settings
            ? { ...(existing.settings_jsonb ?? {}), ...patch.settings }
            : existing.settings_jsonb ?? {};

          await tx.$executeRaw`
            UPDATE "forms"
            SET
              "title" = ${patch.title ?? existing.title},
              "slug" = ${nextSlug}::citext,
              "description" = ${patch.description !== undefined ? patch.description : existing.description},
              "form_kind" = ${patch.formKind ?? existing.form_kind},
              "visibility" = ${patch.visibility ?? existing.visibility},
              "event_id" = ${patch.eventId !== undefined ? patch.eventId : existing.event_id}::uuid,
              "theme_id" = ${patch.themeId !== undefined ? patch.themeId : existing.theme_id}::uuid,
              "submission_limit" = ${patch.submissionLimit !== undefined ? patch.submissionLimit : existing.submission_limit},
              "closes_at" = ${patch.closesAt !== undefined ? (patch.closesAt ? new Date(patch.closesAt) : null) : existing.closes_at},
              "requires_captcha" = ${patch.requiresCaptcha ?? existing.requires_captcha},
              "allow_save_continue" = ${patch.allowSaveContinue ?? existing.allow_save_continue},
              "settings_jsonb" = ${JSON.stringify(mergedSettings)}::jsonb,
              "lock_version" = "lock_version" + 1,
              "updated_at" = ${now}
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${formId}::uuid
          `;

          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'FORM_UPDATED', 'FORM', ${formId}::uuid,
              ${JSON.stringify({ title: patch.title ?? existing.title, slug: nextSlug })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;

          const updated = await loadFormRow(tx, ctx.tenantId, formId);
          return mapFormRow(updated);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async saveDraftStructure(ctx, formId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const existing = await loadFormRow(tx, ctx.tenantId, formId);
        if (input.lockVersion !== undefined && input.lockVersion !== Number(existing.lock_version)) {
          throw new ConflictError('Form draft changed concurrently. Reload before saving.');
        }

        await tx.$executeRaw`
          DELETE FROM "form_fields"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
        `;
        await tx.$executeRaw`
          DELETE FROM "form_sections"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
        `;

        const sectionIdByKey = new Map<string, string>();
        for (const sec of input.sections) {
          const secId = sec.id && isValidEntityUuid(sec.id) ? sec.id : generateUuidV7();
          sectionIdByKey.set(sec.sectionKey, secId);
        }

        // Insert pages first, then child sections so parentSectionId resolves cleanly
        const orderedSections = [...input.sections].sort((a, b) =>
          a.sectionType === 'PAGE' && b.sectionType !== 'PAGE' ? -1 : 1
        );
        for (const sec of orderedSections) {
          const secId = sectionIdByKey.get(sec.sectionKey)!;
          const parentId = sec.parentSectionKey ? sectionIdByKey.get(sec.parentSectionKey) ?? null : null;
          await tx.$executeRaw`
            INSERT INTO "form_sections" (
              "id", "tenant_id", "workspace_id", "form_id", "parent_section_id",
              "section_key", "title", "description", "section_type", "page_index", "sort_order", "layout_jsonb"
            ) VALUES (
              ${secId}::uuid, ${ctx.tenantId}::uuid, ${existing.workspace_id}::uuid, ${formId}::uuid,
              ${parentId}::uuid, ${sec.sectionKey}, ${sec.title}, ${sec.description ?? null}, ${sec.sectionType},
              ${sec.pageIndex}, ${sec.sortOrder}, ${JSON.stringify(sec.layout ?? {})}::jsonb
            )
          `;
        }

        for (const fld of input.fields) {
          const fldId = fld.id && isValidEntityUuid(fld.id) ? fld.id : generateUuidV7();
          const secId = fld.sectionKey ? sectionIdByKey.get(fld.sectionKey) ?? null : null;
          await tx.$executeRaw`
            INSERT INTO "form_fields" (
              "id", "tenant_id", "workspace_id", "form_id", "section_id",
              "field_key", "field_type", "label", "is_required", "is_hidden_default",
              "pii_classification", "is_indexed_for_bi", "validation_jsonb", "options_jsonb", "sort_order"
            ) VALUES (
              ${fldId}::uuid, ${ctx.tenantId}::uuid, ${existing.workspace_id}::uuid, ${formId}::uuid,
              ${secId}::uuid, ${fld.fieldKey}, ${fld.fieldType}, ${fld.label},
              ${fld.isRequired}, ${fld.isHiddenDefault}, ${fld.piiClassification},
              ${fld.isIndexedForBi}, ${JSON.stringify(fld.validation ?? {})}::jsonb,
              ${fld.options ? JSON.stringify(fld.options) : null}::jsonb, ${fld.sortOrder}
            )
          `;
        }

        const draftSchema = {
          sections: input.sections,
          fields: input.fields,
        };

        await tx.$executeRaw`
          UPDATE "forms"
          SET "draft_schema_jsonb" = ${JSON.stringify(draftSchema)}::jsonb,
              "lock_version" = "lock_version" + 1,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${formId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_DRAFT_SAVED', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ sectionCount: input.sections.length, fieldCount: input.fields.length })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return loadBundle(tx, ctx.tenantId, formId);
      });
    },

    async publishForm(ctx, formId, changeSummary, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'publish' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const bundle = await loadBundle(tx, ctx.tenantId, formId);
        if (bundle.fields.length === 0) {
          throw new ValidationError([
            { field: 'fields', rule: 'EMPTY_FORM', message: 'Add at least one field before publishing.' },
          ]);
        }

        const maxRows = await tx.$queryRaw<Array<{ max_ver: number }>>`
          SELECT COALESCE(MAX("version_number"), 0)::int AS "max_ver"
          FROM "form_versions"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
        `;
        const nextVersionNumber = Number(maxRows[0]?.max_ver ?? 0) + 1;

        let resolvedTheme: FormThemeTokens = DEFAULT_THEME_TOKENS;
        if (bundle.form.themeId) {
          const tRows = await tx.$queryRaw<Array<{ tokens_jsonb: FormThemeTokens }>>`
            SELECT "tokens_jsonb" FROM "form_themes"
            WHERE ("tenant_id" = ${ctx.tenantId}::uuid OR "tenant_id" IS NULL)
              AND "id" = ${bundle.form.themeId}::uuid
            LIMIT 1
          `;
          if (tRows[0]?.tokens_jsonb) resolvedTheme = tRows[0].tokens_jsonb;
        } else if (
          bundle.form.settingsJson &&
          typeof bundle.form.settingsJson === 'object' &&
          'inlineTheme' in bundle.form.settingsJson &&
          bundle.form.settingsJson['inlineTheme']
        ) {
          resolvedTheme = bundle.form.settingsJson['inlineTheme'] as FormThemeTokens;
        }

        const snapshot = {
          formId,
          title: bundle.form.title,
          description: bundle.form.description,
          formKind: bundle.form.formKind,
          settings: bundle.form.settingsJson,
          theme: resolvedTheme,
          sections: bundle.sections,
          fields: bundle.fields,
          logicRules: bundle.logicRules,
        };
        const canonicalJson = JSON.stringify(snapshot);
        const schemaHash = createHash('sha256').update(canonicalJson).digest('hex');
        const versionId = generateUuidV7();

        await tx.$executeRaw`
          INSERT INTO "form_versions" (
            "id", "tenant_id", "workspace_id", "form_id", "version_number",
            "schema_jsonb", "schema_hash", "is_published", "change_summary",
            "published_by_user_id", "published_at"
          ) VALUES (
            ${versionId}::uuid, ${ctx.tenantId}::uuid, ${bundle.form.workspaceId}::uuid, ${formId}::uuid,
            ${nextVersionNumber}, ${canonicalJson}::jsonb, ${schemaHash}, true,
            ${changeSummary ?? null}, ${ctx.userId}::uuid, ${now}
          )
        `;

        await tx.$executeRaw`
          UPDATE "forms"
          SET "active_version_id" = ${versionId}::uuid,
              "status" = 'PUBLISHED',
              "published_at" = COALESCE("published_at", ${now}),
              "lock_version" = "lock_version" + 1,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${formId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_PUBLISHED', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ versionId, versionNumber: nextVersionNumber, schemaHash })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        const updatedForm = await loadFormRow(tx, ctx.tenantId, formId);
        return {
          form: mapFormRow(updatedForm),
          version: {
            id: versionId,
            formId,
            versionNumber: nextVersionNumber,
            schemaJson: snapshot,
            schemaHash,
            isPublished: true,
            changeSummary: changeSummary ?? null,
            publishedByUserId: ctx.userId,
            publishedAt: now,
          },
        };
      });
    },

    async listVersions(ctx, formId) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        await loadFormRow(tx, ctx.tenantId, formId);
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            form_id: string;
            version_number: number;
            schema_jsonb: Record<string, unknown>;
            schema_hash: string;
            is_published: boolean;
            change_summary: string | null;
            published_by_user_id: string | null;
            published_at: Date;
          }>
        >`
          SELECT "id", "form_id", "version_number", "schema_jsonb", "schema_hash",
                 "is_published", "change_summary", "published_by_user_id", "published_at"
          FROM "form_versions"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
          ORDER BY "version_number" DESC
        `;
        return rows.map((v) => ({
          id: v.id,
          formId: v.form_id,
          versionNumber: Number(v.version_number),
          schemaJson: v.schema_jsonb ?? {},
          schemaHash: v.schema_hash,
          isPublished: v.is_published,
          changeSummary: v.change_summary,
          publishedByUserId: v.published_by_user_id,
          publishedAt: new Date(v.published_at),
        }));
      });
    },

    async getVersionById(ctx, formId, versionId) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId) || !isValidEntityUuid(versionId)) {
        throw new NotFoundError('Form version not found.');
      }

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            form_id: string;
            version_number: number;
            schema_jsonb: Record<string, unknown>;
            schema_hash: string;
            is_published: boolean;
            change_summary: string | null;
            published_by_user_id: string | null;
            published_at: Date;
          }>
        >`
          SELECT "id", "form_id", "version_number", "schema_jsonb", "schema_hash",
                 "is_published", "change_summary", "published_by_user_id", "published_at"
          FROM "form_versions"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "form_id" = ${formId}::uuid
            AND "id" = ${versionId}::uuid
          LIMIT 1
        `;
        const v = rows[0];
        if (!v) throw new NotFoundError('Form version not found.');
        return {
          id: v.id,
          formId: v.form_id,
          versionNumber: Number(v.version_number),
          schemaJson: v.schema_jsonb ?? {},
          schemaHash: v.schema_hash,
          isPublished: v.is_published,
          changeSummary: v.change_summary,
          publishedByUserId: v.published_by_user_id,
          publishedAt: new Date(v.published_at),
        };
      });
    },

    async transitionStatus(ctx, formId, targetStatus, reason, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const existing = await loadFormRow(tx, ctx.tenantId, formId);
        const allowed = ALLOWED_TRANSITIONS[existing.status] ?? [];
        if (!allowed.includes(targetStatus)) {
          throw new ConflictError(
            `Cannot transition form from ${existing.status} to ${targetStatus}.`
          );
        }
        if (targetStatus === 'PUBLISHED' && !existing.active_version_id) {
          throw new ConflictError('Publish the form first before reopening or publishing.');
        }

        const archivedAt = targetStatus === 'ARCHIVED' ? now : targetStatus === 'DRAFT' ? null : existing.archived_at;
        await tx.$executeRaw`
          UPDATE "forms"
          SET "status" = ${targetStatus},
              "archived_at" = ${archivedAt},
              "lock_version" = "lock_version" + 1,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${formId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_STATUS_CHANGED', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ fromStatus: existing.status, toStatus: targetStatus, reason: reason ?? null })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return mapFormRow(await loadFormRow(tx, ctx.tenantId, formId));
      });
    },

    async softDeleteForm(ctx, formId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'delete' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const existing = await loadFormRow(tx, ctx.tenantId, formId);
        if (existing.status !== 'DRAFT' && existing.status !== 'ARCHIVED') {
          throw new ConflictError('Only DRAFT or ARCHIVED forms can be deleted.');
        }

        await tx.$executeRaw`
          UPDATE "forms"
          SET "deleted_at" = ${now}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${formId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_DELETED', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ slug: existing.slug })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return { deleted: true as const, formId };
      });
    },

    async upsertAccessRule(ctx, formId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'share' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      if (input.accessMode === 'PASSWORD_PROTECTED' && !input.password && !input.clearPassword) {
        // Check if existing rule already has a password hash
        const existingRule = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const rows = await tx.$queryRaw<Array<{ has_pw: boolean }>>`
            SELECT ("password_hash" IS NOT NULL) AS "has_pw"
            FROM "form_access_rules"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
            LIMIT 1
          `;
          return rows[0];
        });
        if (!existingRule?.has_pw) {
          throw new BadRequestError('A password is required when accessMode is PASSWORD_PROTECTED.');
        }
      }

      const passwordHash =
        input.accessMode === 'PASSWORD_PROTECTED' && input.password
          ? (await hashPassword(input.password)).hash
          : null;
      const clearPw = Boolean(input.clearPassword) || input.accessMode !== 'PASSWORD_PROTECTED';
      const now = new Date();

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const existing = await loadFormRow(tx, ctx.tenantId, formId);
        const ruleId = generateUuidV7();

        await tx.$executeRaw`
          INSERT INTO "form_access_rules" (
            "id", "tenant_id", "workspace_id", "form_id", "access_mode",
            "password_hash", "allowed_domains", "require_email_verification",
            "max_submissions_per_email", "created_at", "updated_at"
          ) VALUES (
            ${ruleId}::uuid, ${ctx.tenantId}::uuid, ${existing.workspace_id}::uuid, ${formId}::uuid,
            ${input.accessMode}, ${passwordHash}, ${(input.allowedDomains ?? [])}::text[],
            ${input.requireEmailVerification ?? false}, ${input.maxSubmissionsPerEmail ?? null},
            ${now}, ${now}
          )
          ON CONFLICT ("tenant_id", "form_id")
          DO UPDATE SET
            "access_mode" = EXCLUDED."access_mode",
            "password_hash" = CASE
              WHEN ${clearPw} THEN NULL
              WHEN EXCLUDED."password_hash" IS NOT NULL THEN EXCLUDED."password_hash"
              ELSE "form_access_rules"."password_hash"
            END,
            "allowed_domains" = EXCLUDED."allowed_domains",
            "require_email_verification" = EXCLUDED."require_email_verification",
            "max_submissions_per_email" = EXCLUDED."max_submissions_per_email",
            "updated_at" = EXCLUDED."updated_at"
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_ACCESS_RULE_UPDATED', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ accessMode: input.accessMode })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        const bundle = await loadBundle(tx, ctx.tenantId, formId);
        return bundle.accessRule!;
      });
    },

    async listCollaborators(ctx, formId) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const bundle = await loadBundle(tx, ctx.tenantId, formId);
        return bundle.collaborators;
      });
    },

    async upsertCollaborator(ctx, formId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'share' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const existing = await loadFormRow(tx, ctx.tenantId, formId);
        const memberRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "org_memberships"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "user_id" = ${input.userId}::uuid
            AND "status" = 'ACTIVE'
          LIMIT 1
        `;
        if (!memberRows[0]) {
          throw new NotFoundError('Target user is not an active member of this organization.');
        }

        const collabId = generateUuidV7();
        await tx.$executeRaw`
          INSERT INTO "form_collaborators" (
            "id", "tenant_id", "workspace_id", "form_id", "user_id",
            "collaborator_role", "added_by_user_id", "created_at", "updated_at"
          ) VALUES (
            ${collabId}::uuid, ${ctx.tenantId}::uuid, ${existing.workspace_id}::uuid, ${formId}::uuid,
            ${input.userId}::uuid, ${input.collaboratorRole}, ${ctx.userId}::uuid, ${now}, ${now}
          )
          ON CONFLICT ("tenant_id", "form_id", "user_id")
          DO UPDATE SET
            "collaborator_role" = EXCLUDED."collaborator_role",
            "updated_at" = EXCLUDED."updated_at"
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_COLLABORATOR_UPSERTED', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ userId: input.userId, collaboratorRole: input.collaboratorRole })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            form_id: string;
            user_id: string;
            collaborator_role: string;
            added_by_user_id: string | null;
            created_at: Date;
          }>
        >`
          SELECT "id", "form_id", "user_id", "collaborator_role", "added_by_user_id", "created_at"
          FROM "form_collaborators"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "form_id" = ${formId}::uuid
            AND "user_id" = ${input.userId}::uuid
          LIMIT 1
        `;
        const c = rows[0]!;
        return {
          id: c.id,
          formId: c.form_id,
          userId: c.user_id,
          collaboratorRole: c.collaborator_role,
          addedByUserId: c.added_by_user_id,
          createdAt: new Date(c.created_at),
        };
      });
    },

    async removeCollaborator(ctx, formId, userId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'share' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId) || !isValidEntityUuid(userId)) {
        throw new NotFoundError('Form collaborator not found.');
      }

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        await loadFormRow(tx, ctx.tenantId, formId);
        await tx.$executeRaw`
          DELETE FROM "form_collaborators"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "form_id" = ${formId}::uuid
            AND "user_id" = ${userId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_COLLABORATOR_REMOVED', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ userId })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { removed: true as const };
      });
    },

    async getPublicFormBySlug(orgSlug, formSlug, callerUserId) {
      ensureConfigured();
      const cleanOrg = orgSlug.trim().toLowerCase();
      const cleanForm = formSlug.trim().toLowerCase();
      if (!cleanOrg || !cleanForm) throw new NotFoundError('Form not found.');

      const rows = await prisma.getClient().$queryRaw<
        Array<{
          tenant_id: string;
          workspace_id: string;
          organization_name: string;
          organization_slug: string;
          form_id: string;
          event_id: string | null;
          title: string;
          form_slug: string;
          description: string | null;
          form_kind: string;
          visibility: string;
          settings_jsonb: Record<string, unknown>;
          submission_limit: number | null;
          closes_at: Date | null;
          total_submissions_count: bigint;
          version_id: string;
          version_number: number;
          schema_jsonb: Record<string, unknown>;
          access_mode: string;
          has_password: boolean;
          allowed_domains: string[];
          max_submissions_per_email: number | null;
        }>
      >`
        SELECT * FROM public.fn_lookup_public_form(${cleanOrg}::citext, ${cleanForm}::citext)
      `;
      const row = rows[0];
      if (!row) {
        throw new NotFoundError('Form not found.');
      }

      if (row.access_mode === 'AUTHENTICATED_USER' && !callerUserId) {
        throw new UnauthorizedError('Sign in to access this form.');
      }
      if (row.access_mode === 'AUTHENTICATED_ORG') {
        if (!callerUserId || !isValidEntityUuid(callerUserId)) {
          throw new UnauthorizedError('Sign in as an organization member to access this form.');
        }
        const memberRows = await withTenantContext(
          prisma.getClient(),
          { tenantId: row.tenant_id, actorType: 'USER', userId: callerUserId },
          async (tx) =>
            tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "org_memberships"
              WHERE "tenant_id" = ${row.tenant_id}::uuid
                AND "user_id" = ${callerUserId}::uuid
                AND "status" = 'ACTIVE'
              LIMIT 1
            `
        );
        if (!memberRows[0]) {
          throw new ForbiddenError('Organization membership is required to access this form.');
        }
      }

      const settings = row.settings_jsonb ?? {};
      const now = new Date();
      let submissionOpen = true;
      let closedReason: string | null = null;
      if (settings['acceptSubmissions'] === false) {
        submissionOpen = false;
        closedReason = String(settings['closedMessage'] ?? 'This form is no longer accepting submissions.');
      } else if (settings['opensAt'] && new Date(String(settings['opensAt'])).getTime() > now.getTime()) {
        submissionOpen = false;
        closedReason = 'This form is not open for submissions yet.';
      } else if (row.closes_at && new Date(row.closes_at).getTime() < now.getTime()) {
        submissionOpen = false;
        closedReason = String(settings['closedMessage'] ?? 'The submission deadline has passed.');
      } else if (
        row.submission_limit !== null &&
        Number(row.total_submissions_count) >= Number(row.submission_limit)
      ) {
        submissionOpen = false;
        closedReason = String(settings['closedMessage'] ?? 'This form has reached its maximum submission limit.');
      }

      const requiresPassword = row.access_mode === 'PASSWORD_PROTECTED' && row.has_password;

      return {
        requiresPassword,
        organization: { name: row.organization_name, slug: row.organization_slug },
        form: {
          id: row.form_id,
          title: String(settings['publicTitle'] ?? row.title),
          slug: row.form_slug,
          description: (settings['publicDescription'] as string | null | undefined) ?? row.description,
          formKind: row.form_kind,
          visibility: row.visibility,
          accessMode: row.access_mode,
          submissionOpen,
          closedReason,
          settingsJson: settings,
        },
        version: requiresPassword
          ? null
          : {
              id: row.version_id,
              versionNumber: Number(row.version_number ?? 1),
              schemaJson: row.schema_jsonb,
            },
      };
    },

    async verifyPublicFormPassword(orgSlug, formSlug, password, ip) {
      ensureConfigured();
      const cleanOrg = orgSlug.trim().toLowerCase();
      const cleanForm = formSlug.trim().toLowerCase();
      const rows = await prisma.getClient().$queryRaw<
        Array<{
          tenant_id: string;
          form_id: string;
          version_id: string;
          version_number: number;
          schema_jsonb: Record<string, unknown>;
          access_mode: string;
          has_password: boolean;
        }>
      >`
        SELECT "tenant_id", "form_id", "version_id", "version_number", "schema_jsonb", "access_mode", "has_password"
        FROM public.fn_lookup_public_form(${cleanOrg}::citext, ${cleanForm}::citext)
      `;
      const row = rows[0];
      if (!row || row.access_mode !== 'PASSWORD_PROTECTED' || !row.has_password) {
        throw new NotFoundError('Password-protected form not found.');
      }

      const attemptKey = `${row.form_id}:${ip ?? 'unknown'}`;
      const nowMs = Date.now();
      const record = passwordAttempts.get(attemptKey);
      if (record && record.lockedUntil > nowMs) {
        throw new RateLimitError(300, 'Too many incorrect password attempts. Try again later.');
      }

      const pwRows = await withTenantContext(
        prisma.getClient(),
        { tenantId: row.tenant_id, actorType: 'ATTENDEE' },
        async (tx) =>
          tx.$queryRaw<Array<{ password_hash: string | null }>>`
            SELECT "password_hash" FROM "form_access_rules"
            WHERE "tenant_id" = ${row.tenant_id}::uuid AND "form_id" = ${row.form_id}::uuid
            LIMIT 1
          `
      );
      const pwHash = pwRows[0]?.password_hash;
      const valid = pwHash ? await verifyPassword(password, pwHash) : false;
      if (!valid) {
        const nextCount =
          (record && record.lockedUntil > 0 && record.lockedUntil <= nowMs ? 0 : record?.count ?? 0) + 1;
        passwordAttempts.set(attemptKey, {
          count: nextCount,
          lockedUntil: nextCount >= 5 ? nowMs + 5 * 60_000 : 0,
        });
        throw new UnauthorizedError('Incorrect form password.');
      }
      passwordAttempts.delete(attemptKey);

      const ttl = 900;
      const exp = Math.floor(nowMs / 1000) + ttl;
      const payload = Buffer.from(JSON.stringify({ formId: row.form_id, exp })).toString('base64url');
      const sig = createHmac('sha256', FORM_ACCESS_HMAC_SECRET).update(payload).digest('base64url');
      return {
        formAccessToken: `${payload}.${sig}`,
        expiresInSeconds: ttl,
        version: {
          id: row.version_id,
          versionNumber: Number(row.version_number ?? 1),
          schemaJson: row.schema_jsonb,
        },
      };
    },

    async submitPublicForm(orgSlug, formSlug, input, callerUserId, meta) {
      ensureConfigured();
      const cleanOrg = orgSlug.trim().toLowerCase();
      const cleanForm = formSlug.trim().toLowerCase();
      const rows = await prisma.getClient().$queryRaw<
        Array<{
          tenant_id: string;
          workspace_id: string;
          form_id: string;
          event_id: string | null;
          title: string;
          settings_jsonb: Record<string, unknown>;
          submission_limit: number | null;
          closes_at: Date | null;
          total_submissions_count: bigint;
          version_id: string;
          schema_jsonb: Record<string, unknown>;
          access_mode: string;
          has_password: boolean;
          allowed_domains: string[];
          max_submissions_per_email: number | null;
        }>
      >`
        SELECT * FROM public.fn_lookup_public_form(${cleanOrg}::citext, ${cleanForm}::citext)
      `;
      const row = rows[0];
      if (!row) throw new NotFoundError('Form not found.');

      const settings = row.settings_jsonb ?? {};
      const now = new Date();
      if (settings['acceptSubmissions'] === false) {
        throw new ForbiddenError('This form is not accepting submissions.');
      }
      if (settings['opensAt'] && new Date(String(settings['opensAt'])).getTime() > now.getTime()) {
        throw new ForbiddenError('This form is not open for submissions yet.');
      }
      if (row.closes_at && new Date(row.closes_at).getTime() < now.getTime()) {
        throw new ForbiddenError('The submission deadline has passed.');
      }
      if (
        row.submission_limit !== null &&
        Number(row.total_submissions_count) >= Number(row.submission_limit)
      ) {
        throw new ForbiddenError('This form has reached its maximum submission limit.');
      }

      if (row.access_mode === 'PASSWORD_PROTECTED' && row.has_password) {
        const tok = input.formAccessToken ?? '';
        const [payload, sig] = tok.split('.');
        if (!payload || !sig) throw new UnauthorizedError('Form password verification is required.');
        const expectedSig = createHmac('sha256', FORM_ACCESS_HMAC_SECRET).update(payload).digest('base64url');
        if (
          sig.length !== expectedSig.length ||
          !timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
        ) {
          throw new UnauthorizedError('Invalid form access token.');
        }
        const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
          formId?: string;
          exp?: number;
        };
        if (parsed.formId !== row.form_id || !parsed.exp || parsed.exp < Math.floor(now.getTime() / 1000)) {
          throw new UnauthorizedError('Form access token expired. Please re-enter the password.');
        }
      }

      if (row.access_mode === 'AUTHENTICATED_USER' && !callerUserId) {
        throw new UnauthorizedError('Authentication is required to submit this form.');
      }

      const respondentEmail = input.respondentEmail?.trim().toLowerCase() ?? null;
      if (row.allowed_domains && row.allowed_domains.length > 0) {
        if (!respondentEmail) {
          throw new BadRequestError('A valid email address is required for domain-restricted forms.');
        }
        const domain = respondentEmail.split('@')[1] ?? '';
        if (!row.allowed_domains.map((d) => d.toLowerCase()).includes(domain)) {
          throw new ForbiddenError('Your email domain is not authorized to submit this form.');
        }
      }

      const schema = row.schema_jsonb as {
        sections?: Array<{ id?: string; sectionKey: string; sectionType: string }>;
        fields?: Array<FieldAdapterInput & { isHiddenDefault?: boolean; sectionId?: string | null; sectionKey?: string | null }>;
        logicRules?: FormLogicRuleInput[];
      };
      const sections = schema.sections ?? [];
      const fields = schema.fields ?? [];
      const logicRules = schema.logicRules ?? [];
      const secKeyById = new Map(sections.filter((s) => s.id).map((s) => [s.id!, s.sectionKey]));

      const validation = validateSubmissionWithLogic(
        logicRules,
        fields.map((f) => ({
          ...f,
          sectionKey: f.sectionKey ?? (f.sectionId ? secKeyById.get(f.sectionId) ?? null : null),
        })),
        sections.map((s) => ({ sectionKey: s.sectionKey, sectionType: s.sectionType })),
        input.answers
      );
      if (!validation.valid) {
        throw new ValidationError(
          Object.entries(validation.errors).map(([field, message]) => ({
            field,
            rule: 'INVALID_ANSWER',
            message,
          })),
          'Please fix the highlighted form errors.'
        );
      }

      const submissionId = generateUuidV7();
      const referenceCode = `SUB-${submissionId.slice(0, 8).toUpperCase()}`;

      await withTenantContext(
        prisma.getClient(),
        {
          tenantId: row.tenant_id,
          actorType: callerUserId ? 'USER' : 'ATTENDEE',
          ...(callerUserId && isValidEntityUuid(callerUserId) ? { userId: callerUserId } : {}),
        },
        async (tx) => {
          if (row.access_mode === 'AUTHENTICATED_ORG') {
            if (!callerUserId || !isValidEntityUuid(callerUserId)) {
              throw new UnauthorizedError('Organization membership is required.');
            }
            const m = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "org_memberships"
              WHERE "tenant_id" = ${row.tenant_id}::uuid AND "user_id" = ${callerUserId}::uuid AND "status" = 'ACTIVE'
              LIMIT 1
            `;
            if (!m[0]) throw new ForbiddenError('Organization membership is required.');
          }

          if (row.event_id) {
            const evInt = settings['eventIntegration'] as { checkEventCapacity?: boolean } | undefined;
            if (evInt?.checkEventCapacity) {
              const evRows = await tx.$queryRaw<Array<{ status: string; capacity: number; occupied_capacity: number }>>`
                SELECT "status", "capacity", "occupied_capacity" FROM "events"
                WHERE "tenant_id" = ${row.tenant_id}::uuid AND "id" = ${row.event_id}::uuid AND "deleted_at" IS NULL
                LIMIT 1
              `;
              const ev = evRows[0];
              if (!ev || ev.status === 'CANCELLED' || ev.status === 'ARCHIVED') {
                throw new ForbiddenError('The linked event is no longer active.');
              }
              if (ev.capacity > 0 && ev.occupied_capacity >= ev.capacity) {
                throw new ForbiddenError('The linked event has reached full capacity.');
              }
            }
          }

          const dupPolicy = String(settings['duplicatePolicy'] ?? 'ALLOW');
          const oneTime = Boolean(settings['oneTimeSubmission']);
          const emailLimit =
            oneTime || dupPolicy === 'BLOCK_BY_EMAIL' ? 1 : row.max_submissions_per_email;
          if (emailLimit !== null && respondentEmail) {
            const countRows = await tx.$queryRaw<Array<{ cnt: number }>>`
              SELECT COUNT(*)::int AS "cnt" FROM "form_submissions"
              WHERE "tenant_id" = ${row.tenant_id}::uuid
                AND "form_id" = ${row.form_id}::uuid
                AND "deleted_at" IS NULL
                AND LOWER("answers_jsonb"->>'_respondentEmail') = ${respondentEmail}
            `;
            if (Number(countRows[0]?.cnt ?? 0) >= emailLimit) {
              throw new ConflictError('Submission limit reached for this email address.');
            }
          }

          const storedPayload = {
            ...validation.normalizedAnswers,
            ...(respondentEmail ? { _respondentEmail: respondentEmail } : {}),
            ...(callerUserId ? { _submittedByUserId: callerUserId } : {}),
          };

          await tx.$executeRaw`
            INSERT INTO "form_submissions" (
              "id", "created_at", "tenant_id", "workspace_id", "form_id", "form_version_id",
              "event_id", "idempotency_key", "status", "answers_jsonb", "submitter_ip_hash", "user_agent", "updated_at"
            ) VALUES (
              ${submissionId}::uuid, ${now}, ${row.tenant_id}::uuid, ${row.workspace_id}::uuid,
              ${row.form_id}::uuid, ${row.version_id}::uuid, ${row.event_id}::uuid,
              ${input.idempotencyKey ?? null}, 'SUBMITTED', ${JSON.stringify(storedPayload)}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${now}
            )
          `;

          for (const f of fields) {
            const val = validation.normalizedAnswers[f.fieldKey];
            if (val === undefined) continue;
            const ser = serializeFieldAnswer(f, val);
            await tx.$executeRaw`
              INSERT INTO "form_submission_answers" (
                "id", "created_at", "tenant_id", "workspace_id", "submission_id", "form_id",
                "field_key", "row_index", "value_text", "value_number", "value_bool", "value_date", "value_jsonb"
              ) VALUES (
                ${generateUuidV7()}::uuid, ${now}, ${row.tenant_id}::uuid, ${row.workspace_id}::uuid,
                ${submissionId}::uuid, ${row.form_id}::uuid, ${f.fieldKey}, 0,
                ${ser.valueText}, ${ser.valueNumber}, ${ser.valueBool}, ${ser.valueDate},
                ${ser.valueJson !== null ? JSON.stringify(ser.valueJson) : null}::jsonb
              )
            `;
          }

          await tx.$executeRaw`
            UPDATE "forms"
            SET "total_submissions_count" = "total_submissions_count" + 1, "updated_at" = ${now}
            WHERE "tenant_id" = ${row.tenant_id}::uuid AND "id" = ${row.form_id}::uuid
          `;
        }
      );

      return {
        submissionId,
        referenceCode,
        confirmation: {
          mode: String(settings['confirmationMode'] ?? 'MESSAGE'),
          title: String(settings['confirmationTitle'] ?? 'Thank you!'),
          message: String(settings['confirmationMessage'] ?? 'Your submission has been received.'),
          redirectUrl: (settings['redirectUrl'] as string | null | undefined) ?? null,
          nextStepsText: (settings['nextStepsText'] as string | null | undefined) ?? null,
        },
      };
    },

    async listThemes(ctx) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'read' }, logger);
      ensureConfigured();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            tenant_id: string | null;
            slug: string;
            name: string;
            tokens_jsonb: FormThemeTokens;
            created_at: Date;
            updated_at: Date;
          }>
        >`
          SELECT "id", "tenant_id", "slug"::text AS "slug", "name", "tokens_jsonb", "created_at", "updated_at"
          FROM "form_themes"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
          ORDER BY "updated_at" DESC
        `;
        const custom: FormThemeRecord[] = rows.map((r) => ({
          id: r.id,
          tenantId: r.tenant_id,
          slug: r.slug,
          name: r.name,
          isSystemPreset: false,
          tokens: r.tokens_jsonb,
          createdAt: new Date(r.created_at),
          updatedAt: new Date(r.updated_at),
        }));
        const presets: FormThemeRecord[] = AISCRIPTO_THEME_PRESETS.map((p) => ({
          id: p.id,
          tenantId: null,
          slug: p.slug,
          name: p.name,
          isSystemPreset: true,
          tokens: p.tokens,
          createdAt: null,
          updatedAt: null,
        }));
        return [...presets, ...custom];
      });
    },

    async createTheme(ctx, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      const now = new Date();
      const themeId = generateUuidV7();
      const slug = normalizeFormSlug(input.slug ?? input.name);
      const cleanTokens = sanitizeTokens(input.tokens);

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const workspaceId = await resolveWorkspaceId(tx, ctx);
        try {
          await tx.$executeRaw`
            INSERT INTO "form_themes" (
              "id", "tenant_id", "workspace_id", "slug", "name", "tokens_jsonb", "created_at", "updated_at"
            ) VALUES (
              ${themeId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid,
              ${slug}::citext, ${input.name}, ${JSON.stringify(cleanTokens)}::jsonb, ${now}, ${now}
            )
          `;
        } catch (err) {
          const mapped = mapPrismaError(err);
          if (mapped instanceof ConflictError) {
            throw new ConflictError('A theme with this slug already exists in your organization.');
          }
          throw mapped;
        }
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_THEME_CREATED', 'FORM_THEME', ${themeId}::uuid,
            ${JSON.stringify({ name: input.name, slug })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return {
          id: themeId,
          tenantId: ctx.tenantId,
          slug,
          name: input.name,
          isSystemPreset: false,
          tokens: cleanTokens,
          createdAt: now,
          updatedAt: now,
        };
      });
    },

    async updateTheme(ctx, themeId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(themeId)) throw new NotFoundError('Theme not found.');
      const now = new Date();

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{ id: string; slug: string; name: string; tokens_jsonb: FormThemeTokens; created_at: Date }>
        >`
          SELECT "id", "slug"::text AS "slug", "name", "tokens_jsonb", "created_at"
          FROM "form_themes"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${themeId}::uuid
          LIMIT 1
        `;
        const existing = rows[0];
        if (!existing) throw new NotFoundError('Theme not found.');

        const nextName = patch.name ?? existing.name;
        const nextTokens = patch.tokens ? sanitizeTokens(patch.tokens) : existing.tokens_jsonb;

        await tx.$executeRaw`
          UPDATE "form_themes"
          SET "name" = ${nextName},
              "tokens_jsonb" = ${JSON.stringify(nextTokens)}::jsonb,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${themeId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_THEME_UPDATED', 'FORM_THEME', ${themeId}::uuid,
            ${JSON.stringify({ name: nextName })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return {
          id: existing.id,
          tenantId: ctx.tenantId,
          slug: existing.slug,
          name: nextName,
          isSystemPreset: false,
          tokens: nextTokens,
          createdAt: new Date(existing.created_at),
          updatedAt: now,
        };
      });
    },

    async duplicateTheme(ctx, themeId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      const preset = AISCRIPTO_THEME_PRESETS.find((p) => p.id === themeId || p.slug === themeId);
      if (preset) {
        return this.createTheme(
          ctx,
          {
            name: `${preset.name} Copy`,
            slug: `${preset.slug}-${Date.now().toString(36)}`,
            tokens: preset.tokens,
          },
          meta
        );
      }
      if (!isValidEntityUuid(themeId)) throw new NotFoundError('Theme not found.');
      const source = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<Array<{ name: string; slug: string; tokens_jsonb: FormThemeTokens }>>`
          SELECT "name", "slug"::text AS "slug", "tokens_jsonb"
          FROM "form_themes"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${themeId}::uuid
          LIMIT 1
        `;
        return rows[0] ?? null;
      });
      if (!source) throw new NotFoundError('Theme not found.');
      return this.createTheme(
        ctx,
        {
          name: `${source.name} Copy`,
          slug: `${source.slug}-${Date.now().toString(36)}`,
          tokens: source.tokens_jsonb,
        },
        meta
      );
    },

    async deleteTheme(ctx, themeId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(themeId)) throw new NotFoundError('Theme not found.');
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        await tx.$executeRaw`
          UPDATE "forms" SET "theme_id" = NULL
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "theme_id" = ${themeId}::uuid
        `;
        const deletedCount = await tx.$executeRaw`
          DELETE FROM "form_themes"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${themeId}::uuid
        `;
        if (deletedCount === 0) throw new NotFoundError('Theme not found.');
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_THEME_DELETED', 'FORM_THEME', ${themeId}::uuid,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { deleted: true as const, themeId };
      });
    },

    async uploadThemeAsset(ctx, input) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      if (!storage) {
        throw new ServiceUnavailableError('Object storage is not configured.');
      }
      const cleanBase64 = input.base64Data.replace(/^data:[^;]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
        throw new BadRequestError('Theme image must be between 1 byte and 2 MB.');
      }
      if (!hasValidImageMagic(buffer, input.mimeType)) {
        throw new BadRequestError('Uploaded file bytes do not match declared PNG, JPEG, or WEBP image format.');
      }
      const fileId = generateUuidV7();
      const stored = await storage.upload({
        tenantId: ctx.tenantId,
        module: 'forms',
        visibility: 'private',
        originalFilename: input.fileName,
        contentType: input.mimeType,
        data: buffer,
      });
      const now = new Date();
      await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const workspaceId = await resolveWorkspaceId(tx, ctx);
        await tx.$executeRaw`
          INSERT INTO "file_objects" (
            "id", "tenant_id", "workspace_id", "owner_entity_type", "owner_entity_id",
            "bucket", "object_key", "original_filename", "declared_mime", "detected_mime",
            "byte_size", "sha256_checksum", "scan_status", "uploaded_by_user_id", "created_at"
          ) VALUES (
            ${fileId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid,
            'FORM_THEME_ASSET', NULL::uuid,
            'PRIVATE', ${stored.objectKey}, ${stored.originalFilename},
            ${input.mimeType}, ${input.mimeType}, ${BigInt(stored.sizeBytes)},
            ${stored.sha256}, 'CLEAN', ${ctx.userId}::uuid, ${now}
          )
        `;
      });
      return {
        url: `/api/v1/public/forms/assets/${ctx.tenantId}/${fileId}`,
        fileId,
        mimeType: input.mimeType,
        sizeBytes: buffer.length,
      };
    },

    async downloadThemeAsset(tenantId, fileId) {
      ensureConfigured();
      if (!storage || !isValidEntityUuid(tenantId) || !isValidEntityUuid(fileId)) {
        throw new NotFoundError('Asset not found.');
      }
      const record = await withTenantContext(
        prisma.getClient(),
        { tenantId, actorType: 'ATTENDEE' },
        async (tx) => {
          const rows = await tx.$queryRaw<Array<{ object_key: string; detected_mime: string }>>`
            SELECT "object_key", "detected_mime" FROM "file_objects"
            WHERE "tenant_id" = ${tenantId}::uuid AND "id" = ${fileId}::uuid
            LIMIT 1
          `;
          return rows[0] ?? null;
        }
      );
      if (!record) throw new NotFoundError('Asset not found.');
      const downloaded = await storage.download(tenantId, record.object_key);
      return { buffer: downloaded.data, mimeType: record.detected_mime };
    },

    async saveLogicRules(ctx, formId, rules, lockVersion, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');
      const now = new Date();

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const bundle = await loadBundle(tx, ctx.tenantId, formId);
        if (lockVersion !== undefined && bundle.form.lockVersion !== lockVersion) {
          throw new ConflictError('Form was modified elsewhere. Reload before saving logic rules.');
        }

        const validation = validateFormLogicRules(
          rules,
          bundle.fields,
          bundle.sections.map((s) => ({ sectionKey: s.sectionKey, sectionType: s.sectionType }))
        );
        if (!validation.valid) {
          throw new ValidationError(validation.errors, 'Invalid conditional logic rules.');
        }

        await tx.$executeRaw`
          DELETE FROM "form_logic_rules"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
        `;

        for (const r of rules) {
          const ruleId = generateUuidV7();
          const ruleType = r.ruleType ?? r.action.type;
          await tx.$executeRaw`
            INSERT INTO "form_logic_rules" (
              "id", "tenant_id", "workspace_id", "form_id",
              "rule_key", "rule_type", "condition_ast_jsonb", "action_jsonb",
              "priority", "is_enabled", "created_at", "updated_at"
            ) VALUES (
              ${ruleId}::uuid, ${ctx.tenantId}::uuid, ${bundle.form.workspaceId}::uuid, ${formId}::uuid,
              ${r.ruleKey}, ${ruleType}, ${JSON.stringify(r.conditionAst)}::jsonb,
              ${JSON.stringify(r.action)}::jsonb, ${r.priority}, ${r.isEnabled}, ${now}, ${now}
            )
          `;
        }

        await tx.$executeRaw`
          UPDATE "forms"
          SET "lock_version" = "lock_version" + 1, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${formId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_LOGIC_SAVED', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ ruleCount: rules.length })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        const updatedBundle = await loadBundle(tx, ctx.tenantId, formId);
        return { bundle: updatedBundle, warnings: validation.warnings };
      });
    },

    async validateSubmissionPreview(ctx, formId, answers) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const bundle = await loadBundle(tx, ctx.tenantId, formId);
        const secKeyById = new Map(bundle.sections.map((s) => [s.id, s.sectionKey]));
        return validateSubmissionWithLogic(
          bundle.logicRules,
          bundle.fields.map((f) => ({
            fieldKey: f.fieldKey,
            fieldType: f.fieldType,
            label: f.label,
            isRequired: f.isRequired,
            isHiddenDefault: f.isHiddenDefault,
            sectionKey: f.sectionId ? secKeyById.get(f.sectionId) ?? null : null,
            validation: f.validation,
            options: Array.isArray(f.options) ? f.options : null,
          })),
          bundle.sections.map((s) => ({ sectionKey: s.sectionKey, sectionType: s.sectionType })),
          answers
        );
      });
    },

    async listTemplates(ctx, query) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'read' }, logger);
      ensureConfigured();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            tenant_id: string | null;
            slug: string;
            name: string;
            category: string;
            form_kind: string;
            description: string | null;
            schema_jsonb: FormTemplateSchemaSnapshot;
            is_featured: boolean;
            created_at: Date;
            updated_at: Date;
          }>
        >`
          SELECT "id", "tenant_id", "slug"::text AS "slug", "name", "category", "form_kind",
                 "description", "schema_jsonb", "is_featured", "created_at", "updated_at"
          FROM "form_templates"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
          ORDER BY "updated_at" DESC
        `;
        const orgTemplates: FormTemplateRecord[] = rows.map((r) => ({
          id: r.id,
          tenantId: r.tenant_id,
          slug: r.slug,
          name: r.name,
          category: r.category,
          formKind: r.form_kind,
          description: r.description,
          isPlatformTemplate: false,
          isFeatured: r.is_featured,
          schemaJson: r.schema_jsonb,
          createdAt: new Date(r.created_at),
          updatedAt: new Date(r.updated_at),
        }));
        const platformTemplates: FormTemplateRecord[] = PLATFORM_FORM_TEMPLATES.map((t) => ({
          id: t.id,
          tenantId: null,
          slug: t.slug,
          name: t.name,
          category: t.category,
          formKind: t.formKind,
          description: t.description,
          isPlatformTemplate: true,
          isFeatured: t.isFeatured,
          schemaJson: t.schemaJson,
          createdAt: null,
          updatedAt: null,
        }));
        const all = [...orgTemplates, ...platformTemplates];
        const q = query?.q?.trim().toLowerCase();
        const cat = query?.category?.trim().toLowerCase();
        return all.filter((t) => {
          if (cat && t.category.toLowerCase() !== cat) return false;
          if (
            q &&
            !t.name.toLowerCase().includes(q) &&
            !(t.description ?? '').toLowerCase().includes(q) &&
            !t.category.toLowerCase().includes(q)
          ) {
            return false;
          }
          return true;
        });
      });
    },

    async createTemplateFromForm(ctx, formId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'create' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');
      const now = new Date();
      const tplId = generateUuidV7();
      const slug = `${normalizeFormSlug(input.name)}-${Date.now().toString(36)}`;

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const bundle = await loadBundle(tx, ctx.tenantId, formId);
        const secKeyById = new Map(bundle.sections.map((s) => [s.id, s.sectionKey]));
        const snapshot: FormTemplateSchemaSnapshot = {
          sections: bundle.sections.map((s) => ({
            sectionKey: s.sectionKey,
            parentSectionKey: s.parentSectionId ? secKeyById.get(s.parentSectionId) ?? null : null,
            title: s.title,
            description: s.description,
            sectionType: (s.sectionType === 'SECTION' ? 'SECTION' : 'PAGE') as 'PAGE' | 'SECTION',
            pageIndex: s.pageIndex,
            sortOrder: s.sortOrder,
            layout: s.layout,
          })),
          fields: bundle.fields.map((f) => ({
            fieldKey: f.fieldKey,
            sectionKey: f.sectionId ? secKeyById.get(f.sectionId) ?? 'page-1' : 'page-1',
            fieldType: f.fieldType,
            label: f.label,
            isRequired: f.isRequired,
            isHiddenDefault: f.isHiddenDefault,
            piiClassification: f.piiClassification as 'NONE' | 'LOW' | 'PII' | 'SENSITIVE_PII',
            validation: f.validation,
            options: Array.isArray(f.options)
              ? (f.options as Array<{ value: string; label: string }>)
              : null,
            sortOrder: f.sortOrder,
          })),
          settings: bundle.form.settingsJson,
          logicRules: bundle.logicRules.map((r) => ({
            ruleKey: r.ruleKey,
            ruleType: r.ruleType,
            conditionAst: r.conditionAst,
            action: r.action,
            priority: r.priority,
            isEnabled: r.isEnabled,
          })),
        };

        await tx.$executeRaw`
          INSERT INTO "form_templates" (
            "id", "tenant_id", "slug", "name", "category", "form_kind",
            "description", "schema_jsonb", "is_featured", "created_at", "updated_at"
          ) VALUES (
            ${tplId}::uuid, ${ctx.tenantId}::uuid, ${slug}::citext, ${input.name},
            ${input.category}, ${bundle.form.formKind}, ${input.description ?? bundle.form.description ?? null},
            ${JSON.stringify(snapshot)}::jsonb, false, ${now}, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_TEMPLATE_CREATED', 'FORM_TEMPLATE', ${tplId}::uuid,
            ${JSON.stringify({ sourceFormId: formId, name: input.name })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id: tplId,
          tenantId: ctx.tenantId,
          slug,
          name: input.name,
          category: input.category,
          formKind: bundle.form.formKind,
          description: input.description ?? bundle.form.description ?? null,
          isPlatformTemplate: false,
          isFeatured: false,
          schemaJson: snapshot,
          createdAt: now,
          updatedAt: now,
        };
      });
    },

    async createFormFromTemplate(ctx, templateId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'create' }, logger);
      ensureConfigured();
      const now = new Date();

      const platformTpl = PLATFORM_FORM_TEMPLATES.find(
        (t) => t.id === templateId || t.slug === templateId
      );

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        let tplName = platformTpl?.name ?? 'New Form';
        let tplFormKind = platformTpl?.formKind ?? 'CLASSIC';
        let tplDesc = platformTpl?.description ?? null;
        let tplSchema: FormTemplateSchemaSnapshot | undefined = platformTpl?.schemaJson;
        let dbTemplateId: string | null = null;

        if (!platformTpl) {
          if (!isValidEntityUuid(templateId)) throw new NotFoundError('Form template not found.');
          const rows = await tx.$queryRaw<
            Array<{ id: string; name: string; form_kind: string; description: string | null; schema_jsonb: FormTemplateSchemaSnapshot }>
          >`
            SELECT "id", "name", "form_kind", "description", "schema_jsonb"
            FROM "form_templates"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${templateId}::uuid
            LIMIT 1
          `;
          const found = rows[0];
          if (!found) throw new NotFoundError('Form template not found.');
          dbTemplateId = found.id;
          tplName = found.name;
          tplFormKind = found.form_kind as typeof tplFormKind;
          tplDesc = found.description;
          tplSchema = found.schema_jsonb;
        }

        const workspaceId = await resolveWorkspaceId(tx, ctx);
        if (input.eventId) {
          const evRows = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id" FROM "events"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid
              AND "id" = ${input.eventId}::uuid
              AND "deleted_at" IS NULL
            LIMIT 1
          `;
          if (!evRows[0]) {
            throw new NotFoundError('Referenced event was not found in this organization.');
          }
        }
        const formId = generateUuidV7();
        const title = input.title?.trim() || `${tplName} (${now.toISOString().slice(0, 10)})`;
        const slug = `${normalizeFormSlug(title)}-${Date.now().toString(36)}`;
        const schema = tplSchema ?? { sections: [], fields: [] };

        await tx.$executeRaw`
          INSERT INTO "forms" (
            "id", "tenant_id", "workspace_id", "event_id", "template_id",
            "slug", "title", "description", "form_kind", "status", "visibility",
            "draft_schema_jsonb", "settings_jsonb", "created_by_user_id", "created_at", "updated_at"
          ) VALUES (
            ${formId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid,
            ${input.eventId ?? null}::uuid, ${dbTemplateId}::uuid,
            ${slug}::citext, ${title}, ${tplDesc}, ${tplFormKind}, 'DRAFT', 'PUBLIC',
            ${JSON.stringify({ sections: schema.sections, fields: schema.fields })}::jsonb,
            ${JSON.stringify(schema.settings ?? {})}::jsonb,
            ${ctx.userId}::uuid, ${now}, ${now}
          )
        `;

        const sectionIdByKey = new Map<string, string>();
        for (const s of schema.sections) sectionIdByKey.set(s.sectionKey, generateUuidV7());
        const orderedSections = [...schema.sections].sort((a, b) =>
          a.sectionType === 'PAGE' && b.sectionType !== 'PAGE' ? -1 : 1
        );
        for (const s of orderedSections) {
          const sId = sectionIdByKey.get(s.sectionKey)!;
          const pId = s.parentSectionKey ? sectionIdByKey.get(s.parentSectionKey) ?? null : null;
          await tx.$executeRaw`
            INSERT INTO "form_sections" (
              "id", "tenant_id", "workspace_id", "form_id", "parent_section_id",
              "section_key", "title", "description", "section_type", "page_index", "sort_order", "layout_jsonb"
            ) VALUES (
              ${sId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid, ${formId}::uuid, ${pId}::uuid,
              ${s.sectionKey}, ${s.title}, ${s.description ?? null}, ${s.sectionType},
              ${s.pageIndex}, ${s.sortOrder}, ${JSON.stringify(s.layout ?? {})}::jsonb
            )
          `;
        }

        for (const f of schema.fields) {
          const fId = generateUuidV7();
          const sId = f.sectionKey ? sectionIdByKey.get(f.sectionKey) ?? null : null;
          await tx.$executeRaw`
            INSERT INTO "form_fields" (
              "id", "tenant_id", "workspace_id", "form_id", "section_id",
              "field_key", "field_type", "label", "is_required", "is_hidden_default",
              "pii_classification", "validation_jsonb", "options_jsonb", "sort_order"
            ) VALUES (
              ${fId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid, ${formId}::uuid, ${sId}::uuid,
              ${f.fieldKey}, ${f.fieldType}, ${f.label}, ${f.isRequired}, ${f.isHiddenDefault ?? false},
              ${f.piiClassification ?? 'NONE'}, ${JSON.stringify(f.validation ?? {})}::jsonb,
              ${f.options ? JSON.stringify(f.options) : null}::jsonb, ${f.sortOrder}
            )
          `;
        }

        for (const r of schema.logicRules ?? []) {
          const rule = r as Partial<FormLogicRuleInput>;
          if (!rule.ruleKey || !rule.conditionAst || !rule.action) continue;
          await tx.$executeRaw`
            INSERT INTO "form_logic_rules" (
              "id", "tenant_id", "workspace_id", "form_id",
              "rule_key", "rule_type", "condition_ast_jsonb", "action_jsonb",
              "priority", "is_enabled", "created_at", "updated_at"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid, ${formId}::uuid,
              ${rule.ruleKey}, ${rule.ruleType ?? rule.action.type},
              ${JSON.stringify(rule.conditionAst)}::jsonb, ${JSON.stringify(rule.action)}::jsonb,
              ${rule.priority ?? 0}, ${rule.isEnabled ?? true}, ${now}, ${now}
            )
          `;
        }

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_CREATED_FROM_TEMPLATE', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ templateId, title })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return loadBundle(tx, ctx.tenantId, formId);
      });
    },

    async duplicateTemplate(ctx, templateId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'create' }, logger);
      ensureConfigured();
      const now = new Date();
      const tplId = generateUuidV7();
      const platformTpl = PLATFORM_FORM_TEMPLATES.find(
        (t) => t.id === templateId || t.slug === templateId
      );

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        let name = platformTpl?.name ?? '';
        let category = platformTpl?.category ?? 'General Data Collection';
        let formKind = platformTpl?.formKind ?? 'CLASSIC';
        let description: string | null = platformTpl?.description ?? null;
        let schemaJson: FormTemplateSchemaSnapshot | undefined = platformTpl?.schemaJson;

        if (!platformTpl) {
          if (!isValidEntityUuid(templateId)) throw new NotFoundError('Form template not found.');
          const rows = await tx.$queryRaw<
            Array<{ name: string; category: string; form_kind: string; description: string | null; schema_jsonb: FormTemplateSchemaSnapshot }>
          >`
            SELECT "name", "category", "form_kind", "description", "schema_jsonb"
            FROM "form_templates"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${templateId}::uuid
            LIMIT 1
          `;
          const found = rows[0];
          if (!found) throw new NotFoundError('Form template not found.');
          name = found.name;
          category = found.category;
          formKind = found.form_kind as typeof formKind;
          description = found.description;
          schemaJson = found.schema_jsonb;
        }

        const copyName = `${name} (Copy)`;
        const slug = `${normalizeFormSlug(copyName)}-${Date.now().toString(36)}`;
        await tx.$executeRaw`
          INSERT INTO "form_templates" (
            "id", "tenant_id", "slug", "name", "category", "form_kind",
            "description", "schema_jsonb", "is_featured", "created_at", "updated_at"
          ) VALUES (
            ${tplId}::uuid, ${ctx.tenantId}::uuid, ${slug}::citext, ${copyName},
            ${category}, ${formKind}, ${description},
            ${JSON.stringify(schemaJson)}::jsonb, false, ${now}, ${now}
          )
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_TEMPLATE_DUPLICATED', 'FORM_TEMPLATE', ${tplId}::uuid,
            ${JSON.stringify({ sourceTemplateId: templateId })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return {
          id: tplId,
          tenantId: ctx.tenantId,
          slug,
          name: copyName,
          category,
          formKind,
          description,
          isPlatformTemplate: false,
          isFeatured: false,
          schemaJson: schemaJson!,
          createdAt: now,
          updatedAt: now,
        };
      });
    },

    async deleteTemplate(ctx, templateId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'delete' }, logger);
      ensureConfigured();
      if (PLATFORM_FORM_TEMPLATES.some((t) => t.id === templateId || t.slug === templateId)) {
        throw new ForbiddenError('Platform-managed templates cannot be deleted.');
      }
      if (!isValidEntityUuid(templateId)) throw new NotFoundError('Form template not found.');
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const deleted = await tx.$executeRaw`
          DELETE FROM "form_templates"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${templateId}::uuid
        `;
        if (deleted === 0) throw new NotFoundError('Form template not found.');
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_TEMPLATE_DELETED', 'FORM_TEMPLATE', ${templateId}::uuid,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { deleted: true as const, templateId };
      });
    },

    async duplicateForm(ctx, formId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'create' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId)) throw new NotFoundError('Form not found.');
      const now = new Date();

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const src = await loadBundle(tx, ctx.tenantId, formId);
        const newFormId = generateUuidV7();
        const title = input.title?.trim() || `${src.form.title} (Copy)`;
        const slug = `${normalizeFormSlug(title)}-${Date.now().toString(36)}`;

        await tx.$executeRaw`
          INSERT INTO "forms" (
            "id", "tenant_id", "workspace_id", "event_id", "theme_id", "template_id",
            "slug", "title", "description", "form_kind", "status", "visibility",
            "draft_schema_jsonb", "settings_jsonb", "submission_limit", "requires_captcha",
            "allow_save_continue", "created_by_user_id", "created_at", "updated_at"
          ) VALUES (
            ${newFormId}::uuid, ${ctx.tenantId}::uuid, ${src.form.workspaceId}::uuid,
            NULL::uuid, ${src.form.themeId}::uuid, ${src.form.templateId}::uuid,
            ${slug}::citext, ${title}, ${src.form.description}, ${src.form.formKind},
            'DRAFT', ${src.form.visibility}, ${JSON.stringify(src.form.draftSchemaJson)}::jsonb,
            ${JSON.stringify(src.form.settingsJson)}::jsonb, ${src.form.submissionLimit},
            ${src.form.requiresCaptcha}, ${src.form.allowSaveContinue},
            ${ctx.userId}::uuid, ${now}, ${now}
          )
        `;

        const sectionIdMap = new Map<string, string>();
        for (const s of src.sections) sectionIdMap.set(s.id, generateUuidV7());
        const orderedSections = [...src.sections].sort((a, b) =>
          a.sectionType === 'PAGE' && b.sectionType !== 'PAGE' ? -1 : 1
        );
        for (const s of orderedSections) {
          const newSecId = sectionIdMap.get(s.id)!;
          const newParentId = s.parentSectionId ? sectionIdMap.get(s.parentSectionId) ?? null : null;
          await tx.$executeRaw`
            INSERT INTO "form_sections" (
              "id", "tenant_id", "workspace_id", "form_id", "parent_section_id",
              "section_key", "title", "description", "section_type", "page_index", "sort_order", "layout_jsonb"
            ) VALUES (
              ${newSecId}::uuid, ${ctx.tenantId}::uuid, ${src.form.workspaceId}::uuid, ${newFormId}::uuid,
              ${newParentId}::uuid, ${s.sectionKey}, ${s.title}, ${s.description},
              ${s.sectionType}, ${s.pageIndex}, ${s.sortOrder}, ${JSON.stringify(s.layout)}::jsonb
            )
          `;
        }

        for (const f of src.fields) {
          const newFldId = generateUuidV7();
          const newSecId = f.sectionId ? sectionIdMap.get(f.sectionId) ?? null : null;
          await tx.$executeRaw`
            INSERT INTO "form_fields" (
              "id", "tenant_id", "workspace_id", "form_id", "section_id",
              "field_key", "field_type", "label", "is_required", "is_hidden_default",
              "pii_classification", "is_indexed_for_bi", "validation_jsonb", "options_jsonb", "sort_order"
            ) VALUES (
              ${newFldId}::uuid, ${ctx.tenantId}::uuid, ${src.form.workspaceId}::uuid, ${newFormId}::uuid,
              ${newSecId}::uuid, ${f.fieldKey}, ${f.fieldType}, ${f.label}, ${f.isRequired},
              ${f.isHiddenDefault}, ${f.piiClassification}, ${f.isIndexedForBi},
              ${JSON.stringify(f.validation)}::jsonb,
              ${f.options ? JSON.stringify(f.options) : null}::jsonb, ${f.sortOrder}
            )
          `;
        }

        for (const r of src.logicRules) {
          await tx.$executeRaw`
            INSERT INTO "form_logic_rules" (
              "id", "tenant_id", "workspace_id", "form_id",
              "rule_key", "rule_type", "condition_ast_jsonb", "action_jsonb",
              "priority", "is_enabled", "created_at", "updated_at"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${src.form.workspaceId}::uuid, ${newFormId}::uuid,
              ${r.ruleKey}, ${r.ruleType}, ${JSON.stringify(r.conditionAst)}::jsonb,
              ${JSON.stringify(r.action)}::jsonb, ${r.priority}, ${r.isEnabled}, ${now}, ${now}
            )
          `;
        }

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_DUPLICATED', 'FORM', ${newFormId}::uuid,
            ${JSON.stringify({ sourceFormId: formId, title })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return loadBundle(tx, ctx.tenantId, newFormId);
      });
    },

    async restoreVersionAsDraft(ctx, formId, versionId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId) || !isValidEntityUuid(versionId)) {
        throw new NotFoundError('Form version not found.');
      }
      const now = new Date();

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const form = await loadFormRow(tx, ctx.tenantId, formId);
        const verRows = await tx.$queryRaw<
          Array<{ id: string; version_number: number; schema_jsonb: Record<string, unknown> }>
        >`
          SELECT "id", "version_number", "schema_jsonb"
          FROM "form_versions"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid AND "id" = ${versionId}::uuid
          LIMIT 1
        `;
        const ver = verRows[0];
        if (!ver) throw new NotFoundError('Form version not found.');

        const snap = ver.schema_jsonb as {
          sections?: Array<{
            id?: string;
            sectionKey: string;
            parentSectionId?: string | null;
            parentSectionKey?: string | null;
            title: string;
            description?: string | null;
            sectionType: string;
            pageIndex: number;
            sortOrder: number;
            layout?: Record<string, unknown>;
          }>;
          fields?: Array<{
            fieldKey: string;
            sectionId?: string | null;
            sectionKey?: string | null;
            fieldType: string;
            label: string;
            isRequired: boolean;
            isHiddenDefault?: boolean;
            piiClassification?: string;
            isIndexedForBi?: boolean;
            validation?: Record<string, unknown>;
            options?: unknown;
            sortOrder: number;
          }>;
          logicRules?: Array<Partial<FormLogicRuleInput>>;
          settings?: Record<string, unknown>;
        };

        await tx.$executeRaw`
          DELETE FROM "form_logic_rules"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
        `;
        await tx.$executeRaw`
          DELETE FROM "form_fields"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
        `;
        await tx.$executeRaw`
          DELETE FROM "form_sections"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
        `;

        const sections = snap.sections ?? [];
        const oldIdToKey = new Map(sections.filter((s) => s.id).map((s) => [s.id!, s.sectionKey]));
        const newIdByKey = new Map<string, string>();
        for (const s of sections) newIdByKey.set(s.sectionKey, generateUuidV7());

        const orderedSections = [...sections].sort((a, b) =>
          a.sectionType === 'PAGE' && b.sectionType !== 'PAGE' ? -1 : 1
        );
        for (const s of orderedSections) {
          const newId = newIdByKey.get(s.sectionKey)!;
          const parentKey =
            s.parentSectionKey ?? (s.parentSectionId ? oldIdToKey.get(s.parentSectionId) ?? null : null);
          const parentId = parentKey ? newIdByKey.get(parentKey) ?? null : null;
          await tx.$executeRaw`
            INSERT INTO "form_sections" (
              "id", "tenant_id", "workspace_id", "form_id", "parent_section_id",
              "section_key", "title", "description", "section_type", "page_index", "sort_order", "layout_jsonb"
            ) VALUES (
              ${newId}::uuid, ${ctx.tenantId}::uuid, ${form.workspace_id}::uuid, ${formId}::uuid,
              ${parentId}::uuid, ${s.sectionKey}, ${s.title}, ${s.description ?? null},
              ${s.sectionType}, ${s.pageIndex}, ${s.sortOrder}, ${JSON.stringify(s.layout ?? {})}::jsonb
            )
          `;
        }

        for (const f of snap.fields ?? []) {
          const secKey = f.sectionKey ?? (f.sectionId ? oldIdToKey.get(f.sectionId) ?? null : null);
          const secId = secKey ? newIdByKey.get(secKey) ?? null : null;
          await tx.$executeRaw`
            INSERT INTO "form_fields" (
              "id", "tenant_id", "workspace_id", "form_id", "section_id",
              "field_key", "field_type", "label", "is_required", "is_hidden_default",
              "pii_classification", "is_indexed_for_bi", "validation_jsonb", "options_jsonb", "sort_order"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${form.workspace_id}::uuid, ${formId}::uuid,
              ${secId}::uuid, ${f.fieldKey}, ${f.fieldType}, ${f.label}, ${f.isRequired},
              ${f.isHiddenDefault ?? false}, ${f.piiClassification ?? 'NONE'}, ${f.isIndexedForBi ?? false},
              ${JSON.stringify(f.validation ?? {})}::jsonb,
              ${f.options ? JSON.stringify(f.options) : null}::jsonb, ${f.sortOrder}
            )
          `;
        }

        for (const r of snap.logicRules ?? []) {
          if (!r.ruleKey || !r.conditionAst || !r.action) continue;
          await tx.$executeRaw`
            INSERT INTO "form_logic_rules" (
              "id", "tenant_id", "workspace_id", "form_id",
              "rule_key", "rule_type", "condition_ast_jsonb", "action_jsonb",
              "priority", "is_enabled", "created_at", "updated_at"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${form.workspace_id}::uuid, ${formId}::uuid,
              ${r.ruleKey}, ${r.ruleType ?? r.action.type},
              ${JSON.stringify(r.conditionAst)}::jsonb, ${JSON.stringify(r.action)}::jsonb,
              ${r.priority ?? 0}, ${r.isEnabled ?? true}, ${now}, ${now}
            )
          `;
        }

        await tx.$executeRaw`
          UPDATE "forms"
          SET "settings_jsonb" = ${JSON.stringify(snap.settings ?? form.settings_jsonb)}::jsonb,
              "lock_version" = "lock_version" + 1,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${formId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'FORM_VERSION_RESTORED', 'FORM', ${formId}::uuid,
            ${JSON.stringify({ versionId, versionNumber: ver.version_number })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return loadBundle(tx, ctx.tenantId, formId);
      });
    },

    async compareVersions(ctx, formId, fromVersionId, toVersionId) {
      authorizeResourceOrThrow(ctx, { domain: 'form', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(formId) || !isValidEntityUuid(fromVersionId) || !isValidEntityUuid(toVersionId)) {
        throw new NotFoundError('Form version not found.');
      }
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        await loadFormRow(tx, ctx.tenantId, formId);
        const rows = await tx.$queryRaw<
          Array<{ id: string; version_number: number; schema_jsonb: Record<string, unknown> }>
        >`
          SELECT "id", "version_number", "schema_jsonb"
          FROM "form_versions"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "form_id" = ${formId}::uuid
            AND "id" IN (${fromVersionId}::uuid, ${toVersionId}::uuid)
        `;
        const fromV = rows.find((r) => r.id === fromVersionId);
        const toV = rows.find((r) => r.id === toVersionId);
        if (!fromV || !toV) throw new NotFoundError('Form version not found.');

        type SnapShape = {
          fields?: Array<{ fieldKey: string; fieldType: string; label: string; isRequired: boolean }>;
          sections?: Array<{ sectionKey: string }>;
          logicRules?: Array<{ ruleKey: string }>;
        };
        const a = fromV.schema_jsonb as SnapShape;
        const b = toV.schema_jsonb as SnapShape;
        const mapA = new Map((a.fields ?? []).map((f) => [f.fieldKey, f]));
        const mapB = new Map((b.fields ?? []).map((f) => [f.fieldKey, f]));

        const addedFields = [...mapB.keys()].filter((k) => !mapA.has(k));
        const removedFields = [...mapA.keys()].filter((k) => !mapB.has(k));
        const modifiedFields = [...mapB.keys()].filter((k) => {
          const fa = mapA.get(k);
          const fb = mapB.get(k);
          return fa && fb && (fa.label !== fb.label || fa.fieldType !== fb.fieldType || fa.isRequired !== fb.isRequired);
        });

        return {
          fromVersionNumber: Number(fromV.version_number),
          toVersionNumber: Number(toV.version_number),
          addedFields,
          removedFields,
          modifiedFields,
          sectionCountDelta: (b.sections?.length ?? 0) - (a.sections?.length ?? 0),
          ruleCountDelta: (b.logicRules?.length ?? 0) - (a.logicRules?.length ?? 0),
        };
      });
    },
  };
}
