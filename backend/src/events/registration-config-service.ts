import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { mapPrismaError } from '../database/repository.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import { NotFoundError, ServiceUnavailableError, ValidationError } from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from '../tenancy/authorization.ts';
import { toDbTenantContext, type TrustedTenantContext } from '../tenancy/context.ts';
import { isValidIanaTimezone, normalizeEventSlug, type EventRegistrationStatus } from './constants.ts';

export const REGISTRATION_CATEGORY_TYPES = [
  'GENERAL_ADMISSION',
  'VIP',
  'SPEAKER',
  'SPONSOR',
  'EXHIBITOR',
  'STAFF',
  'VOLUNTEER',
  'MEDIA',
  'INVITE_ONLY',
  'CUSTOM',
] as const;

export type RegistrationCategoryType = (typeof REGISTRATION_CATEGORY_TYPES)[number];

export interface RegistrationFieldConfig {
  readonly key: string;
  readonly label: string;
  readonly enabled: boolean;
  readonly required: boolean;
}

export interface EventRegistrationConfigData {
  readonly enabled: boolean;
  readonly timezone: string;
  readonly mode: 'OPEN' | 'INVITE_ONLY' | 'APPROVAL_REQUIRED';
  readonly visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  readonly instructions: string | null;
  readonly confirmationMessage: string | null;
  readonly organizerContactEmail: string | null;
  readonly requireApproval: boolean;
  readonly allowWaitlist: boolean;
  readonly maxRegistrations: number | null;
  readonly maxPerOrder: number;
  readonly duplicateEmailPolicy: 'BLOCK' | 'ALLOW_MULTIPLE' | 'UPDATE_EXISTING';
  readonly minimumAge: number | null;
  readonly allowedEmailDomains: readonly string[];
  readonly consentRequired: boolean;
  readonly consentText: string | null;
  readonly termsUrl: string | null;
  readonly privacyUrl: string | null;
  readonly cancellationPolicy: string | null;
  readonly defaultFields: readonly RegistrationFieldConfig[];
}

export interface EventRegistrationCategoryRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly eventId: string;
  readonly code: string;
  readonly categoryType: RegistrationCategoryType;
  readonly label: string;
  readonly description: string | null;
  readonly visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  readonly isActive: boolean;
  readonly requiresApproval: boolean;
  readonly inviteOnly: boolean;
  readonly maxQuantity: number | null;
  readonly sortOrder: number;
  readonly restrictions: Record<string, unknown>;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface RegistrationConfigView {
  readonly eventId: string;
  readonly eventStatus: string;
  readonly registrationStatus: EventRegistrationStatus;
  readonly regOpenAt: Date | null;
  readonly regCloseAt: Date | null;
  readonly capacity: number | null;
  readonly registrationFormId: string | null;
  readonly linkedForm: { readonly id: string; readonly title: string; readonly slug: string; readonly status: string } | null;
  readonly config: EventRegistrationConfigData;
  readonly categories: readonly EventRegistrationCategoryRecord[];
}

export interface RegistrationValidationReport {
  readonly valid: boolean;
  readonly issues: readonly { readonly code: string; readonly message: string }[];
}

export const DEFAULT_REGISTRATION_FIELDS: readonly RegistrationFieldConfig[] = Object.freeze([
  { key: 'fullName', label: 'Full Name', enabled: true, required: true },
  { key: 'email', label: 'Email Address', enabled: true, required: true },
  { key: 'phone', label: 'Phone Number', enabled: false, required: false },
  { key: 'company', label: 'Company / Organization', enabled: true, required: false },
  { key: 'jobTitle', label: 'Job Title', enabled: true, required: false },
  { key: 'country', label: 'Country', enabled: false, required: false },
  { key: 'dietaryPreferences', label: 'Dietary Preferences', enabled: false, required: false },
  { key: 'accessibilityRequirements', label: 'Accessibility Requirements', enabled: false, required: false },
]);

export function buildDefaultRegistrationConfig(timezone = 'UTC'): EventRegistrationConfigData {
  return {
    enabled: false,
    timezone,
    mode: 'OPEN',
    visibility: 'PUBLIC',
    instructions: null,
    confirmationMessage: 'Thank you for registering! A confirmation email will be sent shortly.',
    organizerContactEmail: null,
    requireApproval: false,
    allowWaitlist: true,
    maxRegistrations: null,
    maxPerOrder: 5,
    duplicateEmailPolicy: 'BLOCK',
    minimumAge: null,
    allowedEmailDomains: [],
    consentRequired: false,
    consentText: null,
    termsUrl: null,
    privacyUrl: null,
    cancellationPolicy: null,
    defaultFields: DEFAULT_REGISTRATION_FIELDS,
  };
}

function mergeRegistrationConfig(
  raw: Record<string, unknown> | null | undefined,
  eventTimezone: string,
  allowWaitlistCol: boolean
): EventRegistrationConfigData {
  const base = buildDefaultRegistrationConfig(eventTimezone);
  const src = raw ?? {};
  return {
    ...base,
    ...src,
    allowWaitlist: typeof src['allowWaitlist'] === 'boolean' ? src['allowWaitlist'] : allowWaitlistCol,
    timezone:
      typeof src['timezone'] === 'string' && isValidIanaTimezone(src['timezone'])
        ? src['timezone']
        : eventTimezone,
    allowedEmailDomains: Array.isArray(src['allowedEmailDomains'])
      ? (src['allowedEmailDomains'] as string[])
      : [],
    defaultFields: Array.isArray(src['defaultFields'])
      ? (src['defaultFields'] as RegistrationFieldConfig[])
      : base.defaultFields,
  };
}

interface RawCategoryRow {
  id: string;
  tenant_id: string;
  event_id: string;
  code: string;
  category_type: string;
  label: string;
  description: string | null;
  visibility: string;
  is_active: boolean;
  requires_approval: boolean;
  invite_only: boolean;
  max_quantity: number | null;
  sort_order: number;
  restrictions_jsonb: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

function mapCategory(r: RawCategoryRow): EventRegistrationCategoryRecord {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    eventId: r.event_id,
    code: String(r.code),
    categoryType: r.category_type as RegistrationCategoryType,
    label: r.label,
    description: r.description,
    visibility: r.visibility as EventRegistrationCategoryRecord['visibility'],
    isActive: Boolean(r.is_active),
    requiresApproval: Boolean(r.requires_approval),
    inviteOnly: Boolean(r.invite_only),
    maxQuantity: r.max_quantity !== null ? Number(r.max_quantity) : null,
    sortOrder: Number(r.sort_order),
    restrictions: r.restrictions_jsonb ?? {},
    createdAt: new Date(r.created_at),
    updatedAt: new Date(r.updated_at),
  };
}

export interface UpdateRegistrationConfigInput {
  readonly enabled?: boolean;
  readonly regOpenAt?: string | null;
  readonly regCloseAt?: string | null;
  readonly registrationFormId?: string | null;
  readonly timezone?: string;
  readonly mode?: 'OPEN' | 'INVITE_ONLY' | 'APPROVAL_REQUIRED';
  readonly visibility?: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  readonly instructions?: string | null;
  readonly confirmationMessage?: string | null;
  readonly organizerContactEmail?: string | null;
  readonly requireApproval?: boolean;
  readonly allowWaitlist?: boolean;
  readonly maxRegistrations?: number | null;
  readonly maxPerOrder?: number;
  readonly duplicateEmailPolicy?: 'BLOCK' | 'ALLOW_MULTIPLE' | 'UPDATE_EXISTING';
  readonly minimumAge?: number | null;
  readonly allowedEmailDomains?: readonly string[];
  readonly consentRequired?: boolean;
  readonly consentText?: string | null;
  readonly termsUrl?: string | null;
  readonly privacyUrl?: string | null;
  readonly cancellationPolicy?: string | null;
  readonly defaultFields?: readonly RegistrationFieldConfig[];
}

export interface EventRegistrationConfigService {
  getConfig(ctx: TrustedTenantContext, eventId: string): Promise<RegistrationConfigView>;
  updateConfig(
    ctx: TrustedTenantContext,
    eventId: string,
    input: UpdateRegistrationConfigInput,
    meta: AuthRequestMeta
  ): Promise<RegistrationConfigView>;
  validateConfig(ctx: TrustedTenantContext, eventId: string): Promise<RegistrationValidationReport>;
  getPreview(
    ctx: TrustedTenantContext,
    eventId: string
  ): Promise<{
    readonly eventId: string;
    readonly enabled: boolean;
    readonly registrationStatus: EventRegistrationStatus;
    readonly regOpenAt: Date | null;
    readonly regCloseAt: Date | null;
    readonly timezone: string;
    readonly mode: string;
    readonly instructions: string | null;
    readonly consentRequired: boolean;
    readonly consentText: string | null;
    readonly termsUrl: string | null;
    readonly privacyUrl: string | null;
    readonly fields: readonly RegistrationFieldConfig[];
    readonly categories: readonly {
      readonly id: string;
      readonly code: string;
      readonly label: string;
      readonly description: string | null;
      readonly categoryType: string;
      readonly requiresApproval: boolean;
      readonly inviteOnly: boolean;
    }[];
  }>;
  listAvailableForms(
    ctx: TrustedTenantContext
  ): Promise<readonly { readonly id: string; readonly title: string; readonly slug: string; readonly status: string }[]>;
  listCategories(
    ctx: TrustedTenantContext,
    eventId: string
  ): Promise<readonly EventRegistrationCategoryRecord[]>;
  createCategory(
    ctx: TrustedTenantContext,
    eventId: string,
    input: {
      code?: string;
      categoryType: RegistrationCategoryType;
      label: string;
      description?: string | null;
      visibility?: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
      isActive?: boolean;
      requiresApproval?: boolean;
      inviteOnly?: boolean;
      maxQuantity?: number | null;
      sortOrder?: number;
      restrictions?: Record<string, unknown>;
    },
    meta: AuthRequestMeta
  ): Promise<EventRegistrationCategoryRecord>;
  updateCategory(
    ctx: TrustedTenantContext,
    eventId: string,
    categoryId: string,
    patch: Partial<{
      categoryType: RegistrationCategoryType;
      label: string;
      description: string | null;
      visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
      isActive: boolean;
      requiresApproval: boolean;
      inviteOnly: boolean;
      maxQuantity: number | null;
      sortOrder: number;
      restrictions: Record<string, unknown>;
    }>,
    meta: AuthRequestMeta
  ): Promise<EventRegistrationCategoryRecord>;
  deleteCategory(
    ctx: TrustedTenantContext,
    eventId: string,
    categoryId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly deleted: true; readonly categoryId: string }>;
}

export function createEventRegistrationConfigService(params: {
  prisma: PrismaDatabaseClient;
  logger: Logger;
}): EventRegistrationConfigService {
  const { prisma, logger } = params;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError(
        'Registration configuration service is unavailable because PostgreSQL is not configured.',
        30
      );
    }
  }

  async function loadConfigInsideTx(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    eventId: string
  ): Promise<RegistrationConfigView> {
    const evRows = await tx.$queryRaw<
      Array<{
        id: string;
        workspace_id: string;
        status: string;
        registration_status: string;
        reg_open_at: Date | null;
        reg_close_at: Date | null;
        capacity: number | null;
        timezone: string;
        registration_form_id: string | null;
        allow_waitlist: boolean | null;
        registration_config_jsonb: Record<string, unknown> | null;
      }>
    >`
      SELECT
        e."id", e."workspace_id", e."status", e."registration_status",
        e."reg_open_at", e."reg_close_at", e."capacity", e."timezone", e."registration_form_id",
        es."allow_waitlist", es."registration_config_jsonb"
      FROM "events" e
      LEFT JOIN "event_settings" es ON es."tenant_id" = e."tenant_id" AND es."event_id" = e."id"
      WHERE e."tenant_id" = ${tenantId}::uuid AND e."id" = ${eventId}::uuid AND e."deleted_at" IS NULL
      LIMIT 1
    `;
    const ev = evRows[0];
    if (!ev) throw new NotFoundError('Event not found.');

    let linkedForm: RegistrationConfigView['linkedForm'] = null;
    if (ev.registration_form_id) {
      const fRows = await tx.$queryRaw<Array<{ id: string; title: string; slug: string; status: string }>>`
        SELECT "id", "title", "slug"::text AS "slug", "status"
        FROM "forms"
        WHERE "tenant_id" = ${tenantId}::uuid AND "id" = ${ev.registration_form_id}::uuid AND "deleted_at" IS NULL
        LIMIT 1
      `;
      if (fRows[0]) {
        linkedForm = {
          id: fRows[0].id,
          title: fRows[0].title,
          slug: String(fRows[0].slug),
          status: fRows[0].status,
        };
      }
    }

    const catRows = await tx.$queryRaw<RawCategoryRow[]>`
      SELECT "id", "tenant_id", "event_id", "code"::text AS "code", "category_type", "label",
             "description", "visibility", "is_active", "requires_approval", "invite_only",
             "max_quantity", "sort_order", "restrictions_jsonb", "created_at", "updated_at"
      FROM "event_registration_categories"
      WHERE "tenant_id" = ${tenantId}::uuid AND "event_id" = ${eventId}::uuid
      ORDER BY "sort_order" ASC, "label" ASC
    `;

    return {
      eventId: ev.id,
      eventStatus: ev.status,
      registrationStatus: ev.registration_status as EventRegistrationStatus,
      regOpenAt: ev.reg_open_at ? new Date(ev.reg_open_at) : null,
      regCloseAt: ev.reg_close_at ? new Date(ev.reg_close_at) : null,
      capacity: ev.capacity !== null ? Number(ev.capacity) : null,
      registrationFormId: ev.registration_form_id,
      linkedForm,
      config: mergeRegistrationConfig(
        ev.registration_config_jsonb,
        ev.timezone,
        Boolean(ev.allow_waitlist ?? true)
      ),
      categories: catRows.map(mapCategory),
    };
  }

  return {
    async getConfig(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), (tx) =>
        loadConfigInsideTx(tx, ctx.tenantId, eventId)
      );
    },

    async updateConfig(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const current = await loadConfigInsideTx(tx, ctx.tenantId, eventId);

        const nextRegOpen =
          input.regOpenAt !== undefined
            ? input.regOpenAt
              ? new Date(input.regOpenAt)
              : null
            : current.regOpenAt;
        const nextRegClose =
          input.regCloseAt !== undefined
            ? input.regCloseAt
              ? new Date(input.regCloseAt)
              : null
            : current.regCloseAt;

        if (nextRegOpen && nextRegClose && !(nextRegClose.getTime() > nextRegOpen.getTime())) {
          throw new ValidationError([
            {
              field: 'regCloseAt',
              rule: 'INVALID_WINDOW',
              message: 'Registration close date must be strictly after registration open date.',
            },
          ]);
        }

        const nextFormId =
          input.registrationFormId !== undefined
            ? input.registrationFormId
            : current.registrationFormId;
        if (input.registrationFormId) {
          const forms = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id" FROM "forms"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid
              AND "id" = ${input.registrationFormId}::uuid
              AND "deleted_at" IS NULL
            LIMIT 1
          `;
          if (forms.length === 0) {
            throw new NotFoundError('Referenced registration form was not found in this organization.');
          }
        }

        const merged: EventRegistrationConfigData = {
          ...current.config,
          ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
          ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
          ...(input.mode !== undefined ? { mode: input.mode } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
          ...(input.instructions !== undefined ? { instructions: input.instructions } : {}),
          ...(input.confirmationMessage !== undefined ? { confirmationMessage: input.confirmationMessage } : {}),
          ...(input.organizerContactEmail !== undefined ? { organizerContactEmail: input.organizerContactEmail } : {}),
          ...(input.requireApproval !== undefined ? { requireApproval: input.requireApproval } : {}),
          ...(input.allowWaitlist !== undefined ? { allowWaitlist: input.allowWaitlist } : {}),
          ...(input.maxRegistrations !== undefined ? { maxRegistrations: input.maxRegistrations } : {}),
          ...(input.maxPerOrder !== undefined ? { maxPerOrder: input.maxPerOrder } : {}),
          ...(input.duplicateEmailPolicy !== undefined ? { duplicateEmailPolicy: input.duplicateEmailPolicy } : {}),
          ...(input.minimumAge !== undefined ? { minimumAge: input.minimumAge } : {}),
          ...(input.allowedEmailDomains !== undefined
            ? {
                allowedEmailDomains: Array.from(
                  new Set(input.allowedEmailDomains.map((d) => d.trim().toLowerCase()).filter(Boolean))
                ),
              }
            : {}),
          ...(input.consentRequired !== undefined ? { consentRequired: input.consentRequired } : {}),
          ...(input.consentText !== undefined ? { consentText: input.consentText } : {}),
          ...(input.termsUrl !== undefined ? { termsUrl: input.termsUrl } : {}),
          ...(input.privacyUrl !== undefined ? { privacyUrl: input.privacyUrl } : {}),
          ...(input.cancellationPolicy !== undefined ? { cancellationPolicy: input.cancellationPolicy } : {}),
          ...(input.defaultFields !== undefined ? { defaultFields: input.defaultFields } : {}),
        };

        if (merged.consentRequired && !merged.consentText?.trim()) {
          throw new ValidationError([
            {
              field: 'consentText',
              rule: 'CONSENT_TEXT_REQUIRED',
              message: 'Consent text is required when consent is marked mandatory.',
            },
          ]);
        }

        await tx.$executeRaw`
          UPDATE "events"
          SET "reg_open_at" = ${nextRegOpen},
              "reg_close_at" = ${nextRegClose},
              "registration_form_id" = ${nextFormId}::uuid,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;

        await tx.$executeRaw`
          UPDATE "event_settings"
          SET "allow_waitlist" = ${merged.allowWaitlist},
              "registration_config_jsonb" = ${JSON.stringify(merged)}::jsonb,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'REGISTRATION_CONFIG_UPDATED', 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ enabled: merged.enabled, mode: merged.mode, registrationFormId: nextFormId })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return loadConfigInsideTx(tx, ctx.tenantId, eventId);
      });
    },

    async validateConfig(ctx, eventId) {
      const view = await this.getConfig(ctx, eventId);
      const issues: Array<{ code: string; message: string }> = [];
      if (view.regOpenAt && view.regCloseAt && view.regCloseAt.getTime() <= view.regOpenAt.getTime()) {
        issues.push({ code: 'INVALID_WINDOW', message: 'Registration close date must be after open date.' });
      }
      if (view.config.consentRequired && !view.config.consentText?.trim()) {
        issues.push({ code: 'MISSING_CONSENT_TEXT', message: 'Consent text is required when consent is enabled.' });
      }
      if (
        view.capacity !== null &&
        view.config.maxRegistrations !== null &&
        view.config.maxRegistrations > view.capacity
      ) {
        issues.push({
          code: 'MAX_REGISTRATIONS_EXCEEDS_CAPACITY',
          message: `Max registrations (${view.config.maxRegistrations}) exceeds event capacity (${view.capacity}).`,
        });
      }
      return { valid: issues.length === 0, issues };
    },

    async getPreview(ctx, eventId) {
      const view = await this.getConfig(ctx, eventId);
      return {
        eventId: view.eventId,
        enabled: view.config.enabled,
        registrationStatus: view.registrationStatus,
        regOpenAt: view.regOpenAt,
        regCloseAt: view.regCloseAt,
        timezone: view.config.timezone,
        mode: view.config.mode,
        instructions: view.config.instructions,
        consentRequired: view.config.consentRequired,
        consentText: view.config.consentText,
        termsUrl: view.config.termsUrl,
        privacyUrl: view.config.privacyUrl,
        fields: view.config.defaultFields.filter((f) => f.enabled),
        categories: view.categories
          .filter((c) => c.isActive && c.visibility !== 'PRIVATE')
          .map((c) => ({
            id: c.id,
            code: c.code,
            label: c.label,
            description: c.description,
            categoryType: c.categoryType,
            requiresApproval: c.requiresApproval,
            inviteOnly: c.inviteOnly,
          })),
      };
    },

    async listAvailableForms(ctx) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<Array<{ id: string; title: string; slug: string; status: string }>>`
          SELECT "id", "title", "slug"::text AS "slug", "status"
          FROM "forms"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "deleted_at" IS NULL
          ORDER BY "updated_at" DESC
          LIMIT 100
        `;
        return rows.map((r) => ({ id: r.id, title: r.title, slug: String(r.slug), status: r.status }));
      });
    },

    async listCategories(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      const view = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), (tx) =>
        loadConfigInsideTx(tx, ctx.tenantId, eventId)
      );
      return view.categories;
    },

    async createCategory(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      const categoryId = generateUuidV7();
      const code = normalizeEventSlug(input.code ?? input.label) || `cat-${categoryId.slice(0, 8)}`;
      const now = new Date();
      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const ev = await tx.$queryRaw<Array<{ workspace_id: string }>>`
            SELECT "workspace_id" FROM "events"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid AND "deleted_at" IS NULL
            LIMIT 1
          `;
          if (!ev[0]) throw new NotFoundError('Event not found.');
          await tx.$executeRaw`
            INSERT INTO "event_registration_categories" (
              "id", "tenant_id", "workspace_id", "event_id", "code", "category_type",
              "label", "description", "visibility", "is_active", "requires_approval",
              "invite_only", "max_quantity", "sort_order", "restrictions_jsonb", "created_at", "updated_at"
            ) VALUES (
              ${categoryId}::uuid, ${ctx.tenantId}::uuid, ${ev[0].workspace_id}::uuid, ${eventId}::uuid,
              ${code}::citext, ${input.categoryType}, ${input.label}, ${input.description ?? null},
              ${input.visibility ?? 'PUBLIC'}, ${input.isActive ?? true},
              ${Boolean(input.requiresApproval)}, ${Boolean(input.inviteOnly)},
              ${input.maxQuantity ?? null}, ${input.sortOrder ?? 0},
              ${JSON.stringify(input.restrictions ?? {})}::jsonb, ${now}, ${now}
            )
          `;
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'REGISTRATION_CATEGORY_CREATED', 'EVENT_REG_CATEGORY', ${categoryId}::uuid,
              ${JSON.stringify({ eventId, code, categoryType: input.categoryType })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;
          const rows = await tx.$queryRaw<RawCategoryRow[]>`
            SELECT "id", "tenant_id", "event_id", "code"::text AS "code", "category_type", "label",
                   "description", "visibility", "is_active", "requires_approval", "invite_only",
                   "max_quantity", "sort_order", "restrictions_jsonb", "created_at", "updated_at"
            FROM "event_registration_categories"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${categoryId}::uuid LIMIT 1
          `;
          return mapCategory(rows[0]!);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async updateCategory(ctx, eventId, categoryId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(categoryId)) {
        throw new NotFoundError('Registration category not found.');
      }
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawCategoryRow[]>`
          SELECT "id", "tenant_id", "event_id", "code"::text AS "code", "category_type", "label",
                 "description", "visibility", "is_active", "requires_approval", "invite_only",
                 "max_quantity", "sort_order", "restrictions_jsonb", "created_at", "updated_at"
          FROM "event_registration_categories"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid AND "id" = ${categoryId}::uuid
          LIMIT 1
        `;
        const existing = rows[0];
        if (!existing) throw new NotFoundError('Registration category not found.');
        await tx.$executeRaw`
          UPDATE "event_registration_categories"
          SET "category_type" = ${patch.categoryType ?? existing.category_type},
              "label" = ${patch.label ?? existing.label},
              "description" = ${patch.description !== undefined ? patch.description : existing.description},
              "visibility" = ${patch.visibility ?? existing.visibility},
              "is_active" = ${patch.isActive !== undefined ? patch.isActive : existing.is_active},
              "requires_approval" = ${patch.requiresApproval !== undefined ? patch.requiresApproval : existing.requires_approval},
              "invite_only" = ${patch.inviteOnly !== undefined ? patch.inviteOnly : existing.invite_only},
              "max_quantity" = ${patch.maxQuantity !== undefined ? patch.maxQuantity : existing.max_quantity},
              "sort_order" = ${patch.sortOrder ?? existing.sort_order},
              "restrictions_jsonb" = ${JSON.stringify(patch.restrictions ?? existing.restrictions_jsonb ?? {})}::jsonb,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${categoryId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'REGISTRATION_CATEGORY_UPDATED', 'EVENT_REG_CATEGORY', ${categoryId}::uuid,
            ${JSON.stringify({ eventId, updatedFields: Object.keys(patch) })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        const updated = await tx.$queryRaw<RawCategoryRow[]>`
          SELECT "id", "tenant_id", "event_id", "code"::text AS "code", "category_type", "label",
                 "description", "visibility", "is_active", "requires_approval", "invite_only",
                 "max_quantity", "sort_order", "restrictions_jsonb", "created_at", "updated_at"
          FROM "event_registration_categories"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${categoryId}::uuid LIMIT 1
        `;
        return mapCategory(updated[0]!);
      });
    },

    async deleteCategory(ctx, eventId, categoryId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(categoryId)) {
        throw new NotFoundError('Registration category not found.');
      }
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const deleted = await tx.$queryRaw<Array<{ id: string }>>`
          DELETE FROM "event_registration_categories"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid AND "id" = ${categoryId}::uuid
          RETURNING "id"
        `;
        if (deleted.length === 0) throw new NotFoundError('Registration category not found.');
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'REGISTRATION_CATEGORY_DELETED', 'EVENT_REG_CATEGORY', ${categoryId}::uuid,
            ${JSON.stringify({ eventId })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { deleted: true as const, categoryId };
      });
    },
  };
}
