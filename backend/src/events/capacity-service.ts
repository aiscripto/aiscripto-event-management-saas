import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from '../tenancy/authorization.ts';
import { toDbTenantContext, type TrustedTenantContext } from '../tenancy/context.ts';

export type AvailabilityStatus =
  | 'AVAILABLE'
  | 'LIMITED_AVAILABILITY'
  | 'FULL'
  | 'CLOSED'
  | 'NOT_YET_OPEN'
  | 'WAITLIST_AVAILABLE';

export type WaitlistStatus =
  | 'WAITING'
  | 'OFFERED'
  | 'ACCEPTED'
  | 'EXPIRED'
  | 'REMOVED'
  | 'DECLINED';

export interface CategoryCapacityBreakdown {
  readonly id: string;
  readonly code: string;
  readonly label: string;
  readonly maxQuantity: number | null;
  readonly reservedQuantity: number;
  readonly occupiedQuantity: number;
  readonly remainingQuantity: number | null;
  readonly isActive: boolean;
}

export interface SessionCapacityBreakdown {
  readonly id: string;
  readonly title: string;
  readonly capacity: number | null;
  readonly reservedCapacity: number;
  readonly occupiedCapacity: number;
  readonly remainingCapacity: number | null;
}

export interface EventCapacitySnapshot {
  readonly eventId: string;
  readonly title: string;
  readonly eventStatus: string;
  readonly registrationStatus: string;
  readonly isUnlimited: boolean;
  readonly totalCapacity: number | null;
  readonly reservedCapacity: number;
  readonly occupiedCapacity: number;
  readonly committedCapacity: number;
  readonly remainingCapacity: number | null;
  readonly allowWaitlist: boolean;
  readonly waitlistCounts: {
    readonly waiting: number;
    readonly offered: number;
    readonly accepted: number;
    readonly expired: number;
  };
  readonly availabilityStatus: AvailabilityStatus;
  readonly warnings: readonly string[];
  readonly categories: readonly CategoryCapacityBreakdown[];
  readonly sessions: readonly SessionCapacityBreakdown[];
}

export interface PublicAvailabilityProjection {
  readonly eventId: string;
  readonly availabilityStatus: AvailabilityStatus;
  readonly isUnlimited: boolean;
  readonly remainingCapacity: number | null;
  readonly allowWaitlist: boolean;
  readonly regOpenAt: Date | null;
  readonly regCloseAt: Date | null;
}

export interface CapacityAllocationRecord {
  readonly id: string;
  readonly eventId: string;
  readonly categoryId: string | null;
  readonly sessionId: string | null;
  readonly idempotencyKey: string;
  readonly allocationType: 'RESERVED' | 'OCCUPIED';
  readonly quantity: number;
  readonly status: 'ACTIVE' | 'RELEASED';
  readonly deduplicated: boolean;
  readonly createdAt: Date;
}

export interface EventWaitlistEntryRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly eventId: string;
  readonly categoryId: string | null;
  readonly sessionId: string | null;
  readonly positionSeq: number;
  readonly email: string;
  readonly fullName: string;
  readonly quantityRequested: number;
  readonly status: WaitlistStatus;
  readonly offerExpiresAt: Date | null;
  readonly promotedAt: Date | null;
  readonly notes: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export function computeAvailabilityStatus(params: {
  readonly eventStatus: string;
  readonly registrationStatus: string;
  readonly totalCapacity: number | null;
  readonly committedCapacity: number;
  readonly allowWaitlist: boolean;
  readonly regOpenAt: Date | null;
  readonly regCloseAt: Date | null;
  readonly now?: Date;
}): AvailabilityStatus {
  const now = params.now ?? new Date();
  if (
    params.eventStatus === 'CANCELLED' ||
    params.eventStatus === 'COMPLETED' ||
    params.eventStatus === 'ARCHIVED' ||
    params.registrationStatus === 'CLOSED' ||
    params.registrationStatus === 'PAUSED'
  ) {
    return 'CLOSED';
  }
  if (
    params.eventStatus === 'DRAFT' ||
    params.eventStatus === 'SCHEDULED' ||
    params.registrationStatus === 'NOT_OPEN'
  ) {
    return 'NOT_YET_OPEN';
  }
  if (params.regOpenAt && now.getTime() < params.regOpenAt.getTime()) {
    return 'NOT_YET_OPEN';
  }
  if (params.regCloseAt && now.getTime() > params.regCloseAt.getTime()) {
    return 'CLOSED';
  }
  if (params.totalCapacity === null) {
    return params.registrationStatus === 'WAITLIST_ONLY' ? 'WAITLIST_AVAILABLE' : 'AVAILABLE';
  }

  const remaining = Math.max(0, params.totalCapacity - params.committedCapacity);
  if (remaining <= 0 || params.registrationStatus === 'FULL' || params.registrationStatus === 'WAITLIST_ONLY') {
    return params.allowWaitlist ? 'WAITLIST_AVAILABLE' : 'FULL';
  }
  if (params.totalCapacity > 0 && remaining / params.totalCapacity <= 0.15) {
    return 'LIMITED_AVAILABILITY';
  }
  return 'AVAILABLE';
}

export interface EventCapacityService {
  getCapacitySnapshot(ctx: TrustedTenantContext, eventId: string): Promise<EventCapacitySnapshot>;
  getAvailability(ctx: TrustedTenantContext, eventId: string): Promise<PublicAvailabilityProjection>;
  updateEventCapacity(
    ctx: TrustedTenantContext,
    eventId: string,
    input: { readonly capacity: number | null; readonly reservedDelta?: number; readonly reason: string },
    meta: AuthRequestMeta
  ): Promise<EventCapacitySnapshot>;
  updateCategoryCapacity(
    ctx: TrustedTenantContext,
    eventId: string,
    categoryId: string,
    input: { readonly maxQuantity: number | null; readonly reason: string },
    meta: AuthRequestMeta
  ): Promise<CategoryCapacityBreakdown>;
  updateSessionCapacity(
    ctx: TrustedTenantContext,
    eventId: string,
    sessionId: string,
    input: { readonly capacity: number | null; readonly reason: string },
    meta: AuthRequestMeta
  ): Promise<SessionCapacityBreakdown>;
  allocateCapacity(
    ctx: TrustedTenantContext,
    eventId: string,
    input: {
      readonly idempotencyKey: string;
      readonly quantity: number;
      readonly allocationType?: 'RESERVED' | 'OCCUPIED';
      readonly categoryId?: string | null;
      readonly sessionId?: string | null;
      readonly reason?: string;
    },
    meta: AuthRequestMeta
  ): Promise<CapacityAllocationRecord>;
  releaseAllocation(
    ctx: TrustedTenantContext,
    eventId: string,
    allocationId: string,
    reason: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly released: true; readonly allocationId: string }>;
  listWaitlist(
    ctx: TrustedTenantContext,
    eventId: string,
    opts?: { readonly status?: string; readonly categoryId?: string; readonly sessionId?: string }
  ): Promise<readonly EventWaitlistEntryRecord[]>;
  joinWaitlist(
    ctx: TrustedTenantContext,
    eventId: string,
    input: {
      readonly email: string;
      readonly fullName: string;
      readonly quantityRequested?: number;
      readonly categoryId?: string | null;
      readonly sessionId?: string | null;
      readonly notes?: string | null;
    },
    meta: AuthRequestMeta
  ): Promise<EventWaitlistEntryRecord>;
  updateWaitlistStatus(
    ctx: TrustedTenantContext,
    eventId: string,
    entryId: string,
    input: {
      readonly status: WaitlistStatus;
      readonly offerExpiryHours?: number;
      readonly notes?: string | null;
    },
    meta: AuthRequestMeta
  ): Promise<EventWaitlistEntryRecord>;
  expireOverdueOffers(
    ctx: TrustedTenantContext,
    eventId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly expiredCount: number }>;
}

export function createEventCapacityService(params: {
  prisma: PrismaDatabaseClient;
  logger: Logger;
}): EventCapacityService {
  const { prisma, logger } = params;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError(
        'Event capacity service is unavailable because PostgreSQL is not configured.',
        30
      );
    }
  }

  async function buildSnapshotInTx(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    eventId: string
  ): Promise<EventCapacitySnapshot> {
    const evRows = await tx.$queryRaw<
      Array<{
        id: string;
        title: string;
        status: string;
        registration_status: string;
        capacity: number | null;
        reserved_capacity: number;
        occupied_capacity: number;
        reg_open_at: Date | null;
        reg_close_at: Date | null;
        allow_waitlist: boolean | null;
      }>
    >`
      SELECT e."id", e."title", e."status", e."registration_status",
             e."capacity", e."reserved_capacity", e."occupied_capacity",
             e."reg_open_at", e."reg_close_at", es."allow_waitlist"
      FROM "events" e
      LEFT JOIN "event_settings" es ON es."tenant_id" = e."tenant_id" AND es."event_id" = e."id"
      WHERE e."tenant_id" = ${tenantId}::uuid
        AND e."id" = ${eventId}::uuid
        AND e."deleted_at" IS NULL
      LIMIT 1
    `;
    const ev = evRows[0];
    if (!ev) throw new NotFoundError('Event not found.');

    const catRows = await tx.$queryRaw<
      Array<{
        id: string;
        code: string;
        label: string;
        max_quantity: number | null;
        reserved_quantity: number;
        occupied_quantity: number;
        is_active: boolean;
      }>
    >`
      SELECT "id", "code"::text AS "code", "label", "max_quantity",
             "reserved_quantity", "occupied_quantity", "is_active"
      FROM "event_registration_categories"
      WHERE "tenant_id" = ${tenantId}::uuid AND "event_id" = ${eventId}::uuid
      ORDER BY "sort_order" ASC, "label" ASC
    `;

    const sessRows = await tx.$queryRaw<
      Array<{
        id: string;
        title: string;
        capacity: number | null;
        reserved_capacity: number;
        occupied_capacity: number;
      }>
    >`
      SELECT "id", "title", "capacity", "reserved_capacity", "occupied_capacity"
      FROM "event_sessions"
      WHERE "tenant_id" = ${tenantId}::uuid AND "event_id" = ${eventId}::uuid
      ORDER BY "start_at" ASC, "sort_order" ASC
    `;

    const wlCountsRows = await tx.$queryRaw<Array<{ status: string; cnt: number }>>`
      SELECT "status", COUNT(*)::int AS "cnt"
      FROM "event_waitlist_entries"
      WHERE "tenant_id" = ${tenantId}::uuid AND "event_id" = ${eventId}::uuid
      GROUP BY "status"
    `;
    const wlMap = new Map(wlCountsRows.map((r) => [r.status, Number(r.cnt)]));

    const totalCapacity = ev.capacity !== null ? Number(ev.capacity) : null;
    const reservedCapacity = Number(ev.reserved_capacity);
    const occupiedCapacity = Number(ev.occupied_capacity);
    const committedCapacity = reservedCapacity + occupiedCapacity;
    const remainingCapacity =
      totalCapacity !== null ? Math.max(0, totalCapacity - committedCapacity) : null;
    const allowWaitlist = ev.allow_waitlist ?? true;

    const availabilityStatus = computeAvailabilityStatus({
      eventStatus: ev.status,
      registrationStatus: ev.registration_status,
      totalCapacity,
      committedCapacity,
      allowWaitlist,
      regOpenAt: ev.reg_open_at ? new Date(ev.reg_open_at) : null,
      regCloseAt: ev.reg_close_at ? new Date(ev.reg_close_at) : null,
    });

    const categories: CategoryCapacityBreakdown[] = catRows.map((c) => {
      const maxQty = c.max_quantity !== null ? Number(c.max_quantity) : null;
      const resQty = Number(c.reserved_quantity);
      const occQty = Number(c.occupied_quantity);
      return {
        id: c.id,
        code: String(c.code),
        label: c.label,
        maxQuantity: maxQty,
        reservedQuantity: resQty,
        occupiedQuantity: occQty,
        remainingQuantity: maxQty !== null ? Math.max(0, maxQty - resQty - occQty) : null,
        isActive: Boolean(c.is_active),
      };
    });

    const sessions: SessionCapacityBreakdown[] = sessRows.map((s) => {
      const cap = s.capacity !== null ? Number(s.capacity) : null;
      const resCap = Number(s.reserved_capacity);
      const occCap = Number(s.occupied_capacity);
      return {
        id: s.id,
        title: s.title,
        capacity: cap,
        reservedCapacity: resCap,
        occupiedCapacity: occCap,
        remainingCapacity: cap !== null ? Math.max(0, cap - resCap - occCap) : null,
      };
    });

    const warnings: string[] = [];
    if (availabilityStatus === 'LIMITED_AVAILABILITY') {
      warnings.push(`Limited capacity remaining (${remainingCapacity} of ${totalCapacity} spots left).`);
    } else if (availabilityStatus === 'FULL' || availabilityStatus === 'WAITLIST_AVAILABLE') {
      warnings.push('Event has reached full capacity.');
    }
    const sumCategoryCaps = categories.reduce((acc, c) => acc + (c.maxQuantity ?? 0), 0);
    if (totalCapacity !== null && sumCategoryCaps > totalCapacity) {
      warnings.push(
        `Combined category limits (${sumCategoryCaps}) exceed total event capacity (${totalCapacity}).`
      );
    }

    return {
      eventId: ev.id,
      title: ev.title,
      eventStatus: ev.status,
      registrationStatus: ev.registration_status,
      isUnlimited: totalCapacity === null,
      totalCapacity,
      reservedCapacity,
      occupiedCapacity,
      committedCapacity,
      remainingCapacity,
      allowWaitlist,
      waitlistCounts: {
        waiting: wlMap.get('WAITING') ?? 0,
        offered: wlMap.get('OFFERED') ?? 0,
        accepted: wlMap.get('ACCEPTED') ?? 0,
        expired: wlMap.get('EXPIRED') ?? 0,
      },
      availabilityStatus,
      warnings,
      categories,
      sessions,
    };
  }

  return {
    async getCapacitySnapshot(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), (tx) =>
        buildSnapshotInTx(tx, ctx.tenantId, eventId)
      );
    },

    async getAvailability(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const snap = await buildSnapshotInTx(tx, ctx.tenantId, eventId);
        const dates = await tx.$queryRaw<Array<{ reg_open_at: Date | null; reg_close_at: Date | null }>>`
          SELECT "reg_open_at", "reg_close_at" FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid LIMIT 1
        `;
        return {
          eventId: snap.eventId,
          availabilityStatus: snap.availabilityStatus,
          isUnlimited: snap.isUnlimited,
          remainingCapacity: snap.remainingCapacity,
          allowWaitlist: snap.allowWaitlist,
          regOpenAt: dates[0]?.reg_open_at ? new Date(dates[0].reg_open_at) : null,
          regCloseAt: dates[0]?.reg_close_at ? new Date(dates[0].reg_close_at) : null,
        };
      });
    },

    async updateEventCapacity(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const eventRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "id" = ${eventId}::uuid AND "tenant_id" = ${ctx.tenantId}::uuid
          LIMIT 1
        `;
        if (!eventRows[0]) {
          throw new NotFoundError('Event not found.');
        }

        const rows = await tx.$queryRaw<
          Array<{ capacity: number | null; reserved_capacity: number; occupied_capacity: number }>
        >`
          SELECT "capacity", "reserved_capacity", "occupied_capacity"
          FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "id" = ${eventId}::uuid
            AND "deleted_at" IS NULL
          FOR UPDATE
        `;
        const ev = rows[0];
        if (!ev) throw new NotFoundError('Event not found.');

        const nextReserved = Number(ev.reserved_capacity) + (input.reservedDelta ?? 0);
        if (nextReserved < 0) {
          throw new ValidationError([
            {
              field: 'reservedDelta',
              rule: 'NEGATIVE_RESERVED',
              message: 'Cannot release more reserved capacity than is currently held.',
            },
          ]);
        }

        const committed = nextReserved + Number(ev.occupied_capacity);
        if (input.capacity !== null && input.capacity < committed) {
          throw new ConflictError(
            `Cannot reduce capacity to ${input.capacity} because ${committed} spots are already occupied or reserved.`
          );
        }

        await tx.$executeRaw`
          UPDATE "events"
          SET "capacity" = ${input.capacity},
              "reserved_capacity" = ${nextReserved},
              "lock_version" = "lock_version" + 1,
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_CAPACITY_ADJUSTED', 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ previousCapacity: ev.capacity, newCapacity: input.capacity, reservedCapacity: nextReserved, reason: input.reason })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return buildSnapshotInTx(tx, ctx.tenantId, eventId);
      });
    },

    async updateCategoryCapacity(ctx, eventId, categoryId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(categoryId)) {
        throw new NotFoundError('Registration category not found.');
      }

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const eventRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "id" = ${eventId}::uuid AND "tenant_id" = ${ctx.tenantId}::uuid
          LIMIT 1
        `;
        if (!eventRows[0]) {
          throw new NotFoundError('Event not found.');
        }

        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            code: string;
            label: string;
            reserved_quantity: number;
            occupied_quantity: number;
            is_active: boolean;
          }>
        >`
          SELECT "id", "code"::text AS "code", "label", "reserved_quantity", "occupied_quantity", "is_active"
          FROM "event_registration_categories"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND "id" = ${categoryId}::uuid
          FOR UPDATE
        `;
        const cat = rows[0];
        if (!cat) throw new NotFoundError('Registration category not found.');

        const committed = Number(cat.reserved_quantity) + Number(cat.occupied_quantity);
        if (input.maxQuantity !== null && input.maxQuantity < committed) {
          throw new ConflictError(
            `Cannot reduce category limit to ${input.maxQuantity} because ${committed} spots are already committed.`
          );
        }

        await tx.$executeRaw`
          UPDATE "event_registration_categories"
          SET "max_quantity" = ${input.maxQuantity}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${categoryId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_CATEGORY_CAPACITY_ADJUSTED', 'EVENT_REGISTRATION_CATEGORY', ${categoryId}::uuid,
            ${JSON.stringify({ eventId, maxQuantity: input.maxQuantity, reason: input.reason })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id: cat.id,
          code: String(cat.code),
          label: cat.label,
          maxQuantity: input.maxQuantity,
          reservedQuantity: Number(cat.reserved_quantity),
          occupiedQuantity: Number(cat.occupied_quantity),
          remainingQuantity:
            input.maxQuantity !== null ? Math.max(0, input.maxQuantity - committed) : null,
          isActive: Boolean(cat.is_active),
        };
      });
    },

    async updateSessionCapacity(ctx, eventId, sessionId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(sessionId)) {
        throw new NotFoundError('Event session not found.');
      }

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const eventRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "id" = ${eventId}::uuid AND "tenant_id" = ${ctx.tenantId}::uuid
          LIMIT 1
        `;
        if (!eventRows[0]) {
          throw new NotFoundError('Event not found.');
        }

        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            title: string;
            room_id: string | null;
            reserved_capacity: number;
            occupied_capacity: number;
          }>
        >`
          SELECT "id", "title", "room_id", "reserved_capacity", "occupied_capacity"
          FROM "event_sessions"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND "id" = ${sessionId}::uuid
          FOR UPDATE
        `;
        const sess = rows[0];
        if (!sess) throw new NotFoundError('Event session not found.');

        const committed = Number(sess.reserved_capacity) + Number(sess.occupied_capacity);
        if (input.capacity !== null && input.capacity < committed) {
          throw new ConflictError(
            `Cannot reduce session capacity to ${input.capacity} because ${committed} spots are already committed.`
          );
        }

        if (sess.room_id && input.capacity !== null) {
          const roomRows = await tx.$queryRaw<Array<{ capacity: number | null; name: string }>>`
            SELECT "capacity", "name" FROM "venue_rooms"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${sess.room_id}::uuid
            LIMIT 1
          `;
          if (roomRows[0]?.capacity !== null && roomRows[0]?.capacity !== undefined && input.capacity > Number(roomRows[0].capacity)) {
            throw new ValidationError([
              {
                field: 'capacity',
                rule: 'EXCEEDS_ROOM_CAPACITY',
                message: `Session capacity (${input.capacity}) exceeds room '${roomRows[0].name}' physical capacity (${roomRows[0].capacity}).`,
              },
            ]);
          }
        }

        await tx.$executeRaw`
          UPDATE "event_sessions"
          SET "capacity" = ${input.capacity}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${sessionId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_SESSION_CAPACITY_ADJUSTED', 'EVENT_SESSION', ${sessionId}::uuid,
            ${JSON.stringify({ eventId, capacity: input.capacity, reason: input.reason })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id: sess.id,
          title: sess.title,
          capacity: input.capacity,
          reservedCapacity: Number(sess.reserved_capacity),
          occupiedCapacity: Number(sess.occupied_capacity),
          remainingCapacity:
            input.capacity !== null ? Math.max(0, input.capacity - committed) : null,
        };
      });
    },

    async allocateCapacity(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      if (input.quantity <= 0) {
        throw new BadRequestError('Allocation quantity must be greater than zero.');
      }

      const allocType = input.allocationType ?? 'OCCUPIED';
      const now = new Date();

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        // 1. Idempotency check (protects against duplicate retries/double-submits)
        const existingAlloc = await tx.$queryRaw<
          Array<{
            id: string;
            event_id: string;
            category_id: string | null;
            session_id: string | null;
            idempotency_key: string;
            allocation_type: string;
            quantity: number;
            status: string;
            created_at: Date;
          }>
        >`
          SELECT "id", "event_id", "category_id", "session_id", "idempotency_key",
                 "allocation_type", "quantity", "status", "created_at"
          FROM "event_capacity_allocations"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND "idempotency_key" = ${input.idempotencyKey}
          LIMIT 1
        `;
        if (existingAlloc[0]) {
          const a = existingAlloc[0];
          return {
            id: a.id,
            eventId: a.event_id,
            categoryId: a.category_id,
            sessionId: a.session_id,
            idempotencyKey: a.idempotency_key,
            allocationType: a.allocation_type as 'RESERVED' | 'OCCUPIED',
            quantity: Number(a.quantity),
            status: a.status as 'ACTIVE' | 'RELEASED',
            deduplicated: true,
            createdAt: new Date(a.created_at),
          };
        }

        // 2. Lock parent event row FOR UPDATE
        const evRows = await tx.$queryRaw<
          Array<{
            workspace_id: string;
            capacity: number | null;
            reserved_capacity: number;
            occupied_capacity: number;
          }>
        >`
          SELECT "workspace_id", "capacity", "reserved_capacity", "occupied_capacity"
          FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "id" = ${eventId}::uuid
            AND "deleted_at" IS NULL
          FOR UPDATE
        `;
        const ev = evRows[0];
        if (!ev) throw new NotFoundError('Event not found.');

        const evCommitted = Number(ev.reserved_capacity) + Number(ev.occupied_capacity);
        if (ev.capacity !== null && evCommitted + input.quantity > Number(ev.capacity)) {
          throw new ConflictError(
            `Event capacity exceeded: requested ${input.quantity}, remaining ${Math.max(0, Number(ev.capacity) - evCommitted)}.`
          );
        }

        // 3. Lock & check category capacity if specified
        if (input.categoryId) {
          const catRows = await tx.$queryRaw<
            Array<{ max_quantity: number | null; reserved_quantity: number; occupied_quantity: number }>
          >`
            SELECT "max_quantity", "reserved_quantity", "occupied_quantity"
            FROM "event_registration_categories"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid
              AND "event_id" = ${eventId}::uuid
              AND "id" = ${input.categoryId}::uuid
            FOR UPDATE
          `;
          const cat = catRows[0];
          if (!cat) throw new NotFoundError('Referenced registration category not found.');
          const catCommitted = Number(cat.reserved_quantity) + Number(cat.occupied_quantity);
          if (cat.max_quantity !== null && catCommitted + input.quantity > Number(cat.max_quantity)) {
            throw new ConflictError(
              `Category capacity exceeded: requested ${input.quantity}, remaining ${Math.max(0, Number(cat.max_quantity) - catCommitted)}.`
            );
          }
          if (allocType === 'RESERVED') {
            await tx.$executeRaw`
              UPDATE "event_registration_categories"
              SET "reserved_quantity" = "reserved_quantity" + ${input.quantity}, "updated_at" = ${now}
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${input.categoryId}::uuid
            `;
          } else {
            await tx.$executeRaw`
              UPDATE "event_registration_categories"
              SET "occupied_quantity" = "occupied_quantity" + ${input.quantity}, "updated_at" = ${now}
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${input.categoryId}::uuid
            `;
          }
        }

        // 4. Lock & check session capacity if specified
        if (input.sessionId) {
          const sessRows = await tx.$queryRaw<
            Array<{ capacity: number | null; reserved_capacity: number; occupied_capacity: number }>
          >`
            SELECT "capacity", "reserved_capacity", "occupied_capacity"
            FROM "event_sessions"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid
              AND "event_id" = ${eventId}::uuid
              AND "id" = ${input.sessionId}::uuid
            FOR UPDATE
          `;
          const sess = sessRows[0];
          if (!sess) throw new NotFoundError('Referenced event session not found.');
          const sessCommitted = Number(sess.reserved_capacity) + Number(sess.occupied_capacity);
          if (sess.capacity !== null && sessCommitted + input.quantity > Number(sess.capacity)) {
            throw new ConflictError(
              `Session capacity exceeded: requested ${input.quantity}, remaining ${Math.max(0, Number(sess.capacity) - sessCommitted)}.`
            );
          }
          if (allocType === 'RESERVED') {
            await tx.$executeRaw`
              UPDATE "event_sessions"
              SET "reserved_capacity" = "reserved_capacity" + ${input.quantity}, "updated_at" = ${now}
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${input.sessionId}::uuid
            `;
          } else {
            await tx.$executeRaw`
              UPDATE "event_sessions"
              SET "occupied_capacity" = "occupied_capacity" + ${input.quantity}, "updated_at" = ${now}
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${input.sessionId}::uuid
            `;
          }
        }

        // 5. Commit event-level increment & insert allocation ledger row
        if (allocType === 'RESERVED') {
          await tx.$executeRaw`
            UPDATE "events"
            SET "reserved_capacity" = "reserved_capacity" + ${input.quantity}, "updated_at" = ${now}
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
          `;
        } else {
          await tx.$executeRaw`
            UPDATE "events"
            SET "occupied_capacity" = "occupied_capacity" + ${input.quantity}, "updated_at" = ${now}
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
          `;
        }

        const allocationId = generateUuidV7();
        await tx.$executeRaw`
          INSERT INTO "event_capacity_allocations" (
            "id", "tenant_id", "workspace_id", "event_id", "category_id", "session_id",
            "idempotency_key", "allocation_type", "quantity", "status", "reason",
            "created_by_user_id", "created_at", "updated_at"
          ) VALUES (
            ${allocationId}::uuid, ${ctx.tenantId}::uuid, ${ev.workspace_id}::uuid, ${eventId}::uuid,
            ${input.categoryId ?? null}::uuid, ${input.sessionId ?? null}::uuid,
            ${input.idempotencyKey}, ${allocType}, ${input.quantity}, 'ACTIVE',
            ${input.reason ?? null}, ${ctx.userId}::uuid, ${now}, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_CAPACITY_ALLOCATED', 'EVENT_CAPACITY_ALLOCATION', ${allocationId}::uuid,
            ${JSON.stringify({ eventId, allocationType: allocType, quantity: input.quantity })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id: allocationId,
          eventId,
          categoryId: input.categoryId ?? null,
          sessionId: input.sessionId ?? null,
          idempotencyKey: input.idempotencyKey,
          allocationType: allocType,
          quantity: input.quantity,
          status: 'ACTIVE' as const,
          deduplicated: false,
          createdAt: now,
        };
      });
    },

    async releaseAllocation(ctx, eventId, allocationId, reason, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(allocationId)) {
        throw new NotFoundError('Capacity allocation not found.');
      }

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const eventRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "id" = ${eventId}::uuid AND "tenant_id" = ${ctx.tenantId}::uuid
          LIMIT 1
        `;
        if (!eventRows[0]) {
          throw new NotFoundError('Event not found.');
        }

        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            category_id: string | null;
            session_id: string | null;
            allocation_type: string;
            quantity: number;
            status: string;
          }>
        >`
          SELECT "id", "category_id", "session_id", "allocation_type", "quantity", "status"
          FROM "event_capacity_allocations"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND "id" = ${allocationId}::uuid
          FOR UPDATE
        `;
        const alloc = rows[0];
        if (!alloc) throw new NotFoundError('Capacity allocation not found.');
        if (alloc.status === 'RELEASED') {
          return { released: true as const, allocationId };
        }

        const qty = Number(alloc.quantity);
        if (alloc.allocation_type === 'RESERVED') {
          await tx.$executeRaw`
            UPDATE "events"
            SET "reserved_capacity" = GREATEST(0, "reserved_capacity" - ${qty}), "updated_at" = ${now}
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
          `;
        } else {
          await tx.$executeRaw`
            UPDATE "events"
            SET "occupied_capacity" = GREATEST(0, "occupied_capacity" - ${qty}), "updated_at" = ${now}
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
          `;
        }

        if (alloc.category_id) {
          if (alloc.allocation_type === 'RESERVED') {
            await tx.$executeRaw`
              UPDATE "event_registration_categories"
              SET "reserved_quantity" = GREATEST(0, "reserved_quantity" - ${qty}), "updated_at" = ${now}
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${alloc.category_id}::uuid
            `;
          } else {
            await tx.$executeRaw`
              UPDATE "event_registration_categories"
              SET "occupied_quantity" = GREATEST(0, "occupied_quantity" - ${qty}), "updated_at" = ${now}
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${alloc.category_id}::uuid
            `;
          }
        }

        if (alloc.session_id) {
          if (alloc.allocation_type === 'RESERVED') {
            await tx.$executeRaw`
              UPDATE "event_sessions"
              SET "reserved_capacity" = GREATEST(0, "reserved_capacity" - ${qty}), "updated_at" = ${now}
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${alloc.session_id}::uuid
            `;
          } else {
            await tx.$executeRaw`
              UPDATE "event_sessions"
              SET "occupied_capacity" = GREATEST(0, "occupied_capacity" - ${qty}), "updated_at" = ${now}
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${alloc.session_id}::uuid
            `;
          }
        }

        await tx.$executeRaw`
          UPDATE "event_capacity_allocations"
          SET "status" = 'RELEASED', "released_at" = ${now}, "reason" = ${reason}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${allocationId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_CAPACITY_RELEASED', 'EVENT_CAPACITY_ALLOCATION', ${allocationId}::uuid,
            ${JSON.stringify({ eventId, quantity: qty, reason })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return { released: true as const, allocationId };
      });
    },

    async listWaitlist(ctx, eventId, opts = {}) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const statusFilter = opts.status?.trim().toUpperCase() || null;
      const catFilter = opts.categoryId && isValidEntityUuid(opts.categoryId) ? opts.categoryId : null;
      const sessFilter = opts.sessionId && isValidEntityUuid(opts.sessionId) ? opts.sessionId : null;

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const eventRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "id" = ${eventId}::uuid AND "tenant_id" = ${ctx.tenantId}::uuid
          LIMIT 1
        `;
        if (!eventRows[0]) {
          throw new NotFoundError('Event not found.');
        }

        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            tenant_id: string;
            event_id: string;
            category_id: string | null;
            session_id: string | null;
            position_seq: bigint;
            email_normalized: string;
            full_name: string;
            quantity_requested: number;
            status: string;
            offer_expires_at: Date | null;
            promoted_at: Date | null;
            notes: string | null;
            created_at: Date;
            updated_at: Date;
          }>
        >`
          SELECT "id", "tenant_id", "event_id", "category_id", "session_id", "position_seq",
                 "email_normalized"::text AS "email_normalized", "full_name",
                 "quantity_requested", "status", "offer_expires_at", "promoted_at",
                 "notes", "created_at", "updated_at"
          FROM "event_waitlist_entries"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND (${statusFilter}::text IS NULL OR "status" = ${statusFilter})
            AND (${catFilter}::uuid IS NULL OR "category_id" = ${catFilter}::uuid)
            AND (${sessFilter}::uuid IS NULL OR "session_id" = ${sessFilter}::uuid)
          ORDER BY "position_seq" ASC, "created_at" ASC
          LIMIT 250
        `;
        return rows.map((r) => ({
          id: r.id,
          tenantId: r.tenant_id,
          eventId: r.event_id,
          categoryId: r.category_id,
          sessionId: r.session_id,
          positionSeq: Number(r.position_seq),
          email: String(r.email_normalized),
          fullName: r.full_name,
          quantityRequested: Number(r.quantity_requested),
          status: r.status as WaitlistStatus,
          offerExpiresAt: r.offer_expires_at ? new Date(r.offer_expires_at) : null,
          promotedAt: r.promoted_at ? new Date(r.promoted_at) : null,
          notes: r.notes,
          createdAt: new Date(r.created_at),
          updatedAt: new Date(r.updated_at),
        }));
      });
    },

    async joinWaitlist(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const normalizedEmail = input.email.trim().toLowerCase();
      const qty = input.quantityRequested ?? 1;
      const now = new Date();

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        // Lock event row for deterministic position_seq assignment
        const evRows = await tx.$queryRaw<Array<{ workspace_id: string; allow_waitlist: boolean | null }>>`
          SELECT e."workspace_id", es."allow_waitlist"
          FROM "events" e
          LEFT JOIN "event_settings" es ON es."tenant_id" = e."tenant_id" AND es."event_id" = e."id"
          WHERE e."tenant_id" = ${ctx.tenantId}::uuid
            AND e."id" = ${eventId}::uuid
            AND e."deleted_at" IS NULL
          FOR UPDATE OF e
        `;
        const ev = evRows[0];
        if (!ev) throw new NotFoundError('Event not found.');
        if (ev.allow_waitlist === false) {
          throw new ConflictError('Waitlist is disabled for this event.');
        }

        // Prevent duplicate active entry
        const existing = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "event_waitlist_entries"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND COALESCE("category_id", '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(${input.categoryId ?? null}::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
            AND COALESCE("session_id", '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(${input.sessionId ?? null}::uuid, '00000000-0000-0000-0000-000000000000'::uuid)
            AND "email_normalized" = ${normalizedEmail}::citext
            AND "status" IN ('WAITING', 'OFFERED')
          LIMIT 1
        `;
        if (existing.length > 0) {
          throw new ConflictError('This email is already on the active waitlist for this event scope.');
        }

        const seqRows = await tx.$queryRaw<Array<{ next_seq: bigint }>>`
          SELECT COALESCE(MAX("position_seq"), 0) + 1 AS "next_seq"
          FROM "event_waitlist_entries"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid
        `;
        const positionSeq = Number(seqRows[0]?.next_seq ?? 1);
        const entryId = generateUuidV7();

        // Joining a waitlist NEVER auto-confirms registration (always starts in WAITING)
        await tx.$executeRaw`
          INSERT INTO "event_waitlist_entries" (
            "id", "tenant_id", "workspace_id", "event_id", "category_id", "session_id",
            "position_seq", "email_normalized", "full_name", "quantity_requested",
            "status", "notes", "created_at", "updated_at"
          ) VALUES (
            ${entryId}::uuid, ${ctx.tenantId}::uuid, ${ev.workspace_id}::uuid, ${eventId}::uuid,
            ${input.categoryId ?? null}::uuid, ${input.sessionId ?? null}::uuid,
            ${BigInt(positionSeq)}, ${normalizedEmail}::citext, ${input.fullName.trim()}, ${qty},
            'WAITING', ${input.notes ?? null}, ${now}, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_WAITLIST_JOINED', 'EVENT_WAITLIST_ENTRY', ${entryId}::uuid,
            ${JSON.stringify({ eventId, positionSeq, quantityRequested: qty })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id: entryId,
          tenantId: ctx.tenantId,
          eventId,
          categoryId: input.categoryId ?? null,
          sessionId: input.sessionId ?? null,
          positionSeq,
          email: normalizedEmail,
          fullName: input.fullName.trim(),
          quantityRequested: qty,
          status: 'WAITING' as const,
          offerExpiresAt: null,
          promotedAt: null,
          notes: input.notes ?? null,
          createdAt: now,
          updatedAt: now,
        };
      });
    },

    async updateWaitlistStatus(ctx, eventId, entryId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(entryId)) {
        throw new NotFoundError('Waitlist entry not found.');
      }

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const eventRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "id" = ${eventId}::uuid AND "tenant_id" = ${ctx.tenantId}::uuid
          LIMIT 1
        `;
        if (!eventRows[0]) {
          throw new NotFoundError('Event not found.');
        }

        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            tenant_id: string;
            event_id: string;
            category_id: string | null;
            session_id: string | null;
            position_seq: bigint;
            email_normalized: string;
            full_name: string;
            quantity_requested: number;
            status: string;
            offer_expires_at: Date | null;
            promoted_at: Date | null;
            notes: string | null;
            created_at: Date;
          }>
        >`
          SELECT "id", "tenant_id", "event_id", "category_id", "session_id", "position_seq",
                 "email_normalized"::text AS "email_normalized", "full_name",
                 "quantity_requested", "status", "offer_expires_at", "promoted_at",
                 "notes", "created_at"
          FROM "event_waitlist_entries"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND "id" = ${entryId}::uuid
          FOR UPDATE
        `;
        const entry = rows[0];
        if (!entry) throw new NotFoundError('Waitlist entry not found.');

        const offerExpiresAt =
          input.status === 'OFFERED'
            ? new Date(now.getTime() + (input.offerExpiryHours ?? 24) * 3600_000)
            : entry.offer_expires_at;
        const promotedAt =
          input.status === 'OFFERED' || input.status === 'ACCEPTED' ? now : entry.promoted_at;

        await tx.$executeRaw`
          UPDATE "event_waitlist_entries"
          SET "status" = ${input.status},
              "offer_expires_at" = ${offerExpiresAt},
              "promoted_at" = ${promotedAt},
              "notes" = ${input.notes !== undefined ? input.notes : entry.notes},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${entryId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_WAITLIST_STATUS_UPDATED', 'EVENT_WAITLIST_ENTRY', ${entryId}::uuid,
            ${JSON.stringify({ eventId, fromStatus: entry.status, toStatus: input.status })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id: entry.id,
          tenantId: entry.tenant_id,
          eventId: entry.event_id,
          categoryId: entry.category_id,
          sessionId: entry.session_id,
          positionSeq: Number(entry.position_seq),
          email: String(entry.email_normalized),
          fullName: entry.full_name,
          quantityRequested: Number(entry.quantity_requested),
          status: input.status,
          offerExpiresAt,
          promotedAt,
          notes: input.notes !== undefined ? input.notes : entry.notes,
          createdAt: new Date(entry.created_at),
          updatedAt: now,
        };
      });
    },

    async expireOverdueOffers(ctx, eventId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const expired = await tx.$queryRaw<Array<{ id: string }>>`
          UPDATE "event_waitlist_entries"
          SET "status" = 'EXPIRED', "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND "status" = 'OFFERED'
            AND "offer_expires_at" IS NOT NULL
            AND "offer_expires_at" <= ${now}
          RETURNING "id"
        `;
        if (expired.length > 0) {
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'EVENT_WAITLIST_OFFERS_EXPIRED', 'EVENT', ${eventId}::uuid,
              ${JSON.stringify({ expiredCount: expired.length })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;
        }
        return { expiredCount: expired.length };
      });
    },
  };
}
