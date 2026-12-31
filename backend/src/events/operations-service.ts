import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import {
  BadRequestError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from '../tenancy/authorization.ts';
import { toDbTenantContext, type TrustedTenantContext } from '../tenancy/context.ts';
import { normalizeEventSlug } from './constants.ts';

export type OperationalAlertSeverity = 'HIGH' | 'MEDIUM' | 'LOW';

export interface EventOperationalAlert {
  readonly id: string;
  readonly eventId: string;
  readonly eventTitle: string;
  readonly code:
    | 'MISSING_MEDIA'
    | 'INCOMPLETE_INFO'
    | 'REGISTRATION_NOT_CONFIGURED'
    | 'APPROACHING_START'
    | 'REGISTRATION_CLOSING_SOON'
    | 'CAPACITY_REACHED'
    | 'SESSION_CAPACITY_EXCEEDS_ROOM';
  readonly severity: OperationalAlertSeverity;
  readonly message: string;
  readonly actionHref: string;
}

export interface EventActivityItem {
  readonly id: string;
  readonly occurredAt: Date;
  readonly action: string;
  readonly targetType: string;
  readonly targetId: string | null;
  readonly actorUserId: string | null;
  readonly actorName: string | null;
  readonly actorEmail: string | null;
  readonly metadata: Record<string, unknown> | null;
}

export interface EventDashboardOverview {
  readonly summary: {
    readonly totalEvents: number;
    readonly draftEvents: number;
    readonly scheduledEvents: number;
    readonly publishedEvents: number;
    readonly upcomingEvents: number;
    readonly ongoingEvents: number;
    readonly completedEvents: number;
    readonly cancelledEvents: number;
    readonly archivedEvents: number;
  };
  readonly distributions: {
    readonly byStatus: ReadonlyArray<{ readonly status: string; readonly count: number }>;
    readonly byFormat: ReadonlyArray<{ readonly format: string; readonly count: number }>;
  };
  readonly capacitySummary: {
    readonly configuredEvents: number;
    readonly totalConfiguredCapacity: number;
    readonly totalCommittedCapacity: number;
    readonly utilizationPct: number;
  };
  readonly alerts: readonly EventOperationalAlert[];
  readonly recentActivity: readonly EventActivityItem[];
}

export interface EventOperationsService {
  getDashboardOverview(ctx: TrustedTenantContext): Promise<EventDashboardOverview>;
  getEventActivityTimeline(
    ctx: TrustedTenantContext,
    eventId: string,
    opts?: { readonly limit?: number }
  ): Promise<readonly EventActivityItem[]>;
  getEventOperationalAlerts(
    ctx: TrustedTenantContext,
    eventId: string
  ): Promise<readonly EventOperationalAlert[]>;
  duplicateEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly id: string; readonly slug: string; readonly title: string }>;
  bulkArchiveEvents(
    ctx: TrustedTenantContext,
    eventIds: readonly string[],
    reason: string | undefined,
    meta: AuthRequestMeta
  ): Promise<{ readonly archivedCount: number; readonly eventIds: readonly string[] }>;
  bulkAssignCategory(
    ctx: TrustedTenantContext,
    eventIds: readonly string[],
    categoryId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly assignedCount: number; readonly categoryId: string }>;
  exportEventsCsv(ctx: TrustedTenantContext, eventIds?: readonly string[]): Promise<string>;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralize CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function computeAlertsForEventRows(
  rows: ReadonlyArray<{
    id: string;
    title: string;
    status: string;
    event_format: string;
    registration_status: string;
    summary: string | null;
    description_html: string | null;
    venue_id: string | null;
    banner_file_id: string | null;
    start_at: Date;
    reg_close_at: Date | null;
    capacity: number | null;
    reserved_capacity: number;
    occupied_capacity: number;
    reg_enabled: boolean | null;
    has_room_overflow: boolean;
  }>,
  now: Date
): EventOperationalAlert[] {
  const alerts: EventOperationalAlert[] = [];
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const twoDaysMs = 48 * 60 * 60 * 1000;

  for (const r of rows) {
    if (r.status === 'ARCHIVED' || r.status === 'CANCELLED' || r.status === 'COMPLETED') {
      continue;
    }

    if (
      (r.status === 'PUBLISHED' || r.status === 'SCHEDULED' || r.status === 'ONGOING') &&
      !r.banner_file_id
    ) {
      alerts.push({
        id: `${r.id}:MISSING_MEDIA`,
        eventId: r.id,
        eventTitle: r.title,
        code: 'MISSING_MEDIA',
        severity: 'LOW',
        message: 'Missing cover banner image for public presentation.',
        actionHref: `/events/${r.id}`,
      });
    }

    if (
      (r.status === 'DRAFT' || r.status === 'SCHEDULED') &&
      (!r.summary?.trim() ||
        !r.description_html?.trim() ||
        ((r.event_format === 'IN_PERSON' || r.event_format === 'HYBRID') && !r.venue_id))
    ) {
      alerts.push({
        id: `${r.id}:INCOMPLETE_INFO`,
        eventId: r.id,
        eventTitle: r.title,
        code: 'INCOMPLETE_INFO',
        severity: 'MEDIUM',
        message: 'Event profile is incomplete (summary, description, or venue missing).',
        actionHref: `/events/${r.id}`,
      });
    }

    if (
      (r.status === 'PUBLISHED' || r.status === 'SCHEDULED') &&
      (r.registration_status === 'NOT_OPEN' || r.reg_enabled === false)
    ) {
      alerts.push({
        id: `${r.id}:REGISTRATION_NOT_CONFIGURED`,
        eventId: r.id,
        eventTitle: r.title,
        code: 'REGISTRATION_NOT_CONFIGURED',
        severity: 'MEDIUM',
        message: 'Registration is not open or disabled for an active event.',
        actionHref: `/events/${r.id}/registration`,
      });
    }

    const startMs = new Date(r.start_at).getTime();
    if (
      (r.status === 'PUBLISHED' || r.status === 'SCHEDULED') &&
      startMs > now.getTime() &&
      startMs - now.getTime() <= sevenDaysMs
    ) {
      alerts.push({
        id: `${r.id}:APPROACHING_START`,
        eventId: r.id,
        eventTitle: r.title,
        code: 'APPROACHING_START',
        severity: 'LOW',
        message: 'Event starts within the next 7 days.',
        actionHref: `/events/${r.id}/publishing`,
      });
    }

    if (r.reg_close_at) {
      const closeMs = new Date(r.reg_close_at).getTime();
      if (closeMs > now.getTime() && closeMs - now.getTime() <= twoDaysMs) {
        alerts.push({
          id: `${r.id}:REGISTRATION_CLOSING_SOON`,
          eventId: r.id,
          eventTitle: r.title,
          code: 'REGISTRATION_CLOSING_SOON',
          severity: 'MEDIUM',
          message: 'Registration window closes within 48 hours.',
          actionHref: `/events/${r.id}/registration`,
        });
      }
    }

    const committed = Number(r.reserved_capacity) + Number(r.occupied_capacity);
    if (r.capacity !== null && r.capacity > 0 && committed >= r.capacity) {
      alerts.push({
        id: `${r.id}:CAPACITY_REACHED`,
        eventId: r.id,
        eventTitle: r.title,
        code: 'CAPACITY_REACHED',
        severity: 'HIGH',
        message: 'Event capacity is 100% allocated.',
        actionHref: `/events/${r.id}/capacity`,
      });
    }

    if (r.has_room_overflow) {
      alerts.push({
        id: `${r.id}:SESSION_CAPACITY_EXCEEDS_ROOM`,
        eventId: r.id,
        eventTitle: r.title,
        code: 'SESSION_CAPACITY_EXCEEDS_ROOM',
        severity: 'HIGH',
        message: 'One or more sessions exceed assigned venue room capacity.',
        actionHref: `/events/${r.id}/schedule`,
      });
    }
  }

  return alerts;
}

export function createEventOperationsService(deps: {
  readonly prisma: PrismaDatabaseClient;
  readonly logger: Logger;
}): EventOperationsService {
  const { prisma, logger } = deps;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError('Database is not configured.');
    }
  }

  return {
    async getDashboardOverview(ctx) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const aggRows = await tx.$queryRaw<
          Array<{
            total_events: number;
            draft_events: number;
            scheduled_events: number;
            published_events: number;
            upcoming_events: number;
            ongoing_events: number;
            completed_events: number;
            cancelled_events: number;
            archived_events: number;
            configured_cap_events: number;
            total_configured_cap: bigint;
            total_committed_cap: bigint;
          }>
        >`
          SELECT
            COUNT(*)::int AS "total_events",
            COUNT(*) FILTER (WHERE "status" = 'DRAFT')::int AS "draft_events",
            COUNT(*) FILTER (WHERE "status" = 'SCHEDULED')::int AS "scheduled_events",
            COUNT(*) FILTER (WHERE "status" = 'PUBLISHED')::int AS "published_events",
            COUNT(*) FILTER (
              WHERE "end_at" >= ${now}
                AND "status" NOT IN ('CANCELLED', 'ARCHIVED', 'COMPLETED')
            )::int AS "upcoming_events",
            COUNT(*) FILTER (WHERE "status" = 'ONGOING')::int AS "ongoing_events",
            COUNT(*) FILTER (WHERE "status" = 'COMPLETED')::int AS "completed_events",
            COUNT(*) FILTER (WHERE "status" = 'CANCELLED')::int AS "cancelled_events",
            COUNT(*) FILTER (WHERE "status" = 'ARCHIVED')::int AS "archived_events",
            COUNT(*) FILTER (WHERE "capacity" IS NOT NULL AND "status" <> 'ARCHIVED')::int AS "configured_cap_events",
            COALESCE(SUM("capacity") FILTER (WHERE "capacity" IS NOT NULL AND "status" <> 'ARCHIVED'), 0)::bigint AS "total_configured_cap",
            COALESCE(SUM("reserved_capacity" + "occupied_capacity") FILTER (WHERE "capacity" IS NOT NULL AND "status" <> 'ARCHIVED'), 0)::bigint AS "total_committed_cap"
          FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "deleted_at" IS NULL
        `;
        const agg = aggRows[0];

        const statusRows = await tx.$queryRaw<Array<{ status: string; count: number }>>`
          SELECT "status", COUNT(*)::int AS "count"
          FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "deleted_at" IS NULL
          GROUP BY "status"
          ORDER BY "count" DESC
        `;

        const formatRows = await tx.$queryRaw<Array<{ format: string; count: number }>>`
          SELECT "event_format" AS "format", COUNT(*)::int AS "count"
          FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "deleted_at" IS NULL
          GROUP BY "event_format"
          ORDER BY "count" DESC
        `;

        const alertCandidateRows = await tx.$queryRaw<
          Array<{
            id: string;
            title: string;
            status: string;
            event_format: string;
            registration_status: string;
            summary: string | null;
            description_html: string | null;
            venue_id: string | null;
            banner_file_id: string | null;
            start_at: Date;
            reg_close_at: Date | null;
            capacity: number | null;
            reserved_capacity: number;
            occupied_capacity: number;
            reg_enabled: boolean | null;
            has_room_overflow: boolean;
          }>
        >`
          SELECT
            e."id", e."title", e."status", e."event_format", e."registration_status",
            e."summary", e."description_html", e."venue_id", e."banner_file_id",
            e."start_at", e."reg_close_at", e."capacity", e."reserved_capacity", e."occupied_capacity",
            (es."registration_config_jsonb"->>'enabled')::boolean AS "reg_enabled",
            EXISTS (
              SELECT 1
              FROM "event_sessions" s
              JOIN "venue_rooms" vr
                ON vr."tenant_id" = s."tenant_id" AND vr."id" = s."room_id"
              WHERE s."tenant_id" = e."tenant_id"
                AND s."event_id" = e."id"
                AND s."capacity" IS NOT NULL
                AND vr."capacity" IS NOT NULL
                AND s."capacity" > vr."capacity"
            ) AS "has_room_overflow"
          FROM "events" e
          LEFT JOIN "event_settings" es
            ON es."tenant_id" = e."tenant_id" AND es."event_id" = e."id"
          WHERE e."tenant_id" = ${ctx.tenantId}::uuid
            AND e."deleted_at" IS NULL
            AND e."status" NOT IN ('ARCHIVED', 'CANCELLED', 'COMPLETED')
          ORDER BY e."start_at" ASC
          LIMIT 100
        `;

        const activityRows = await tx.$queryRaw<
          Array<{
            id: string;
            occurred_at: Date;
            action: string;
            target_type: string;
            target_id: string | null;
            actor_user_id: string | null;
            actor_name: string | null;
            actor_email: string | null;
            after_jsonb: Record<string, unknown> | null;
          }>
        >`
          SELECT
            l."id", l."occurred_at", l."action", l."target_type", l."target_id",
            l."actor_user_id", up."full_name" AS "actor_name", u."email_normalized"::text AS "actor_email",
            l."after_jsonb"
          FROM "org_audit_logs" l
          LEFT JOIN "users" u ON u."id" = l."actor_user_id"
          LEFT JOIN "user_profiles" up ON up."user_id" = u."id"
          WHERE l."tenant_id" = ${ctx.tenantId}::uuid
            AND l."action" LIKE 'EVENT_%'
          ORDER BY l."occurred_at" DESC
          LIMIT 20
        `;

        const totalConfigured = Number(agg?.total_configured_cap ?? 0);
        const totalCommitted = Number(agg?.total_committed_cap ?? 0);
        const utilizationPct =
          totalConfigured > 0
            ? Math.min(100, Math.round((totalCommitted / totalConfigured) * 100))
            : 0;

        return {
          summary: {
            totalEvents: Number(agg?.total_events ?? 0),
            draftEvents: Number(agg?.draft_events ?? 0),
            scheduledEvents: Number(agg?.scheduled_events ?? 0),
            publishedEvents: Number(agg?.published_events ?? 0),
            upcomingEvents: Number(agg?.upcoming_events ?? 0),
            ongoingEvents: Number(agg?.ongoing_events ?? 0),
            completedEvents: Number(agg?.completed_events ?? 0),
            cancelledEvents: Number(agg?.cancelled_events ?? 0),
            archivedEvents: Number(agg?.archived_events ?? 0),
          },
          distributions: {
            byStatus: statusRows.map((s) => ({ status: s.status, count: Number(s.count) })),
            byFormat: formatRows.map((f) => ({ format: f.format, count: Number(f.count) })),
          },
          capacitySummary: {
            configuredEvents: Number(agg?.configured_cap_events ?? 0),
            totalConfiguredCapacity: totalConfigured,
            totalCommittedCapacity: totalCommitted,
            utilizationPct,
          },
          alerts: computeAlertsForEventRows(alertCandidateRows, now).slice(0, 25),
          recentActivity: activityRows.map((a) => ({
            id: a.id,
            occurredAt: new Date(a.occurred_at),
            action: a.action,
            targetType: a.target_type,
            targetId: a.target_id,
            actorUserId: a.actor_user_id,
            actorName: a.actor_name,
            actorEmail: a.actor_email,
            metadata: a.after_jsonb,
          })),
        };
      });
    },

    async getEventActivityTimeline(ctx, eventId, opts = {}) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const limit = Math.min(100, Math.max(1, opts.limit ?? 50));
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const exists = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid AND "deleted_at" IS NULL
          LIMIT 1
        `;
        if (!exists[0]) throw new NotFoundError('Event not found.');

        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            occurred_at: Date;
            action: string;
            target_type: string;
            target_id: string | null;
            actor_user_id: string | null;
            actor_name: string | null;
            actor_email: string | null;
            after_jsonb: Record<string, unknown> | null;
          }>
        >`
          SELECT
            l."id", l."occurred_at", l."action", l."target_type", l."target_id",
            l."actor_user_id", up."full_name" AS "actor_name", u."email_normalized"::text AS "actor_email",
            l."after_jsonb"
          FROM "org_audit_logs" l
          LEFT JOIN "users" u ON u."id" = l."actor_user_id"
          LEFT JOIN "user_profiles" up ON up."user_id" = u."id"
          WHERE l."tenant_id" = ${ctx.tenantId}::uuid
            AND (
              l."target_id" = ${eventId}::uuid
              OR l."after_jsonb"->>'eventId' = ${eventId}
            )
          ORDER BY l."occurred_at" DESC
          LIMIT ${limit}::integer
        `;

        return rows.map((a) => ({
          id: a.id,
          occurredAt: new Date(a.occurred_at),
          action: a.action,
          targetType: a.target_type,
          targetId: a.target_id,
          actorUserId: a.actor_user_id,
          actorName: a.actor_name,
          actorEmail: a.actor_email,
          metadata: a.after_jsonb,
        }));
      });
    },

    async getEventOperationalAlerts(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            title: string;
            status: string;
            event_format: string;
            registration_status: string;
            summary: string | null;
            description_html: string | null;
            venue_id: string | null;
            banner_file_id: string | null;
            start_at: Date;
            reg_close_at: Date | null;
            capacity: number | null;
            reserved_capacity: number;
            occupied_capacity: number;
            reg_enabled: boolean | null;
            has_room_overflow: boolean;
          }>
        >`
          SELECT
            e."id", e."title", e."status", e."event_format", e."registration_status",
            e."summary", e."description_html", e."venue_id", e."banner_file_id",
            e."start_at", e."reg_close_at", e."capacity", e."reserved_capacity", e."occupied_capacity",
            (es."registration_config_jsonb"->>'enabled')::boolean AS "reg_enabled",
            EXISTS (
              SELECT 1
              FROM "event_sessions" s
              JOIN "venue_rooms" vr
                ON vr."tenant_id" = s."tenant_id" AND vr."id" = s."room_id"
              WHERE s."tenant_id" = e."tenant_id"
                AND s."event_id" = e."id"
                AND s."capacity" IS NOT NULL
                AND vr."capacity" IS NOT NULL
                AND s."capacity" > vr."capacity"
            ) AS "has_room_overflow"
          FROM "events" e
          LEFT JOIN "event_settings" es
            ON es."tenant_id" = e."tenant_id" AND es."event_id" = e."id"
          WHERE e."tenant_id" = ${ctx.tenantId}::uuid
            AND e."id" = ${eventId}::uuid
            AND e."deleted_at" IS NULL
          LIMIT 1
        `;
        if (!rows[0]) throw new NotFoundError('Event not found.');
        return computeAlertsForEventRows(rows, now);
      });
    },

    async duplicateEvent(ctx, eventId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'create' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const srcRows = await tx.$queryRaw<
          Array<{
            workspace_id: string;
            venue_id: string | null;
            registration_form_id: string | null;
            slug: string;
            title: string;
            subtitle: string | null;
            event_type: string;
            summary: string | null;
            description_html: string | null;
            tags: string[];
            event_format: string;
            visibility: string;
            start_at: Date;
            end_at: Date;
            timezone: string;
            capacity: number | null;
            virtual_join_url: string | null;
            branding_jsonb: Record<string, unknown>;
            organizer_meta_jsonb: Record<string, unknown>;
            location_details_jsonb: Record<string, unknown>;
          }>
        >`
          SELECT
            "workspace_id", "venue_id", "registration_form_id", "slug"::text AS "slug",
            "title", "subtitle", "event_type", "summary", "description_html", "tags",
            "event_format", "visibility", "start_at", "end_at", "timezone", "capacity",
            "virtual_join_url", "branding_jsonb", "organizer_meta_jsonb", "location_details_jsonb"
          FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "id" = ${eventId}::uuid
            AND "deleted_at" IS NULL
          LIMIT 1
        `;
        const src = srcRows[0];
        if (!src) throw new NotFoundError('Event not found.');

        const newId = generateUuidV7();
        const suffix = newId.slice(-6);
        const newSlug = normalizeEventSlug(`${src.slug.slice(0, 48)}-copy-${suffix}`);
        const newTitle = `Copy of ${src.title}`.slice(0, 200);

        await tx.$executeRaw`
          INSERT INTO "events" (
            "id", "tenant_id", "workspace_id", "venue_id", "registration_form_id",
            "slug", "title", "subtitle", "event_type", "summary", "description_html",
            "tags", "event_format", "status", "registration_status", "visibility",
            "start_at", "end_at", "timezone", "capacity", "reserved_capacity", "occupied_capacity",
            "virtual_join_url", "branding_jsonb", "organizer_meta_jsonb", "location_details_jsonb",
            "created_by_user_id", "created_at", "updated_at"
          ) VALUES (
            ${newId}::uuid, ${ctx.tenantId}::uuid, ${src.workspace_id}::uuid,
            ${src.venue_id}::uuid, ${src.registration_form_id}::uuid,
            ${newSlug}::citext, ${newTitle}, ${src.subtitle}, ${src.event_type},
            ${src.summary}, ${src.description_html}, ${src.tags}::text[],
            ${src.event_format}, 'DRAFT', 'NOT_OPEN', ${src.visibility},
            ${src.start_at}, ${src.end_at}, ${src.timezone}, ${src.capacity}, 0, 0,
            ${src.virtual_join_url}, ${JSON.stringify(src.branding_jsonb ?? {})}::jsonb,
            ${JSON.stringify(src.organizer_meta_jsonb ?? {})}::jsonb,
            ${JSON.stringify(src.location_details_jsonb ?? {})}::jsonb,
            ${ctx.userId}::uuid, ${now}, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "event_settings" (
            "id", "tenant_id", "workspace_id", "event_id",
            "allow_waitlist", "registration_config_jsonb", "public_page_config_jsonb", "updated_at"
          )
          SELECT
            ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${src.workspace_id}::uuid, ${newId}::uuid,
            COALESCE(es."allow_waitlist", true),
            COALESCE(es."registration_config_jsonb", '{}'::jsonb),
            COALESCE(es."public_page_config_jsonb", '{}'::jsonb),
            ${now}
          FROM (SELECT 1) AS dummy
          LEFT JOIN "event_settings" es
            ON es."tenant_id" = ${ctx.tenantId}::uuid AND es."event_id" = ${eventId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_DUPLICATED', 'EVENT', ${newId}::uuid,
            ${JSON.stringify({ sourceEventId: eventId, newSlug, newTitle })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return { id: newId, slug: newSlug, title: newTitle };
      });
    },

    async bulkArchiveEvents(ctx, eventIds, reason, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'archive' }, logger);
      ensureConfigured();
      const uniqueIds = Array.from(new Set(eventIds)).filter(isValidEntityUuid);
      if (uniqueIds.length === 0) {
        throw new ValidationError([
          { field: 'eventIds', rule: 'EMPTY', message: 'Provide at least one valid event ID.' },
        ]);
      }

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const updated = await tx.$queryRaw<Array<{ id: string }>>`
          UPDATE "events"
          SET "status" = 'ARCHIVED', "archived_at" = ${now}, "updated_at" = ${now}, "lock_version" = "lock_version" + 1
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "id" = ANY(${uniqueIds}::uuid[])
            AND "deleted_at" IS NULL
            AND "status" <> 'ARCHIVED'
          RETURNING "id"
        `;

        if (updated.length > 0) {
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'EVENT_BULK_ARCHIVED', 'EVENT', ${updated[0]!.id}::uuid,
              ${JSON.stringify({ eventIds: updated.map((r) => r.id), reason: reason ?? null })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;
        }

        return {
          archivedCount: updated.length,
          eventIds: updated.map((r) => r.id),
        };
      });
    },

    async bulkAssignCategory(ctx, eventIds, categoryId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      const uniqueIds = Array.from(new Set(eventIds)).filter(isValidEntityUuid);
      if (uniqueIds.length === 0 || !isValidEntityUuid(categoryId)) {
        throw new BadRequestError('Valid eventIds and categoryId are required.');
      }

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const catRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "event_categories"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${categoryId}::uuid
          LIMIT 1
        `;
        if (!catRows[0]) throw new NotFoundError('Event category not found in this organization.');

        const evRows = await tx.$queryRaw<Array<{ id: string; workspace_id: string }>>`
          SELECT "id", "workspace_id" FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "id" = ANY(${uniqueIds}::uuid[])
            AND "deleted_at" IS NULL
        `;

        for (const ev of evRows) {
          await tx.$executeRaw`
            INSERT INTO "event_category_links" ("event_id", "category_id", "tenant_id", "workspace_id")
            VALUES (${ev.id}::uuid, ${categoryId}::uuid, ${ctx.tenantId}::uuid, ${ev.workspace_id}::uuid)
            ON CONFLICT ("event_id", "category_id") DO NOTHING
          `;
        }

        if (evRows.length > 0) {
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'EVENT_BULK_CATEGORY_ASSIGNED', 'EVENT_CATEGORY', ${categoryId}::uuid,
              ${JSON.stringify({ eventIds: evRows.map((r) => r.id), categoryId })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;
        }

        return { assignedCount: evRows.length, categoryId };
      });
    },

    async exportEventsCsv(ctx, eventIds) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      const filterIds = eventIds ? eventIds.filter(isValidEntityUuid) : null;

      const rows = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        return tx.$queryRaw<
          Array<{
            id: string;
            title: string;
            slug: string;
            event_type: string;
            event_format: string;
            status: string;
            registration_status: string;
            visibility: string;
            start_at: Date;
            end_at: Date;
            timezone: string;
            capacity: number | null;
            reserved_capacity: number;
            occupied_capacity: number;
          }>
        >`
          SELECT
            "id", "title", "slug"::text AS "slug", "event_type", "event_format",
            "status", "registration_status", "visibility", "start_at", "end_at",
            "timezone", "capacity", "reserved_capacity", "occupied_capacity"
          FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "deleted_at" IS NULL
            AND (${filterIds && filterIds.length > 0 ? filterIds : null}::uuid[] IS NULL OR "id" = ANY(${filterIds ?? []}::uuid[]))
          ORDER BY "start_at" ASC
          LIMIT 1000
        `;
      });

      const header = [
        'ID',
        'Title',
        'Slug',
        'Type',
        'Format',
        'Status',
        'Registration Status',
        'Visibility',
        'Start At',
        'End At',
        'Timezone',
        'Capacity',
        'Committed',
      ].join(',');

      const lines = rows.map((r) =>
        [
          escapeCsvCell(r.id),
          escapeCsvCell(r.title),
          escapeCsvCell(r.slug),
          escapeCsvCell(r.event_type),
          escapeCsvCell(r.event_format),
          escapeCsvCell(r.status),
          escapeCsvCell(r.registration_status),
          escapeCsvCell(r.visibility),
          escapeCsvCell(new Date(r.start_at).toISOString()),
          escapeCsvCell(new Date(r.end_at).toISOString()),
          escapeCsvCell(r.timezone),
          escapeCsvCell(r.capacity ?? 'UNLIMITED'),
          escapeCsvCell(Number(r.reserved_capacity) + Number(r.occupied_capacity)),
        ].join(',')
      );

      return [header, ...lines].join('\n');
    },
  };
}
