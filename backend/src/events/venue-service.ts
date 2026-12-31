import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { mapPrismaError } from '../database/repository.ts';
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
import { normalizeEventSlug } from './constants.ts';
import { encryptVirtualAccessSecret } from './timezone.ts';

export interface VenueRoomRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly workspaceId: string;
  readonly venueId: string;
  readonly name: string;
  readonly code: string | null;
  readonly description: string | null;
  readonly floor: string | null;
  readonly capacity: number | null;
  readonly roomType: string;
  readonly status: 'ACTIVE' | 'MAINTENANCE' | 'ARCHIVED';
  readonly accessibilityNotes: string | null;
  readonly amenities: Record<string, unknown>;
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface VenueRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly workspaceId: string;
  readonly slug: string;
  readonly venueType: 'PHYSICAL' | 'VIRTUAL' | 'HYBRID';
  readonly name: string;
  readonly description: string | null;
  readonly address: Record<string, unknown>;
  readonly contact: Record<string, unknown>;
  readonly timezone: string;
  readonly maxCapacity: number | null;
  readonly imageFileId: string | null;
  readonly accessibilityNotes: string | null;
  readonly virtualPlatformMeta: Record<string, unknown>;
  readonly hasPrivateVirtualAccess: boolean;
  readonly status: 'ACTIVE' | 'ARCHIVED';
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly rooms?: readonly VenueRoomRecord[];
}

export interface CreateVenueInput {
  readonly name: string;
  readonly slug?: string;
  readonly venueType: 'PHYSICAL' | 'VIRTUAL' | 'HYBRID';
  readonly description?: string | null;
  readonly address?: Record<string, unknown>;
  readonly contact?: Record<string, unknown>;
  readonly timezone: string;
  readonly maxCapacity?: number | null;
  readonly imageFileId?: string | null;
  readonly accessibilityNotes?: string | null;
  readonly virtualPlatformMeta?: Record<string, unknown>;
  readonly privateAccessSecret?: string | null;
}

export interface UpdateVenueInput {
  readonly name?: string;
  readonly description?: string | null;
  readonly venueType?: 'PHYSICAL' | 'VIRTUAL' | 'HYBRID';
  readonly address?: Record<string, unknown>;
  readonly contact?: Record<string, unknown>;
  readonly timezone?: string;
  readonly maxCapacity?: number | null;
  readonly imageFileId?: string | null;
  readonly accessibilityNotes?: string | null;
  readonly virtualPlatformMeta?: Record<string, unknown>;
  readonly privateAccessSecret?: string | null;
}

export interface CreateVenueRoomInput {
  readonly name: string;
  readonly code?: string | null;
  readonly description?: string | null;
  readonly floor?: string | null;
  readonly capacity?: number | null;
  readonly roomType?: string;
  readonly status?: 'ACTIVE' | 'MAINTENANCE';
  readonly accessibilityNotes?: string | null;
  readonly amenities?: Record<string, unknown>;
}

export interface UpdateVenueRoomInput {
  readonly name?: string;
  readonly code?: string | null;
  readonly description?: string | null;
  readonly floor?: string | null;
  readonly capacity?: number | null;
  readonly roomType?: string;
  readonly status?: 'ACTIVE' | 'MAINTENANCE' | 'ARCHIVED';
  readonly accessibilityNotes?: string | null;
  readonly amenities?: Record<string, unknown>;
}

interface RawVenueRow {
  id: string;
  tenant_id: string;
  workspace_id: string;
  slug: string;
  venue_type: string;
  name: string;
  description: string | null;
  address_jsonb: Record<string, unknown> | null;
  contact_jsonb: Record<string, unknown> | null;
  timezone: string;
  max_capacity: number | null;
  image_file_id: string | null;
  accessibility_notes: string | null;
  virtual_platform_meta_jsonb: Record<string, unknown> | null;
  virtual_access_secret_encrypted: string | null;
  status: string;
  archived_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface RawRoomRow {
  id: string;
  tenant_id: string;
  workspace_id: string;
  venue_id: string;
  name: string;
  code: string | null;
  description: string | null;
  floor: string | null;
  capacity: number | null;
  room_type: string;
  status: string;
  accessibility_notes: string | null;
  amenities_jsonb: Record<string, unknown> | null;
  archived_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapVenueRow(row: RawVenueRow, rooms?: readonly VenueRoomRecord[]): VenueRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    slug: String(row.slug),
    venueType: row.venue_type as VenueRecord['venueType'],
    name: row.name,
    description: row.description,
    address: row.address_jsonb ?? {},
    contact: row.contact_jsonb ?? {},
    timezone: row.timezone,
    maxCapacity: row.max_capacity !== null ? Number(row.max_capacity) : null,
    imageFileId: row.image_file_id,
    accessibilityNotes: row.accessibility_notes,
    virtualPlatformMeta: row.virtual_platform_meta_jsonb ?? {},
    hasPrivateVirtualAccess: Boolean(row.virtual_access_secret_encrypted),
    status: row.status as VenueRecord['status'],
    archivedAt: row.archived_at ? new Date(row.archived_at) : null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
    ...(rooms ? { rooms } : {}),
  };
}

function mapRoomRow(row: RawRoomRow): VenueRoomRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    venueId: row.venue_id,
    name: row.name,
    code: row.code,
    description: row.description,
    floor: row.floor,
    capacity: row.capacity !== null ? Number(row.capacity) : null,
    roomType: row.room_type,
    status: row.status as VenueRoomRecord['status'],
    accessibilityNotes: row.accessibility_notes,
    amenities: row.amenities_jsonb ?? {},
    archivedAt: row.archived_at ? new Date(row.archived_at) : null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export interface VenueService {
  listVenues(
    ctx: TrustedTenantContext,
    opts?: { readonly includeArchived?: boolean; readonly venueType?: string; readonly q?: string }
  ): Promise<readonly VenueRecord[]>;
  getVenueById(ctx: TrustedTenantContext, venueId: string): Promise<VenueRecord>;
  createVenue(
    ctx: TrustedTenantContext,
    input: CreateVenueInput,
    meta: AuthRequestMeta
  ): Promise<VenueRecord>;
  updateVenue(
    ctx: TrustedTenantContext,
    venueId: string,
    patch: UpdateVenueInput,
    meta: AuthRequestMeta
  ): Promise<VenueRecord>;
  archiveVenue(
    ctx: TrustedTenantContext,
    venueId: string,
    meta: AuthRequestMeta
  ): Promise<VenueRecord>;
  listRooms(ctx: TrustedTenantContext, venueId: string): Promise<readonly VenueRoomRecord[]>;
  createRoom(
    ctx: TrustedTenantContext,
    venueId: string,
    input: CreateVenueRoomInput,
    meta: AuthRequestMeta
  ): Promise<VenueRoomRecord>;
  updateRoom(
    ctx: TrustedTenantContext,
    venueId: string,
    roomId: string,
    patch: UpdateVenueRoomInput,
    meta: AuthRequestMeta
  ): Promise<VenueRoomRecord>;
  archiveRoom(
    ctx: TrustedTenantContext,
    venueId: string,
    roomId: string,
    meta: AuthRequestMeta
  ): Promise<VenueRoomRecord>;
}

export function createVenueService(params: {
  prisma: PrismaDatabaseClient;
  logger: Logger;
  encryptionSeed?: string;
}): VenueService {
  const { prisma, logger, encryptionSeed = process.env.MFA_ENCRYPTION_KEY ?? 'dev-virtual-venue-seed' } = params;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError('Venue service is unavailable because PostgreSQL is not configured.', 30);
    }
  }

  async function resolveWorkspaceId(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    ctx: TrustedTenantContext
  ): Promise<string> {
    if (ctx.workspaceId && isValidEntityUuid(ctx.workspaceId)) {
      const ws = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "workspaces"
        WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${ctx.workspaceId}::uuid AND "archived_at" IS NULL
        LIMIT 1
      `;
      if (ws[0]) return ws[0].id;
    }
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "workspaces"
      WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "organization_id" = ${ctx.organizationId}::uuid AND "archived_at" IS NULL
      ORDER BY "created_at" ASC LIMIT 1
    `;
    if (!rows[0]) throw new ConflictError('Organization has no active workspace.');
    return rows[0].id;
  }

  return {
    async listVenues(ctx, opts = {}) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      const includeArchived = Boolean(opts.includeArchived);
      const typeFilter = opts.venueType?.trim().toUpperCase() || null;
      const searchLike = opts.q?.trim() ? `%${opts.q.trim().replace(/[\\%_]/g, (m) => `\\${m}`)}%` : null;

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawVenueRow[]>`
          SELECT "id", "tenant_id", "workspace_id", "slug"::text AS "slug", "venue_type",
                 "name", "description", "address_jsonb", "contact_jsonb", "timezone",
                 "max_capacity", "image_file_id", "accessibility_notes",
                 "virtual_platform_meta_jsonb", "virtual_access_secret_encrypted",
                 "status", "archived_at", "created_at", "updated_at"
          FROM "venues"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND (${includeArchived}::boolean = true OR "status" <> 'ARCHIVED')
            AND (${typeFilter}::text IS NULL OR "venue_type" = ${typeFilter})
            AND (${searchLike}::text IS NULL OR "name" ILIKE ${searchLike} ESCAPE '\\')
          ORDER BY "name" ASC
          LIMIT 100
        `;
        return rows.map((r) => mapVenueRow(r));
      });
    },

    async getVenueById(ctx, venueId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(venueId)) throw new NotFoundError('Venue not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawVenueRow[]>`
          SELECT "id", "tenant_id", "workspace_id", "slug"::text AS "slug", "venue_type",
                 "name", "description", "address_jsonb", "contact_jsonb", "timezone",
                 "max_capacity", "image_file_id", "accessibility_notes",
                 "virtual_platform_meta_jsonb", "virtual_access_secret_encrypted",
                 "status", "archived_at", "created_at", "updated_at"
          FROM "venues"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${venueId}::uuid
          LIMIT 1
        `;
        if (!rows[0]) throw new NotFoundError('Venue not found.');
        const roomRows = await tx.$queryRaw<RawRoomRow[]>`
          SELECT * FROM "venue_rooms"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "venue_id" = ${venueId}::uuid
          ORDER BY "name" ASC
        `;
        return mapVenueRow(rows[0], roomRows.map(mapRoomRow));
      });
    },

    async createVenue(ctx, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'create' }, logger);
      ensureConfigured();
      const venueId = generateUuidV7();
      const slug = normalizeEventSlug(input.slug ?? input.name) || `venue-${venueId.slice(0, 8)}`;
      const encryptedSecret = input.privateAccessSecret
        ? encryptVirtualAccessSecret(input.privateAccessSecret, `${ctx.tenantId}:${venueId}`, encryptionSeed)
        : null;
      const now = new Date();

      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const workspaceId = await resolveWorkspaceId(tx, ctx);
          await tx.$executeRaw`
            INSERT INTO "venues" (
              "id", "tenant_id", "workspace_id", "slug", "venue_type", "name", "description",
              "address_jsonb", "contact_jsonb", "timezone", "max_capacity", "image_file_id",
              "accessibility_notes", "virtual_platform_meta_jsonb", "virtual_access_secret_encrypted",
              "status", "created_at", "updated_at"
            ) VALUES (
              ${venueId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid, ${slug}::citext,
              ${input.venueType}, ${input.name}, ${input.description ?? null},
              ${JSON.stringify(input.address ?? {})}::jsonb,
              ${JSON.stringify(input.contact ?? {})}::jsonb,
              ${input.timezone}, ${input.maxCapacity ?? null}, ${input.imageFileId ?? null}::uuid,
              ${input.accessibilityNotes ?? null},
              ${JSON.stringify(input.virtualPlatformMeta ?? {})}::jsonb,
              ${encryptedSecret}, 'ACTIVE', ${now}, ${now}
            )
          `;
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'VENUE_CREATED', 'VENUE', ${venueId}::uuid,
              ${JSON.stringify({ slug, name: input.name, venueType: input.venueType })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;
          const created = await tx.$queryRaw<RawVenueRow[]>`
            SELECT "id", "tenant_id", "workspace_id", "slug"::text AS "slug", "venue_type",
                   "name", "description", "address_jsonb", "contact_jsonb", "timezone",
                   "max_capacity", "image_file_id", "accessibility_notes",
                   "virtual_platform_meta_jsonb", "virtual_access_secret_encrypted",
                   "status", "archived_at", "created_at", "updated_at"
            FROM "venues" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${venueId}::uuid LIMIT 1
          `;
          return mapVenueRow(created[0]!, []);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async updateVenue(ctx, venueId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(venueId)) throw new NotFoundError('Venue not found.');
      const now = new Date();
      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const rows = await tx.$queryRaw<RawVenueRow[]>`
            SELECT "id", "tenant_id", "workspace_id", "slug"::text AS "slug", "venue_type",
                   "name", "description", "address_jsonb", "contact_jsonb", "timezone",
                   "max_capacity", "image_file_id", "accessibility_notes",
                   "virtual_platform_meta_jsonb", "virtual_access_secret_encrypted",
                   "status", "archived_at", "created_at", "updated_at"
            FROM "venues" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${venueId}::uuid LIMIT 1
          `;
          const existing = rows[0];
          if (!existing) throw new NotFoundError('Venue not found.');

          const nextSecret =
            patch.privateAccessSecret !== undefined
              ? patch.privateAccessSecret
                ? encryptVirtualAccessSecret(patch.privateAccessSecret, `${ctx.tenantId}:${venueId}`, encryptionSeed)
                : null
              : existing.virtual_access_secret_encrypted;

          await tx.$executeRaw`
            UPDATE "venues"
            SET "name" = ${patch.name ?? existing.name},
                "description" = ${patch.description !== undefined ? patch.description : existing.description},
                "venue_type" = ${patch.venueType ?? existing.venue_type},
                "address_jsonb" = ${JSON.stringify(patch.address ?? existing.address_jsonb ?? {})}::jsonb,
                "contact_jsonb" = ${JSON.stringify(patch.contact ?? existing.contact_jsonb ?? {})}::jsonb,
                "timezone" = ${patch.timezone ?? existing.timezone},
                "max_capacity" = ${patch.maxCapacity !== undefined ? patch.maxCapacity : existing.max_capacity},
                "image_file_id" = ${patch.imageFileId !== undefined ? patch.imageFileId : existing.image_file_id}::uuid,
                "accessibility_notes" = ${patch.accessibilityNotes !== undefined ? patch.accessibilityNotes : existing.accessibility_notes},
                "virtual_platform_meta_jsonb" = ${JSON.stringify(patch.virtualPlatformMeta ?? existing.virtual_platform_meta_jsonb ?? {})}::jsonb,
                "virtual_access_secret_encrypted" = ${nextSecret},
                "updated_at" = ${now}
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${venueId}::uuid
          `;

          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'VENUE_UPDATED', 'VENUE', ${venueId}::uuid,
              ${JSON.stringify({ updatedFields: Object.keys(patch).filter((k) => k !== 'privateAccessSecret') })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;

          const updated = await tx.$queryRaw<RawVenueRow[]>`
            SELECT "id", "tenant_id", "workspace_id", "slug"::text AS "slug", "venue_type",
                   "name", "description", "address_jsonb", "contact_jsonb", "timezone",
                   "max_capacity", "image_file_id", "accessibility_notes",
                   "virtual_platform_meta_jsonb", "virtual_access_secret_encrypted",
                   "status", "archived_at", "created_at", "updated_at"
            FROM "venues" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${venueId}::uuid LIMIT 1
          `;
          return mapVenueRow(updated[0]!);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async archiveVenue(ctx, venueId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'archive' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(venueId)) throw new NotFoundError('Venue not found.');
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const activeEvents = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "venue_id" = ${venueId}::uuid
            AND "status" IN ('PUBLISHED', 'ONGOING', 'SCHEDULED')
            AND "deleted_at" IS NULL
          LIMIT 1
        `;
        if (activeEvents.length > 0) {
          throw new ConflictError('Cannot archive a venue currently assigned to an active or scheduled event.');
        }

        const updated = await tx.$queryRaw<RawVenueRow[]>`
          UPDATE "venues"
          SET "status" = 'ARCHIVED', "archived_at" = ${now}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${venueId}::uuid
          RETURNING "id", "tenant_id", "workspace_id", "slug"::text AS "slug", "venue_type",
                    "name", "description", "address_jsonb", "contact_jsonb", "timezone",
                    "max_capacity", "image_file_id", "accessibility_notes",
                    "virtual_platform_meta_jsonb", "virtual_access_secret_encrypted",
                    "status", "archived_at", "created_at", "updated_at"
        `;
        if (!updated[0]) throw new NotFoundError('Venue not found.');

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'VENUE_ARCHIVED', 'VENUE', ${venueId}::uuid, '{}'::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return mapVenueRow(updated[0]);
      });
    },

    async listRooms(ctx, venueId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(venueId)) throw new NotFoundError('Venue not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const venue = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "venues" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${venueId}::uuid LIMIT 1
        `;
        if (!venue[0]) throw new NotFoundError('Venue not found.');
        const rows = await tx.$queryRaw<RawRoomRow[]>`
          SELECT * FROM "venue_rooms"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "venue_id" = ${venueId}::uuid
          ORDER BY "name" ASC
        `;
        return rows.map(mapRoomRow);
      });
    },

    async createRoom(ctx, venueId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'create' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(venueId)) throw new NotFoundError('Venue not found.');
      const roomId = generateUuidV7();
      const now = new Date();
      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const venueRows = await tx.$queryRaw<Array<{ id: string; workspace_id: string; max_capacity: number | null }>>`
            SELECT "id", "workspace_id", "max_capacity"
            FROM "venues"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${venueId}::uuid
            LIMIT 1
          `;
          const venue = venueRows[0];
          if (!venue) throw new NotFoundError('Venue not found.');
          if (
            venue.max_capacity !== null &&
            input.capacity !== undefined &&
            input.capacity !== null &&
            input.capacity > Number(venue.max_capacity)
          ) {
            throw new ValidationError([
              {
                field: 'capacity',
                rule: 'EXCEEDS_VENUE_CAPACITY',
                message: `Room capacity (${input.capacity}) cannot exceed venue max capacity (${venue.max_capacity}).`,
              },
            ]);
          }

          await tx.$executeRaw`
            INSERT INTO "venue_rooms" (
              "id", "tenant_id", "workspace_id", "venue_id", "name", "code", "description",
              "floor", "capacity", "room_type", "status", "accessibility_notes", "amenities_jsonb",
              "created_at", "updated_at"
            ) VALUES (
              ${roomId}::uuid, ${ctx.tenantId}::uuid, ${venue.workspace_id}::uuid, ${venueId}::uuid,
              ${input.name}, ${input.code ?? null}, ${input.description ?? null},
              ${input.floor ?? null}, ${input.capacity ?? null}, ${input.roomType ?? 'SESSION_ROOM'},
              ${input.status ?? 'ACTIVE'}, ${input.accessibilityNotes ?? null},
              ${JSON.stringify(input.amenities ?? {})}::jsonb, ${now}, ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'VENUE_ROOM_CREATED', 'VENUE_ROOM', ${roomId}::uuid,
              ${JSON.stringify({ venueId, name: input.name, capacity: input.capacity ?? null })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;

          const created = await tx.$queryRaw<RawRoomRow[]>`
            SELECT * FROM "venue_rooms"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${roomId}::uuid LIMIT 1
          `;
          return mapRoomRow(created[0]!);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async updateRoom(ctx, venueId, roomId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(venueId) || !isValidEntityUuid(roomId)) {
        throw new NotFoundError('Venue room not found.');
      }
      const now = new Date();
      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const rows = await tx.$queryRaw<RawRoomRow[]>`
            SELECT * FROM "venue_rooms"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "venue_id" = ${venueId}::uuid AND "id" = ${roomId}::uuid
            LIMIT 1
          `;
          const existing = rows[0];
          if (!existing) throw new NotFoundError('Venue room not found.');

          const updated = await tx.$queryRaw<RawRoomRow[]>`
            UPDATE "venue_rooms"
            SET "name" = ${patch.name ?? existing.name},
                "code" = ${patch.code !== undefined ? patch.code : existing.code},
                "description" = ${patch.description !== undefined ? patch.description : existing.description},
                "floor" = ${patch.floor !== undefined ? patch.floor : existing.floor},
                "capacity" = ${patch.capacity !== undefined ? patch.capacity : existing.capacity},
                "room_type" = ${patch.roomType ?? existing.room_type},
                "status" = ${patch.status ?? existing.status},
                "accessibility_notes" = ${patch.accessibilityNotes !== undefined ? patch.accessibilityNotes : existing.accessibility_notes},
                "amenities_jsonb" = ${JSON.stringify(patch.amenities ?? existing.amenities_jsonb ?? {})}::jsonb,
                "archived_at" = ${patch.status === 'ARCHIVED' ? now : existing.archived_at},
                "updated_at" = ${now}
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${roomId}::uuid
            RETURNING *
          `;
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'VENUE_ROOM_UPDATED', 'VENUE_ROOM', ${roomId}::uuid,
              ${JSON.stringify({ updatedFields: Object.keys(patch) })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;
          return mapRoomRow(updated[0]!);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async archiveRoom(ctx, venueId, roomId, meta) {
      return this.updateRoom(ctx, venueId, roomId, { status: 'ARCHIVED' }, meta);
    },
  };
}
