import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from '../tenancy/authorization.ts';
import { toDbTenantContext, type TrustedTenantContext } from '../tenancy/context.ts';
import {
  encryptVirtualAccessSecret,
  formatInstantInTimezone,
  getDateKeyInTimezone,
  getEventCalendarDays,
  type EventCalendarDay,
} from './timezone.ts';

export interface EventSessionRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly workspaceId: string;
  readonly eventId: string;
  readonly trackId: string | null;
  readonly venueId: string | null;
  readonly roomId: string | null;
  readonly roomName: string | null;
  readonly title: string;
  readonly description: string | null;
  readonly sessionType: string;
  readonly status: 'DRAFT' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  readonly sortOrder: number;
  readonly virtualUrl: string | null;
  readonly hasPrivateVirtualAccess: boolean;
  readonly startAt: Date;
  readonly endAt: Date;
  readonly dateKey: string;
  readonly formattedStart: string;
  readonly formattedEnd: string;
  readonly capacity: number | null;
  readonly registrationRequired: boolean;
  readonly allowWaitlist: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface SessionConflictInfo {
  readonly sessionId: string;
  readonly title: string;
  readonly roomId: string;
  readonly startAt: string;
  readonly endAt: string;
}

export interface EventScheduleOverview {
  readonly eventId: string;
  readonly timezone: string;
  readonly startAt: Date;
  readonly endAt: Date;
  readonly isMultiDay: boolean;
  readonly days: readonly (EventCalendarDay & { readonly sessions: readonly EventSessionRecord[] })[];
  readonly totalSessions: number;
}

export interface CreateSessionInput {
  readonly title: string;
  readonly description?: string | null;
  readonly sessionType?: string;
  readonly status?: 'DRAFT' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  readonly sortOrder?: number;
  readonly trackId?: string | null;
  readonly venueId?: string | null;
  readonly roomId?: string | null;
  readonly roomName?: string | null;
  readonly virtualUrl?: string | null;
  readonly privateAccessSecret?: string | null;
  readonly startAt: string;
  readonly endAt: string;
  readonly capacity?: number | null;
  readonly registrationRequired?: boolean;
  readonly allowWaitlist?: boolean;
  readonly allowConflictOverride?: boolean;
}

export interface UpdateSessionInput {
  readonly title?: string;
  readonly description?: string | null;
  readonly sessionType?: string;
  readonly status?: 'DRAFT' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  readonly sortOrder?: number;
  readonly trackId?: string | null;
  readonly venueId?: string | null;
  readonly roomId?: string | null;
  readonly roomName?: string | null;
  readonly virtualUrl?: string | null;
  readonly privateAccessSecret?: string | null;
  readonly startAt?: string;
  readonly endAt?: string;
  readonly capacity?: number | null;
  readonly registrationRequired?: boolean;
  readonly allowWaitlist?: boolean;
  readonly allowConflictOverride?: boolean;
}

interface RawSessionRow {
  id: string;
  tenant_id: string;
  workspace_id: string;
  event_id: string;
  track_id: string | null;
  venue_id: string | null;
  room_id: string | null;
  room_name: string | null;
  resolved_room_name: string | null;
  title: string;
  description: string | null;
  session_type: string;
  status: string;
  sort_order: number;
  virtual_url: string | null;
  virtual_access_secret_encrypted: string | null;
  start_at: Date;
  end_at: Date;
  capacity: number | null;
  registration_required: boolean;
  allow_waitlist: boolean;
  created_at: Date;
  updated_at: Date;
}

function mapSessionRow(row: RawSessionRow, eventTimezone: string): EventSessionRecord {
  const startAt = new Date(row.start_at);
  const endAt = new Date(row.end_at);
  return {
    id: row.id,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    eventId: row.event_id,
    trackId: row.track_id,
    venueId: row.venue_id,
    roomId: row.room_id,
    roomName: row.resolved_room_name ?? row.room_name,
    title: row.title,
    description: row.description,
    sessionType: row.session_type,
    status: row.status as EventSessionRecord['status'],
    sortOrder: Number(row.sort_order),
    virtualUrl: row.virtual_url,
    hasPrivateVirtualAccess: Boolean(row.virtual_access_secret_encrypted),
    startAt,
    endAt,
    dateKey: getDateKeyInTimezone(startAt, eventTimezone),
    formattedStart: formatInstantInTimezone(startAt, eventTimezone),
    formattedEnd: formatInstantInTimezone(endAt, eventTimezone),
    capacity: row.capacity !== null ? Number(row.capacity) : null,
    registrationRequired: Boolean(row.registration_required),
    allowWaitlist: Boolean(row.allow_waitlist),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export interface EventSessionService {
  getSchedule(ctx: TrustedTenantContext, eventId: string): Promise<EventScheduleOverview>;
  listSessions(
    ctx: TrustedTenantContext,
    eventId: string,
    opts?: { readonly roomId?: string; readonly trackId?: string; readonly dateKey?: string }
  ): Promise<readonly EventSessionRecord[]>;
  createSession(
    ctx: TrustedTenantContext,
    eventId: string,
    input: CreateSessionInput,
    meta: AuthRequestMeta
  ): Promise<EventSessionRecord>;
  updateSession(
    ctx: TrustedTenantContext,
    eventId: string,
    sessionId: string,
    patch: UpdateSessionInput,
    meta: AuthRequestMeta
  ): Promise<EventSessionRecord>;
  deleteSession(
    ctx: TrustedTenantContext,
    eventId: string,
    sessionId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly deleted: true; readonly sessionId: string }>;
}

export function createEventSessionService(params: {
  prisma: PrismaDatabaseClient;
  logger: Logger;
  encryptionSeed?: string;
}): EventSessionService {
  const { prisma, logger, encryptionSeed = process.env.MFA_ENCRYPTION_KEY ?? 'dev-virtual-venue-seed' } = params;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError('Session service is unavailable because PostgreSQL is not configured.', 30);
    }
  }

  async function loadEventBounds(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    eventId: string
  ) {
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        workspace_id: string;
        venue_id: string | null;
        start_at: Date;
        end_at: Date;
        timezone: string;
      }>
    >`
      SELECT "id", "workspace_id", "venue_id", "start_at", "end_at", "timezone"
      FROM "events"
      WHERE "tenant_id" = ${tenantId}::uuid AND "id" = ${eventId}::uuid AND "deleted_at" IS NULL
      LIMIT 1
    `;
    if (!rows[0]) throw new NotFoundError('Event not found.');
    return rows[0];
  }

  async function validateSessionPlacement(params: {
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0];
    tenantId: string;
    eventId: string;
    eventStart: Date;
    eventEnd: Date;
    startAt: Date;
    endAt: Date;
    venueId: string | null;
    roomId: string | null;
    trackId: string | null;
    capacity: number | null;
    status: string;
    excludeSessionId?: string;
    allowConflictOverride?: boolean;
  }): Promise<{ resolvedRoomName: string | null }> {
    const {
      tx,
      tenantId,
      eventId,
      eventStart,
      eventEnd,
      startAt,
      endAt,
      venueId,
      roomId,
      trackId,
      capacity,
      status,
      excludeSessionId,
      allowConflictOverride,
    } = params;

    if (!(endAt.getTime() > startAt.getTime())) {
      throw new ValidationError([
        { field: 'endAt', rule: 'INVALID_RANGE', message: 'Session end time must be after start time.' },
      ]);
    }
    if (startAt.getTime() < eventStart.getTime() || endAt.getTime() > eventEnd.getTime()) {
      throw new ValidationError([
        {
          field: 'startAt',
          rule: 'OUTSIDE_EVENT_WINDOW',
          message: 'Session must fall within the parent event start and end timestamps.',
        },
      ]);
    }

    if (trackId) {
      const tracks = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "event_tracks"
        WHERE "tenant_id" = ${tenantId}::uuid AND "event_id" = ${eventId}::uuid AND "id" = ${trackId}::uuid
        LIMIT 1
      `;
      if (tracks.length === 0) {
        throw new NotFoundError('Referenced event track was not found for this event.');
      }
    }

    if (venueId) {
      const venues = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "venues"
        WHERE "tenant_id" = ${tenantId}::uuid AND "id" = ${venueId}::uuid
        LIMIT 1
      `;
      if (venues.length === 0) {
        throw new NotFoundError('Referenced venue was not found in this organization.');
      }
    }

    let resolvedRoomName: string | null = null;
    if (roomId) {
      const rooms = await tx.$queryRaw<
        Array<{ id: string; venue_id: string; name: string; capacity: number | null; status: string }>
      >`
        SELECT "id", "venue_id", "name", "capacity", "status"
        FROM "venue_rooms"
        WHERE "tenant_id" = ${tenantId}::uuid AND "id" = ${roomId}::uuid
        LIMIT 1
      `;
      const room = rooms[0];
      if (!room) {
        throw new NotFoundError('Referenced venue room was not found in this organization.');
      }
      if (venueId && room.venue_id !== venueId) {
        throw new ValidationError([
          { field: 'roomId', rule: 'ROOM_VENUE_MISMATCH', message: 'Selected room does not belong to the selected venue.' },
        ]);
      }
      if (room.status !== 'ACTIVE') {
        throw new ConflictError(`Room '${room.name}' is currently ${room.status} and cannot be booked.`);
      }
      if (
        room.capacity !== null &&
        capacity !== null &&
        capacity > Number(room.capacity)
      ) {
        throw new ValidationError([
          {
            field: 'capacity',
            rule: 'EXCEEDS_ROOM_CAPACITY',
            message: `Session capacity (${capacity}) exceeds room '${room.name}' capacity (${room.capacity}).`,
          },
        ]);
      }
      resolvedRoomName = room.name;

      // Room booking conflict check (concurrent sessions in DIFFERENT rooms are allowed!)
      if (status !== 'CANCELLED' && !allowConflictOverride) {
        const exclude = excludeSessionId ?? null;
        const overlaps = await tx.$queryRaw<Array<{ id: string; title: string; start_at: Date; end_at: Date }>>`
          SELECT "id", "title", "start_at", "end_at"
          FROM "event_sessions"
          WHERE "tenant_id" = ${tenantId}::uuid
            AND "room_id" = ${roomId}::uuid
            AND "status" <> 'CANCELLED'
            AND (${exclude}::uuid IS NULL OR "id" <> ${exclude}::uuid)
            AND "start_at" < ${endAt}
            AND "end_at" > ${startAt}
          LIMIT 5
        `;
        if (overlaps.length > 0) {
          const conflictSummary = overlaps.map((o) => `'${o.title}'`).join(', ');
          throw new ConflictError(
            `Room '${room.name}' has a scheduling conflict with: ${conflictSummary}. Choose another room/time or explicitly enable conflict override.`
          );
        }
      }
    }

    return { resolvedRoomName };
  }

  return {
    async listSessions(ctx, eventId, opts = {}) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const ev = await loadEventBounds(tx, ctx.tenantId, eventId);
        const roomFilter = opts.roomId && isValidEntityUuid(opts.roomId) ? opts.roomId : null;
        const trackFilter = opts.trackId && isValidEntityUuid(opts.trackId) ? opts.trackId : null;
        const rows = await tx.$queryRaw<RawSessionRow[]>`
          SELECT s.*, r."name" AS "resolved_room_name"
          FROM "event_sessions" s
          LEFT JOIN "venue_rooms" r ON r."tenant_id" = s."tenant_id" AND r."id" = s."room_id"
          WHERE s."tenant_id" = ${ctx.tenantId}::uuid
            AND s."event_id" = ${eventId}::uuid
            AND (${roomFilter}::uuid IS NULL OR s."room_id" = ${roomFilter}::uuid)
            AND (${trackFilter}::uuid IS NULL OR s."track_id" = ${trackFilter}::uuid)
          ORDER BY s."start_at" ASC, s."sort_order" ASC, s."title" ASC
        `;
        const mapped = rows.map((r) => mapSessionRow(r, ev.timezone));
        return opts.dateKey ? mapped.filter((s) => s.dateKey === opts.dateKey) : mapped;
      });
    },

    async getSchedule(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const ev = await loadEventBounds(tx, ctx.tenantId, eventId);
        const startAt = new Date(ev.start_at);
        const endAt = new Date(ev.end_at);
        const calendarDays = getEventCalendarDays(startAt, endAt, ev.timezone);

        const rows = await tx.$queryRaw<RawSessionRow[]>`
          SELECT s.*, r."name" AS "resolved_room_name"
          FROM "event_sessions" s
          LEFT JOIN "venue_rooms" r ON r."tenant_id" = s."tenant_id" AND r."id" = s."room_id"
          WHERE s."tenant_id" = ${ctx.tenantId}::uuid
            AND s."event_id" = ${eventId}::uuid
          ORDER BY s."start_at" ASC, s."sort_order" ASC
        `;
        const sessions = rows.map((r) => mapSessionRow(r, ev.timezone));

        return {
          eventId: ev.id,
          timezone: ev.timezone,
          startAt,
          endAt,
          isMultiDay: calendarDays.length > 1,
          days: calendarDays.map((day) => ({
            ...day,
            sessions: sessions.filter((s) => s.dateKey === day.dateKey),
          })),
          totalSessions: sessions.length,
        };
      });
    },

    async createSession(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const sessionId = generateUuidV7();
      const now = new Date();
      const startAt = new Date(input.startAt);
      const endAt = new Date(input.endAt);
      const status = input.status ?? 'SCHEDULED';
      const encryptedSecret = input.privateAccessSecret
        ? encryptVirtualAccessSecret(input.privateAccessSecret, `${ctx.tenantId}:${sessionId}`, encryptionSeed)
        : null;

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const ev = await loadEventBounds(tx, ctx.tenantId, eventId);
        const venueId = input.venueId !== undefined ? input.venueId : ev.venue_id;
        const { resolvedRoomName } = await validateSessionPlacement({
          tx,
          tenantId: ctx.tenantId,
          eventId,
          eventStart: new Date(ev.start_at),
          eventEnd: new Date(ev.end_at),
          startAt,
          endAt,
          venueId: venueId ?? null,
          roomId: input.roomId ?? null,
          trackId: input.trackId ?? null,
          capacity: input.capacity ?? null,
          status,
          allowConflictOverride: input.allowConflictOverride,
        });

        await tx.$executeRaw`
          INSERT INTO "event_sessions" (
            "id", "tenant_id", "workspace_id", "event_id", "track_id", "venue_id", "room_id",
            "title", "description", "session_type", "status", "sort_order", "room_name",
            "virtual_url", "virtual_access_secret_encrypted", "start_at", "end_at",
            "capacity", "registration_required", "allow_waitlist", "created_at", "updated_at"
          ) VALUES (
            ${sessionId}::uuid, ${ctx.tenantId}::uuid, ${ev.workspace_id}::uuid, ${eventId}::uuid,
            ${input.trackId ?? null}::uuid, ${venueId ?? null}::uuid, ${input.roomId ?? null}::uuid,
            ${input.title}, ${input.description ?? null}, ${input.sessionType ?? 'TALK'},
            ${status}, ${input.sortOrder ?? 0}, ${resolvedRoomName ?? input.roomName ?? null},
            ${input.virtualUrl ?? null}, ${encryptedSecret}, ${startAt}, ${endAt},
            ${input.capacity ?? null}, ${Boolean(input.registrationRequired)},
            ${Boolean(input.allowWaitlist)}, ${now}, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_SESSION_CREATED', 'EVENT_SESSION', ${sessionId}::uuid,
            ${JSON.stringify({ eventId, title: input.title, roomId: input.roomId ?? null })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        const rows = await tx.$queryRaw<RawSessionRow[]>`
          SELECT s.*, r."name" AS "resolved_room_name"
          FROM "event_sessions" s
          LEFT JOIN "venue_rooms" r ON r."tenant_id" = s."tenant_id" AND r."id" = s."room_id"
          WHERE s."tenant_id" = ${ctx.tenantId}::uuid AND s."id" = ${sessionId}::uuid LIMIT 1
        `;
        return mapSessionRow(rows[0]!, ev.timezone);
      });
    },

    async updateSession(ctx, eventId, sessionId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(sessionId)) {
        throw new NotFoundError('Event session not found.');
      }

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const ev = await loadEventBounds(tx, ctx.tenantId, eventId);
        const existingRows = await tx.$queryRaw<RawSessionRow[]>`
          SELECT s.*, r."name" AS "resolved_room_name"
          FROM "event_sessions" s
          LEFT JOIN "venue_rooms" r ON r."tenant_id" = s."tenant_id" AND r."id" = s."room_id"
          WHERE s."tenant_id" = ${ctx.tenantId}::uuid AND s."event_id" = ${eventId}::uuid AND s."id" = ${sessionId}::uuid
          LIMIT 1
        `;
        const existing = existingRows[0];
        if (!existing) throw new NotFoundError('Event session not found.');

        const nextStart = patch.startAt ? new Date(patch.startAt) : new Date(existing.start_at);
        const nextEnd = patch.endAt ? new Date(patch.endAt) : new Date(existing.end_at);
        const nextVenueId = patch.venueId !== undefined ? patch.venueId : existing.venue_id;
        const nextRoomId = patch.roomId !== undefined ? patch.roomId : existing.room_id;
        const nextTrackId = patch.trackId !== undefined ? patch.trackId : existing.track_id;
        const nextCapacity = patch.capacity !== undefined ? patch.capacity : existing.capacity;
        const nextStatus = patch.status ?? existing.status;

        const { resolvedRoomName } = await validateSessionPlacement({
          tx,
          tenantId: ctx.tenantId,
          eventId,
          eventStart: new Date(ev.start_at),
          eventEnd: new Date(ev.end_at),
          startAt: nextStart,
          endAt: nextEnd,
          venueId: nextVenueId,
          roomId: nextRoomId,
          trackId: nextTrackId,
          capacity: nextCapacity !== null ? Number(nextCapacity) : null,
          status: nextStatus,
          excludeSessionId: sessionId,
          allowConflictOverride: patch.allowConflictOverride,
        });

        const nextSecret =
          patch.privateAccessSecret !== undefined
            ? patch.privateAccessSecret
              ? encryptVirtualAccessSecret(patch.privateAccessSecret, `${ctx.tenantId}:${sessionId}`, encryptionSeed)
              : null
            : existing.virtual_access_secret_encrypted;

        await tx.$executeRaw`
          UPDATE "event_sessions"
          SET "title" = ${patch.title ?? existing.title},
              "description" = ${patch.description !== undefined ? patch.description : existing.description},
              "session_type" = ${patch.sessionType ?? existing.session_type},
              "status" = ${nextStatus},
              "sort_order" = ${patch.sortOrder ?? existing.sort_order},
              "track_id" = ${nextTrackId}::uuid,
              "venue_id" = ${nextVenueId}::uuid,
              "room_id" = ${nextRoomId}::uuid,
              "room_name" = ${resolvedRoomName ?? (patch.roomName !== undefined ? patch.roomName : existing.room_name)},
              "virtual_url" = ${patch.virtualUrl !== undefined ? patch.virtualUrl : existing.virtual_url},
              "virtual_access_secret_encrypted" = ${nextSecret},
              "start_at" = ${nextStart},
              "end_at" = ${nextEnd},
              "capacity" = ${nextCapacity},
              "registration_required" = ${patch.registrationRequired !== undefined ? patch.registrationRequired : existing.registration_required},
              "allow_waitlist" = ${patch.allowWaitlist !== undefined ? patch.allowWaitlist : existing.allow_waitlist},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${sessionId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_SESSION_UPDATED', 'EVENT_SESSION', ${sessionId}::uuid,
            ${JSON.stringify({ eventId, updatedFields: Object.keys(patch).filter((k) => k !== 'privateAccessSecret') })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        const updatedRows = await tx.$queryRaw<RawSessionRow[]>`
          SELECT s.*, r."name" AS "resolved_room_name"
          FROM "event_sessions" s
          LEFT JOIN "venue_rooms" r ON r."tenant_id" = s."tenant_id" AND r."id" = s."room_id"
          WHERE s."tenant_id" = ${ctx.tenantId}::uuid AND s."id" = ${sessionId}::uuid LIMIT 1
        `;
        return mapSessionRow(updatedRows[0]!, ev.timezone);
      });
    },

    async deleteSession(ctx, eventId, sessionId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(sessionId)) {
        throw new NotFoundError('Event session not found.');
      }
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const deleted = await tx.$queryRaw<Array<{ id: string }>>`
          DELETE FROM "event_sessions"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND "id" = ${sessionId}::uuid
          RETURNING "id"
        `;
        if (deleted.length === 0) throw new NotFoundError('Event session not found.');

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_SESSION_DELETED', 'EVENT_SESSION', ${sessionId}::uuid,
            ${JSON.stringify({ eventId })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { deleted: true as const, sessionId };
      });
    },
  };
}
