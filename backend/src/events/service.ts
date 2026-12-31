import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { mapPrismaError } from '../database/repository.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  UnsupportedFileError,
  ValidationError,
} from '../errors/app-error.ts';
import type { ObjectStoragePort } from '../storage/storage.ts';
import type { QueueManager } from '../queue/queue.ts';
import { authorizeResourceOrThrow } from '../tenancy/authorization.ts';
import { toDbTenantContext, type TrustedTenantContext } from '../tenancy/context.ts';
import { createEventCapacityService, type EventCapacityService } from './capacity-service.ts';
import { createEventLifecycleService, type EventLifecycleService } from './lifecycle-service.ts';
import { createEventOperationsService, type EventOperationsService } from './operations-service.ts';
import { createEventProgramService, type EventProgramService } from './program-service.ts';
import { createPublicEventService, type PublicEventService } from './public-service.ts';
import {
  createEventRegistrationConfigService,
  type EventRegistrationConfigService,
} from './registration-config-service.ts';
import { createEventSessionService, type EventSessionService } from './session-service.ts';
import { createVenueService, type VenueService } from './venue-service.ts';
import {
  detectImageMimeFromMagicBytes,
  EVENT_AUDIT_ACTIONS,
  EVENT_MEDIA_ALLOWED_MIMES,
  EVENT_MEDIA_MAX_BYTES,
  isValidEventSlug,
  normalizeEventSlug,
  sanitizeEventHtml,
  suggestEventSlug,
  type EventFormat,
  type EventRegistrationStatus,
  type EventStatus,
  type EventType,
  type EventVisibility,
} from './constants.ts';
import type {
  CreateEventCategoryInput,
  CreateEventInput,
  UpdateEventInput,
  UploadEventMediaInput,
} from './schemas.ts';

export interface EventCategoryRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly slug: string;
  readonly name: string;
  readonly colorHex: string | null;
  readonly icon: string | null;
  readonly sortOrder: number;
}

export interface EventRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly workspaceId: string;
  readonly venueId: string | null;
  readonly registrationFormId: string | null;
  readonly slug: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly eventType: EventType;
  readonly summary: string | null;
  readonly descriptionHtml: string | null;
  readonly tags: readonly string[];
  readonly eventFormat: EventFormat;
  readonly status: EventStatus;
  readonly registrationStatus: EventRegistrationStatus;
  readonly visibility: EventVisibility;
  readonly startAt: Date;
  readonly endAt: Date;
  readonly timezone: string;
  readonly capacity: number | null;
  readonly regOpenAt: Date | null;
  readonly regCloseAt: Date | null;
  readonly virtualJoinUrl: string | null;
  readonly bannerFileId: string | null;
  readonly branding: Record<string, unknown>;
  readonly organizerMeta: Record<string, unknown>;
  readonly locationDetails: Record<string, unknown>;
  readonly publishedAt: Date | null;
  readonly archivedAt: Date | null;
  readonly lockVersion: number;
  readonly createdByUserId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly categoryIds: readonly string[];
}

export interface EventListResult {
  readonly events: readonly EventRecord[];
  readonly totalCount: number;
  readonly limit: number;
  readonly offset: number;
  readonly hasMore: boolean;
}

export interface EventMediaUploadResult {
  readonly fileId: string;
  readonly objectKey: string;
  readonly originalFilename: string;
  readonly contentType: string;
  readonly byteSize: number;
  readonly sha256: string;
  readonly downloadPath: string;
}

interface RawEventRow {
  id: string;
  tenant_id: string;
  workspace_id: string;
  venue_id: string | null;
  registration_form_id: string | null;
  slug: string;
  title: string;
  subtitle: string | null;
  event_type: string;
  summary: string | null;
  description_html: string | null;
  tags: string[] | null;
  event_format: string;
  status: string;
  registration_status: string;
  visibility: string;
  start_at: Date;
  end_at: Date;
  timezone: string;
  capacity: number | null;
  reg_open_at: Date | null;
  reg_close_at: Date | null;
  virtual_join_url: string | null;
  banner_file_id: string | null;
  branding_jsonb: Record<string, unknown> | null;
  organizer_meta_jsonb: Record<string, unknown> | null;
  location_details_jsonb: Record<string, unknown> | null;
  published_at: Date | null;
  archived_at: Date | null;
  lock_version: number;
  created_by_user_id: string | null;
  created_at: Date;
  updated_at: Date;
  category_ids: string[] | null;
}

interface RawCategoryRow {
  id: string;
  tenant_id: string;
  slug: string;
  name: string;
  color_hex: string | null;
  icon: string | null;
  sort_order: number;
}

function mapEventRow(row: RawEventRow): EventRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    venueId: row.venue_id,
    registrationFormId: row.registration_form_id,
    slug: String(row.slug),
    title: row.title,
    subtitle: row.subtitle,
    eventType: row.event_type as EventType,
    summary: row.summary,
    descriptionHtml: row.description_html,
    tags: Array.isArray(row.tags) ? row.tags : [],
    eventFormat: row.event_format as EventFormat,
    status: row.status as EventStatus,
    registrationStatus: row.registration_status as EventRegistrationStatus,
    visibility: row.visibility as EventVisibility,
    startAt: new Date(row.start_at),
    endAt: new Date(row.end_at),
    timezone: row.timezone,
    capacity: row.capacity !== null ? Number(row.capacity) : null,
    regOpenAt: row.reg_open_at ? new Date(row.reg_open_at) : null,
    regCloseAt: row.reg_close_at ? new Date(row.reg_close_at) : null,
    virtualJoinUrl: row.virtual_join_url,
    bannerFileId: row.banner_file_id,
    branding: row.branding_jsonb ?? {},
    organizerMeta: row.organizer_meta_jsonb ?? {},
    locationDetails: row.location_details_jsonb ?? {},
    publishedAt: row.published_at ? new Date(row.published_at) : null,
    archivedAt: row.archived_at ? new Date(row.archived_at) : null,
    lockVersion: Number(row.lock_version),
    createdByUserId: row.created_by_user_id,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
    categoryIds: Array.isArray(row.category_ids) ? row.category_ids.filter(Boolean) : [],
  };
}

export interface EventListQuery {
  readonly q?: string;
  readonly status?: string;
  readonly registrationStatus?: string;
  readonly eventFormat?: string;
  readonly eventType?: string;
  readonly visibility?: string;
  readonly categoryId?: string;
  readonly includeArchived?: boolean;
  readonly sortBy?: 'startAt' | 'createdAt' | 'title';
  readonly sortDir?: 'asc' | 'desc';
  readonly limit?: number;
  readonly offset?: number;
}

export interface EventService {
  readonly lifecycle: EventLifecycleService;
  readonly venues: VenueService;
  readonly sessions: EventSessionService;
  readonly program: EventProgramService;
  readonly registration: EventRegistrationConfigService;
  readonly capacity: EventCapacityService;
  readonly publicPages: PublicEventService;
  readonly operations: EventOperationsService;
  listCategories(ctx: TrustedTenantContext): Promise<readonly EventCategoryRecord[]>;
  createCategory(
    ctx: TrustedTenantContext,
    input: CreateEventCategoryInput,
    meta: AuthRequestMeta
  ): Promise<EventCategoryRecord>;
  checkSlugAvailability(
    ctx: TrustedTenantContext,
    rawSlug: string,
    excludeEventId?: string
  ): Promise<{
    readonly normalizedSlug: string;
    readonly valid: boolean;
    readonly available: boolean;
    readonly reason?: string;
  }>;
  listEvents(ctx: TrustedTenantContext, query?: EventListQuery): Promise<EventListResult>;
  getEventById(ctx: TrustedTenantContext, eventId: string): Promise<EventRecord>;
  createEvent(
    ctx: TrustedTenantContext,
    input: CreateEventInput,
    meta: AuthRequestMeta
  ): Promise<EventRecord>;
  updateEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    patch: UpdateEventInput,
    meta: AuthRequestMeta
  ): Promise<EventRecord>;
  archiveEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    reason: string,
    meta: AuthRequestMeta
  ): Promise<EventRecord>;
  restoreEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    reason: string,
    meta: AuthRequestMeta
  ): Promise<EventRecord>;
  deleteEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly deleted: true; readonly eventId: string }>;
  uploadMedia(
    ctx: TrustedTenantContext,
    input: UploadEventMediaInput,
    meta: AuthRequestMeta
  ): Promise<EventMediaUploadResult>;
  downloadMedia(
    ctx: TrustedTenantContext,
    fileId: string
  ): Promise<{ readonly contentType: string; readonly filename: string; readonly data: Buffer }>;
}

export function createEventService(params: {
  prisma: PrismaDatabaseClient;
  storage: ObjectStoragePort;
  queue?: QueueManager;
  logger: Logger;
}): EventService {
  const { prisma, storage, queue, logger } = params;
  const lifecycle = createEventLifecycleService({ prisma, queue, logger });
  const venues = createVenueService({ prisma, logger });
  const sessions = createEventSessionService({ prisma, logger });
  const program = createEventProgramService({ prisma, logger });
  const registration = createEventRegistrationConfigService({ prisma, logger });
  const capacity = createEventCapacityService({ prisma, logger });
  const publicPages = createPublicEventService({ prisma, storage, logger });
  const operations = createEventOperationsService({ prisma, logger });

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError(
        'Event service is unavailable because PostgreSQL is not configured.',
        30
      );
    }
  }

  function escapeLike(term: string): string {
    return term.replace(/[\\%_]/g, (m) => `\\${m}`);
  }

  async function resolveDefaultWorkspaceId(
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
      throw new ConflictError('Organization has no active workspace to host events.');
    }
    return rows[0].id;
  }

  async function assertOwnedFileIds(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    fileIds: readonly string[]
  ): Promise<void> {
    const unique = Array.from(new Set(fileIds.filter(Boolean)));
    if (unique.length === 0) return;
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "file_objects"
      WHERE "tenant_id" = ${tenantId}::uuid
        AND "id" = ANY(${unique}::uuid[])
    `;
    if (rows.length !== unique.length) {
      throw new NotFoundError('One or more referenced media files were not found in this organization.');
    }
  }

  async function fetchEventRow(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    eventId: string
  ): Promise<RawEventRow | null> {
    const rows = await tx.$queryRaw<RawEventRow[]>`
      SELECT
        e."id", e."tenant_id", e."workspace_id", e."venue_id", e."registration_form_id",
        e."slug"::text AS "slug", e."title", e."subtitle", e."event_type", e."summary",
        e."description_html", e."tags", e."event_format", e."status", e."registration_status",
        e."visibility", e."start_at", e."end_at", e."timezone", e."capacity",
        e."reg_open_at", e."reg_close_at", e."virtual_join_url", e."banner_file_id",
        e."branding_jsonb", e."organizer_meta_jsonb", e."location_details_jsonb",
        e."published_at", e."archived_at", e."lock_version", e."created_by_user_id",
        e."created_at", e."updated_at",
        COALESCE(
          (SELECT array_agg(ecl."category_id") FROM "event_category_links" ecl
           WHERE ecl."tenant_id" = e."tenant_id" AND ecl."event_id" = e."id"),
          '{}'::uuid[]
        ) AS "category_ids"
      FROM "events" e
      WHERE e."tenant_id" = ${tenantId}::uuid
        AND e."id" = ${eventId}::uuid
        AND e."deleted_at" IS NULL
      LIMIT 1
    `;
    return rows[0] ?? null;
  }

  return {
    lifecycle,
    venues,
    sessions,
    program,
    registration,
    capacity,
    publicPages,
    operations,
    async listCategories(ctx) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawCategoryRow[]>`
          SELECT "id", "tenant_id", "slug"::text AS "slug", "name", "color_hex", "icon", "sort_order"
          FROM "event_categories"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
          ORDER BY "sort_order" ASC, "name" ASC
        `;
        return rows.map((r) => ({
          id: r.id,
          tenantId: r.tenant_id,
          slug: String(r.slug),
          name: r.name,
          colorHex: r.color_hex,
          icon: r.icon,
          sortOrder: Number(r.sort_order),
        }));
      });
    },

    async createCategory(ctx, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'create' }, logger);
      ensureConfigured();
      const slug = normalizeEventSlug(input.slug ?? input.name);
      if (!slug || slug.length < 2) {
        throw new ValidationError([
          { field: 'slug', rule: 'INVALID_SLUG', message: 'Category slug must be at least 2 characters.' },
        ]);
      }
      const categoryId = generateUuidV7();
      const now = new Date();
      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          await tx.$executeRaw`
            INSERT INTO "event_categories" ("id", "tenant_id", "slug", "name", "color_hex", "icon", "sort_order", "created_at", "updated_at")
            VALUES (${categoryId}::uuid, ${ctx.tenantId}::uuid, ${slug}::citext, ${input.name}, ${input.colorHex ?? null}, ${input.icon ?? null}, ${input.sortOrder ?? 0}, ${now}, ${now})
          `;
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              ${EVENT_AUDIT_ACTIONS.EVENT_CATEGORY_CREATED}, 'EVENT_CATEGORY', ${categoryId}::uuid,
              ${JSON.stringify({ slug, name: input.name })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;
          return {
            id: categoryId,
            tenantId: ctx.tenantId,
            slug,
            name: input.name,
            colorHex: input.colorHex ?? null,
            icon: input.icon ?? null,
            sortOrder: input.sortOrder ?? 0,
          };
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async checkSlugAvailability(ctx, rawSlug, excludeEventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      const normalizedSlug = normalizeEventSlug(rawSlug);
      if (!isValidEventSlug(normalizedSlug)) {
        return {
          normalizedSlug,
          valid: false,
          available: false,
          reason: 'Slug must be 3–63 lowercase letters, numbers, or hyphens and cannot be reserved.',
        };
      }
      const taken = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const exclude = excludeEventId && isValidEntityUuid(excludeEventId) ? excludeEventId : null;
        const rows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "slug" = ${normalizedSlug}::citext
            AND "deleted_at" IS NULL
            AND (${exclude}::uuid IS NULL OR "id" <> ${exclude}::uuid)
          LIMIT 1
        `;
        return rows.length > 0;
      });
      return {
        normalizedSlug,
        valid: true,
        available: !taken,
        ...(taken ? { reason: 'An event with this slug already exists in your organization.' } : {}),
      };
    },

    async listEvents(ctx, query = {}) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      const limit = Math.min(Math.max(Number(query.limit ?? 20), 1), 100);
      const offset = Math.max(Number(query.offset ?? 0), 0);
      const includeArchived = Boolean(query.includeArchived);
      const searchLike = query.q?.trim() ? `%${escapeLike(query.q.trim())}%` : null;
      const statusFilter = query.status?.trim().toUpperCase() || null;
      const regStatusFilter = query.registrationStatus?.trim().toUpperCase() || null;
      const formatFilter = query.eventFormat?.trim().toUpperCase() || null;
      const typeFilter = query.eventType?.trim().toUpperCase() || null;
      const visibilityFilter = query.visibility?.trim().toUpperCase() || null;
      const categoryFilter =
        query.categoryId && isValidEntityUuid(query.categoryId) ? query.categoryId : null;
      const sortKey = query.sortBy ?? 'startAt';
      const sortDir = query.sortDir === 'asc' ? 'asc' : 'desc';

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const countRows = await tx.$queryRaw<Array<{ total: number }>>`
          SELECT COUNT(*)::int AS "total"
          FROM "events" e
          WHERE e."tenant_id" = ${ctx.tenantId}::uuid
            AND e."deleted_at" IS NULL
            AND (${includeArchived}::boolean = true OR e."status" <> 'ARCHIVED')
            AND (${statusFilter}::text IS NULL OR e."status" = ${statusFilter})
            AND (${regStatusFilter}::text IS NULL OR e."registration_status" = ${regStatusFilter})
            AND (${formatFilter}::text IS NULL OR e."event_format" = ${formatFilter})
            AND (${typeFilter}::text IS NULL OR e."event_type" = ${typeFilter})
            AND (${visibilityFilter}::text IS NULL OR e."visibility" = ${visibilityFilter})
            AND (
              ${searchLike}::text IS NULL
              OR e."title" ILIKE ${searchLike} ESCAPE '\\'
              OR COALESCE(e."summary", '') ILIKE ${searchLike} ESCAPE '\\'
              OR e."slug"::text ILIKE ${searchLike} ESCAPE '\\'
            )
            AND (
              ${categoryFilter}::uuid IS NULL
              OR EXISTS (
                SELECT 1 FROM "event_category_links" ecl
                WHERE ecl."tenant_id" = e."tenant_id"
                  AND ecl."event_id" = e."id"
                  AND ecl."category_id" = ${categoryFilter}::uuid
              )
            )
        `;
        const totalCount = Number(countRows[0]?.total ?? 0);

        const rows = await tx.$queryRaw<RawEventRow[]>`
          SELECT
            e."id", e."tenant_id", e."workspace_id", e."venue_id", e."registration_form_id",
            e."slug"::text AS "slug", e."title", e."subtitle", e."event_type", e."summary",
            e."description_html", e."tags", e."event_format", e."status", e."registration_status",
            e."visibility", e."start_at", e."end_at", e."timezone", e."capacity",
            e."reg_open_at", e."reg_close_at", e."virtual_join_url", e."banner_file_id",
            e."branding_jsonb", e."organizer_meta_jsonb", e."location_details_jsonb",
            e."published_at", e."archived_at", e."lock_version", e."created_by_user_id",
            e."created_at", e."updated_at",
            COALESCE(
              (SELECT array_agg(ecl."category_id") FROM "event_category_links" ecl
               WHERE ecl."tenant_id" = e."tenant_id" AND ecl."event_id" = e."id"),
              '{}'::uuid[]
            ) AS "category_ids"
          FROM "events" e
          WHERE e."tenant_id" = ${ctx.tenantId}::uuid
            AND e."deleted_at" IS NULL
            AND (${includeArchived}::boolean = true OR e."status" <> 'ARCHIVED')
            AND (${statusFilter}::text IS NULL OR e."status" = ${statusFilter})
            AND (${regStatusFilter}::text IS NULL OR e."registration_status" = ${regStatusFilter})
            AND (${formatFilter}::text IS NULL OR e."event_format" = ${formatFilter})
            AND (${typeFilter}::text IS NULL OR e."event_type" = ${typeFilter})
            AND (${visibilityFilter}::text IS NULL OR e."visibility" = ${visibilityFilter})
            AND (
              ${searchLike}::text IS NULL
              OR e."title" ILIKE ${searchLike} ESCAPE '\\'
              OR COALESCE(e."summary", '') ILIKE ${searchLike} ESCAPE '\\'
              OR e."slug"::text ILIKE ${searchLike} ESCAPE '\\'
            )
            AND (
              ${categoryFilter}::uuid IS NULL
              OR EXISTS (
                SELECT 1 FROM "event_category_links" ecl
                WHERE ecl."tenant_id" = e."tenant_id"
                  AND ecl."event_id" = e."id"
                  AND ecl."category_id" = ${categoryFilter}::uuid
              )
            )
          ORDER BY
            CASE WHEN ${sortKey} = 'title' AND ${sortDir} = 'asc' THEN e."title" END ASC NULLS LAST,
            CASE WHEN ${sortKey} = 'title' AND ${sortDir} = 'desc' THEN e."title" END DESC NULLS LAST,
            CASE WHEN ${sortKey} = 'createdAt' AND ${sortDir} = 'asc' THEN e."created_at" END ASC NULLS LAST,
            CASE WHEN ${sortKey} = 'createdAt' AND ${sortDir} = 'desc' THEN e."created_at" END DESC NULLS LAST,
            CASE WHEN ${sortKey} = 'startAt' AND ${sortDir} = 'asc' THEN e."start_at" END ASC NULLS LAST,
            CASE WHEN ${sortKey} = 'startAt' AND ${sortDir} = 'desc' THEN e."start_at" END DESC NULLS LAST,
            e."created_at" DESC
          LIMIT ${limit}
          OFFSET ${offset}
        `;

        return {
          events: rows.map(mapEventRow),
          totalCount,
          limit,
          offset,
          hasMore: offset + rows.length < totalCount,
        };
      });
    },

    async getEventById(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) {
        throw new NotFoundError('Event not found.');
      }
      const row = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), (tx) =>
        fetchEventRow(tx, ctx.tenantId, eventId)
      );
      if (!row) {
        throw new NotFoundError('Event not found.');
      }
      return mapEventRow(row);
    },

    async createEvent(ctx, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'create' }, logger);
      ensureConfigured();

      const slug = input.slug ? normalizeEventSlug(input.slug) : suggestEventSlug(input.title);
      if (!isValidEventSlug(slug)) {
        throw new ValidationError([
          {
            field: 'slug',
            rule: 'INVALID_SLUG',
            message: 'Event slug must be 3–63 lowercase letters, numbers, or hyphens and cannot use a reserved name.',
          },
        ]);
      }

      const eventId = generateUuidV7();
      const settingsId = generateUuidV7();
      const historyId = generateUuidV7();
      const now = new Date();
      const startAt = new Date(input.startAt);
      const endAt = new Date(input.endAt);
      const regOpenAt = input.regOpenAt ? new Date(input.regOpenAt) : null;
      const regCloseAt = input.regCloseAt ? new Date(input.regCloseAt) : null;
      const descriptionHtml = input.descriptionHtml ? sanitizeEventHtml(input.descriptionHtml) : null;
      const tags = Array.from(new Set((input.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean)));
      const categoryIds = Array.from(new Set(input.categoryIds ?? []));

      const referencedFiles: string[] = [];
      if (input.bannerFileId) referencedFiles.push(input.bannerFileId);
      if (input.branding?.logoFileId) referencedFiles.push(input.branding.logoFileId);
      if (input.branding?.galleryFileIds) referencedFiles.push(...input.branding.galleryFileIds);

      try {
        const created = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const workspaceId = await resolveDefaultWorkspaceId(tx, ctx);

          if (input.venueId) {
            const venueRows = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "venues"
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${input.venueId}::uuid
              LIMIT 1
            `;
            if (venueRows.length === 0) {
              throw new NotFoundError('Referenced venue was not found in this organization.');
            }
          }

          if (categoryIds.length > 0) {
            const catRows = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "event_categories"
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ANY(${categoryIds}::uuid[])
            `;
            if (catRows.length !== categoryIds.length) {
              throw new NotFoundError('One or more referenced event categories were not found in this organization.');
            }
          }

          await assertOwnedFileIds(tx, ctx.tenantId, referencedFiles);

          await tx.$executeRaw`
            INSERT INTO "events" (
              "id", "tenant_id", "workspace_id", "venue_id", "slug", "title", "subtitle",
              "event_type", "summary", "description_html", "tags", "event_format",
              "status", "registration_status", "visibility", "start_at", "end_at", "timezone",
              "capacity", "reg_open_at", "reg_close_at", "virtual_join_url", "banner_file_id",
              "branding_jsonb", "organizer_meta_jsonb", "location_details_jsonb",
              "lock_version", "created_by_user_id", "created_at", "updated_at"
            ) VALUES (
              ${eventId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid, ${input.venueId ?? null}::uuid,
              ${slug}::citext, ${input.title}, ${input.subtitle ?? null},
              ${input.eventType}, ${input.summary}, ${descriptionHtml}, ${tags}::text[], ${input.eventFormat},
              'DRAFT', ${input.registrationStatus}, ${input.visibility}, ${startAt}, ${endAt}, ${input.timezone},
              ${input.capacity ?? null}, ${regOpenAt}, ${regCloseAt}, ${input.virtualJoinUrl ?? null},
              ${input.bannerFileId ?? null}::uuid,
              ${JSON.stringify(input.branding ?? {})}::jsonb,
              ${JSON.stringify(input.organizerMeta ?? {})}::jsonb,
              ${JSON.stringify(input.locationDetails ?? {})}::jsonb,
              1, ${ctx.userId}::uuid, ${now}, ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "event_settings" (
              "id", "tenant_id", "workspace_id", "event_id", "updated_at"
            ) VALUES (
              ${settingsId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid, ${eventId}::uuid, ${now}
            )
          `;

          for (const catId of categoryIds) {
            await tx.$executeRaw`
              INSERT INTO "event_category_links" ("event_id", "category_id", "tenant_id", "workspace_id")
              VALUES (${eventId}::uuid, ${catId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid)
              ON CONFLICT ("event_id", "category_id") DO NOTHING
            `;
          }

          await tx.$executeRaw`
            INSERT INTO "event_status_history" (
              "id", "tenant_id", "workspace_id", "event_id", "actor_user_id",
              "from_status", "to_status", "reason", "checklist_snapshot_jsonb", "occurred_at"
            ) VALUES (
              ${historyId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid, ${eventId}::uuid,
              ${ctx.userId}::uuid, NULL, 'DRAFT', 'Initial event creation', '{}'::jsonb, ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              ${EVENT_AUDIT_ACTIONS.EVENT_CREATED}, 'EVENT', ${eventId}::uuid,
              ${JSON.stringify({ slug, title: input.title, eventType: input.eventType, eventFormat: input.eventFormat })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;

          const row = await fetchEventRow(tx, ctx.tenantId, eventId);
          return mapEventRow(row!);
        });
        return created;
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async updateEvent(ctx, eventId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) {
        throw new NotFoundError('Event not found.');
      }

      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const existing = await fetchEventRow(tx, ctx.tenantId, eventId);
          if (!existing) {
            throw new NotFoundError('Event not found.');
          }
          if (patch.expectedLockVersion !== undefined && Number(existing.lock_version) !== patch.expectedLockVersion) {
            throw new ConflictError('Event was modified by another user. Refresh and retry your update.');
          }

          const nextStart = patch.startAt ? new Date(patch.startAt) : new Date(existing.start_at);
          const nextEnd = patch.endAt ? new Date(patch.endAt) : new Date(existing.end_at);
          if (!(nextEnd.getTime() > nextStart.getTime())) {
            throw new ValidationError([
              { field: 'endAt', rule: 'INVALID_RANGE', message: 'End date and time must be strictly after start date and time.' },
            ]);
          }

          const nextRegOpen =
            patch.regOpenAt !== undefined
              ? patch.regOpenAt
                ? new Date(patch.regOpenAt)
                : null
              : existing.reg_open_at
                ? new Date(existing.reg_open_at)
                : null;
          const nextRegClose =
            patch.regCloseAt !== undefined
              ? patch.regCloseAt
                ? new Date(patch.regCloseAt)
                : null
              : existing.reg_close_at
                ? new Date(existing.reg_close_at)
                : null;
          if (nextRegOpen && nextRegClose && !(nextRegClose.getTime() > nextRegOpen.getTime())) {
            throw new ValidationError([
              { field: 'regCloseAt', rule: 'INVALID_RANGE', message: 'Registration close date must be after registration open date.' },
            ]);
          }

          let nextSlug = String(existing.slug);
          if (patch.slug !== undefined) {
            nextSlug = normalizeEventSlug(patch.slug);
            if (!isValidEventSlug(nextSlug)) {
              throw new ValidationError([
                { field: 'slug', rule: 'INVALID_SLUG', message: 'Invalid or reserved event slug.' },
              ]);
            }
          }

          const nextVenueId = patch.venueId !== undefined ? patch.venueId : existing.venue_id;
          if (patch.venueId) {
            const venueRows = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "venues"
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${patch.venueId}::uuid
              LIMIT 1
            `;
            if (venueRows.length === 0) {
              throw new NotFoundError('Referenced venue was not found in this organization.');
            }
          }

          const referencedFiles: string[] = [];
          if (patch.bannerFileId) referencedFiles.push(patch.bannerFileId);
          if (patch.branding?.logoFileId) referencedFiles.push(patch.branding.logoFileId);
          if (patch.branding?.galleryFileIds) referencedFiles.push(...patch.branding.galleryFileIds);
          await assertOwnedFileIds(tx, ctx.tenantId, referencedFiles);

          const nextDescription =
            patch.descriptionHtml !== undefined
              ? patch.descriptionHtml
                ? sanitizeEventHtml(patch.descriptionHtml)
                : null
              : existing.description_html;
          const nextTags =
            patch.tags !== undefined
              ? Array.from(new Set(patch.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)))
              : existing.tags ?? [];
          const nextBranding =
            patch.branding !== undefined
              ? { ...(existing.branding_jsonb ?? {}), ...patch.branding }
              : existing.branding_jsonb ?? {};
          const nextOrganizerMeta =
            patch.organizerMeta !== undefined
              ? { ...(existing.organizer_meta_jsonb ?? {}), ...patch.organizerMeta }
              : existing.organizer_meta_jsonb ?? {};
          const nextLocationDetails =
            patch.locationDetails !== undefined
              ? { ...(existing.location_details_jsonb ?? {}), ...patch.locationDetails }
              : existing.location_details_jsonb ?? {};

          const now = new Date();
          await tx.$executeRaw`
            UPDATE "events"
            SET
              "slug" = ${nextSlug}::citext,
              "title" = ${patch.title ?? existing.title},
              "subtitle" = ${patch.subtitle !== undefined ? patch.subtitle : existing.subtitle},
              "event_type" = ${patch.eventType ?? existing.event_type},
              "summary" = ${patch.summary ?? existing.summary},
              "description_html" = ${nextDescription},
              "tags" = ${nextTags}::text[],
              "event_format" = ${patch.eventFormat ?? existing.event_format},
              "registration_status" = ${patch.registrationStatus ?? existing.registration_status},
              "visibility" = ${patch.visibility ?? existing.visibility},
              "start_at" = ${nextStart},
              "end_at" = ${nextEnd},
              "timezone" = ${patch.timezone ?? existing.timezone},
              "capacity" = ${patch.capacity !== undefined ? patch.capacity : existing.capacity},
              "reg_open_at" = ${nextRegOpen},
              "reg_close_at" = ${nextRegClose},
              "venue_id" = ${nextVenueId}::uuid,
              "virtual_join_url" = ${patch.virtualJoinUrl !== undefined ? patch.virtualJoinUrl : existing.virtual_join_url},
              "banner_file_id" = ${patch.bannerFileId !== undefined ? patch.bannerFileId : existing.banner_file_id}::uuid,
              "branding_jsonb" = ${JSON.stringify(nextBranding)}::jsonb,
              "organizer_meta_jsonb" = ${JSON.stringify(nextOrganizerMeta)}::jsonb,
              "location_details_jsonb" = ${JSON.stringify(nextLocationDetails)}::jsonb,
              "lock_version" = "lock_version" + 1,
              "updated_at" = ${now}
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
          `;

          if (patch.categoryIds !== undefined) {
            const uniqueCats = Array.from(new Set(patch.categoryIds));
            if (uniqueCats.length > 0) {
              const catRows = await tx.$queryRaw<Array<{ id: string }>>`
                SELECT "id" FROM "event_categories"
                WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ANY(${uniqueCats}::uuid[])
              `;
              if (catRows.length !== uniqueCats.length) {
                throw new NotFoundError('One or more referenced event categories were not found in this organization.');
              }
            }
            await tx.$executeRaw`
              DELETE FROM "event_category_links"
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid
            `;
            for (const catId of uniqueCats) {
              await tx.$executeRaw`
                INSERT INTO "event_category_links" ("event_id", "category_id", "tenant_id", "workspace_id")
                VALUES (${eventId}::uuid, ${catId}::uuid, ${ctx.tenantId}::uuid, ${existing.workspace_id}::uuid)
              `;
            }
          }

          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              ${EVENT_AUDIT_ACTIONS.EVENT_UPDATED}, 'EVENT', ${eventId}::uuid,
              ${JSON.stringify({ updatedFields: Object.keys(patch) })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;

          const updated = await fetchEventRow(tx, ctx.tenantId, eventId);
          return mapEventRow(updated!);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async archiveEvent(ctx, eventId, reason, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'archive' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const existing = await fetchEventRow(tx, ctx.tenantId, eventId);
        if (!existing) throw new NotFoundError('Event not found.');
        if (existing.status === 'ARCHIVED') {
          throw new ConflictError('Event is already archived.');
        }
        const now = new Date();
        await tx.$executeRaw`
          UPDATE "events"
          SET "status" = 'ARCHIVED',
              "registration_status" = 'CLOSED',
              "archived_at" = ${now},
              "lock_version" = "lock_version" + 1,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "event_status_history" (
            "id", "tenant_id", "workspace_id", "event_id", "actor_user_id",
            "from_status", "to_status", "reason", "checklist_snapshot_jsonb", "occurred_at"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${existing.workspace_id}::uuid,
            ${eventId}::uuid, ${ctx.userId}::uuid, ${existing.status}, 'ARCHIVED',
            ${reason}, '{}'::jsonb, ${now}
          )
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${EVENT_AUDIT_ACTIONS.EVENT_ARCHIVED}, 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ fromStatus: existing.status, reason })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return mapEventRow((await fetchEventRow(tx, ctx.tenantId, eventId))!);
      });
    },

    async restoreEvent(ctx, eventId, reason, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const existing = await fetchEventRow(tx, ctx.tenantId, eventId);
        if (!existing) throw new NotFoundError('Event not found.');
        if (existing.status !== 'ARCHIVED') {
          throw new ConflictError('Only archived events can be restored to draft.');
        }
        const now = new Date();
        await tx.$executeRaw`
          UPDATE "events"
          SET "status" = 'DRAFT',
              "registration_status" = 'NOT_OPEN',
              "archived_at" = NULL,
              "lock_version" = "lock_version" + 1,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "event_status_history" (
            "id", "tenant_id", "workspace_id", "event_id", "actor_user_id",
            "from_status", "to_status", "reason", "checklist_snapshot_jsonb", "occurred_at"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${existing.workspace_id}::uuid,
            ${eventId}::uuid, ${ctx.userId}::uuid, 'ARCHIVED', 'DRAFT',
            ${reason}, '{}'::jsonb, ${now}
          )
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${EVENT_AUDIT_ACTIONS.EVENT_RESTORED}, 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ reason })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return mapEventRow((await fetchEventRow(tx, ctx.tenantId, eventId))!);
      });
    },

    async deleteEvent(ctx, eventId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'delete' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const existing = await fetchEventRow(tx, ctx.tenantId, eventId);
        if (!existing) throw new NotFoundError('Event not found.');
        if (existing.status !== 'DRAFT' && existing.status !== 'ARCHIVED') {
          throw new ConflictError(
            'Active or published events cannot be deleted directly. Archive or cancel the event first.'
          );
        }
        const now = new Date();
        await tx.$executeRaw`
          UPDATE "events"
          SET "deleted_at" = ${now}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${EVENT_AUDIT_ACTIONS.EVENT_DELETED}, 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ slug: String(existing.slug), status: existing.status })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { deleted: true as const, eventId };
      });
    },

    async uploadMedia(ctx, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();

      const declaredMime = input.contentType.trim().toLowerCase();
      if (!EVENT_MEDIA_ALLOWED_MIMES.has(declaredMime)) {
        throw new UnsupportedFileError(
          `Unsupported event image type '${declaredMime}'. Allowed: image/png, image/jpeg, image/webp.`
        );
      }

      const cleanBase64 = input.dataBase64.replace(/^data:[^;]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > EVENT_MEDIA_MAX_BYTES) {
        throw new BadRequestError(
          `Event image size must be between 1 byte and ${EVENT_MEDIA_MAX_BYTES / (1024 * 1024)} MB.`
        );
      }

      const detectedMime = detectImageMimeFromMagicBytes(buffer);
      if (!detectedMime || detectedMime !== declaredMime) {
        throw new UnsupportedFileError(
          'Uploaded file content does not match the declared image MIME type.'
        );
      }

      const stored = await storage.upload({
        tenantId: ctx.tenantId,
        module: 'events',
        visibility: 'private',
        originalFilename: input.filename,
        contentType: detectedMime,
        data: buffer,
      });

      const fileId = generateUuidV7();
      const now = new Date();

      await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const workspaceId = await resolveDefaultWorkspaceId(tx, ctx);
        if (input.eventId) {
          const ev = await fetchEventRow(tx, ctx.tenantId, input.eventId);
          if (!ev) throw new NotFoundError('Target event was not found in this organization.');
        }

        await tx.$executeRaw`
          INSERT INTO "file_objects" (
            "id", "tenant_id", "workspace_id", "owner_entity_type", "owner_entity_id",
            "bucket", "object_key", "original_filename", "declared_mime", "detected_mime",
            "byte_size", "sha256_checksum", "scan_status", "uploaded_by_user_id", "created_at"
          ) VALUES (
            ${fileId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid,
            ${`EVENT_${input.kind}`}, ${input.eventId ?? null}::uuid,
            'PRIVATE', ${stored.objectKey}, ${stored.originalFilename},
            ${declaredMime}, ${detectedMime}, ${BigInt(stored.sizeBytes)},
            ${stored.sha256}, 'CLEAN', ${ctx.userId}::uuid, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${EVENT_AUDIT_ACTIONS.EVENT_MEDIA_UPLOADED}, 'FILE_OBJECT', ${fileId}::uuid,
            ${JSON.stringify({ kind: input.kind, mime: detectedMime, sizeBytes: stored.sizeBytes })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
      });

      return {
        fileId,
        objectKey: stored.objectKey,
        originalFilename: stored.originalFilename,
        contentType: detectedMime,
        byteSize: stored.sizeBytes,
        sha256: stored.sha256,
        downloadPath: `/api/v1/tenants/current/events/media/${fileId}`,
      };
    },

    async downloadMedia(ctx, fileId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(fileId)) throw new NotFoundError('Media file not found.');
      const record = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{ object_key: string; detected_mime: string | null; declared_mime: string; original_filename: string }>
        >`
          SELECT "object_key", "detected_mime", "declared_mime", "original_filename"
          FROM "file_objects"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${fileId}::uuid
          LIMIT 1
        `;
        return rows[0] ?? null;
      });
      if (!record) throw new NotFoundError('Media file not found.');
      const downloaded = await storage.download(ctx.tenantId, record.object_key);
      return {
        contentType: record.detected_mime ?? record.declared_mime,
        filename: record.original_filename,
        data: downloaded.data,
      };
    },
  };
}
