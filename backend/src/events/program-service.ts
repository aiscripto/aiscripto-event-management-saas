import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { mapPrismaError } from '../database/repository.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import { ConflictError, NotFoundError, ServiceUnavailableError } from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from '../tenancy/authorization.ts';
import { toDbTenantContext, type TrustedTenantContext } from '../tenancy/context.ts';
import { normalizeEventSlug } from './constants.ts';
import {
  formatInstantInTimezone,
  getDateKeyInTimezone,
  getEventCalendarDays,
  type EventCalendarDay,
} from './timezone.ts';

export interface EventTrackRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly eventId: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string | null;
  readonly colorHex: string | null;
  readonly status: 'ACTIVE' | 'ARCHIVED';
  readonly sortOrder: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface SpeakerProfileRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly workspaceId: string;
  readonly photoFileId: string | null;
  readonly fullName: string;
  readonly title: string | null;
  readonly organization: string | null;
  readonly bio: string | null;
  readonly websiteUrl: string | null;
  readonly socialLinks: Record<string, unknown>;
  readonly expertiseTags: readonly string[];
  readonly privateEmail: string | null;
  readonly privateNotes: string | null;
  readonly status: 'ACTIVE' | 'ARCHIVED';
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface EventSpeakerRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly eventId: string;
  readonly speakerProfileId: string | null;
  readonly photoFileId: string | null;
  readonly fullName: string;
  readonly title: string | null;
  readonly organization: string | null;
  readonly bio: string | null;
  readonly websiteUrl: string | null;
  readonly socialLinks: Record<string, unknown>;
  readonly expertiseTags: readonly string[];
  readonly privateNotes: string | null;
  readonly isFeatured: boolean;
  readonly sortOrder: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface PublicSpeakerProjection {
  readonly id: string;
  readonly photoFileId: string | null;
  readonly fullName: string;
  readonly title: string | null;
  readonly organization: string | null;
  readonly bio: string | null;
  readonly websiteUrl: string | null;
  readonly socialLinks: Record<string, unknown>;
  readonly expertiseTags: readonly string[];
  readonly isFeatured: boolean;
  readonly sortOrder: number;
  readonly speakerRole?: string;
}

export interface AgendaSessionItem {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly sessionType: string;
  readonly status: string;
  readonly sortOrder: number;
  readonly trackId: string | null;
  readonly trackName: string | null;
  readonly trackColorHex: string | null;
  readonly roomId: string | null;
  readonly roomName: string | null;
  readonly startAt: Date;
  readonly endAt: Date;
  readonly dateKey: string;
  readonly formattedStart: string;
  readonly formattedEnd: string;
  readonly capacity: number | null;
  readonly speakers: readonly PublicSpeakerProjection[];
}

export interface EventAgendaPayload {
  readonly eventId: string;
  readonly title: string;
  readonly slug: string;
  readonly timezone: string;
  readonly status: string;
  readonly visibility: string;
  readonly tracks: readonly {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly description: string | null;
    readonly colorHex: string | null;
    readonly sortOrder: number;
  }[];
  readonly speakers: readonly PublicSpeakerProjection[];
  readonly days: readonly (EventCalendarDay & { readonly sessions: readonly AgendaSessionItem[] })[];
  readonly totalSessions: number;
}

interface RawTrackRow {
  id: string;
  tenant_id: string;
  event_id: string;
  slug: string;
  name: string;
  description: string | null;
  color_hex: string | null;
  status: string;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

interface RawSpeakerProfileRow {
  id: string;
  tenant_id: string;
  workspace_id: string;
  photo_file_id: string | null;
  full_name: string;
  title: string | null;
  organization: string | null;
  bio: string | null;
  website_url: string | null;
  social_links_jsonb: Record<string, unknown> | null;
  expertise_tags: string[] | null;
  private_email: string | null;
  private_notes: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
}

interface RawEventSpeakerRow {
  id: string;
  tenant_id: string;
  event_id: string;
  speaker_profile_id: string | null;
  photo_file_id: string | null;
  full_name: string;
  title: string | null;
  organization: string | null;
  bio: string | null;
  website_url: string | null;
  social_links_jsonb: Record<string, unknown> | null;
  expertise_tags: string[] | null;
  private_notes: string | null;
  is_featured: boolean;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

function mapTrack(r: RawTrackRow): EventTrackRecord {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    eventId: r.event_id,
    slug: String(r.slug),
    name: r.name,
    description: r.description,
    colorHex: r.color_hex,
    status: r.status as EventTrackRecord['status'],
    sortOrder: Number(r.sort_order),
    createdAt: new Date(r.created_at),
    updatedAt: new Date(r.updated_at),
  };
}

function mapSpeakerProfile(r: RawSpeakerProfileRow): SpeakerProfileRecord {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    workspaceId: r.workspace_id,
    photoFileId: r.photo_file_id,
    fullName: r.full_name,
    title: r.title,
    organization: r.organization,
    bio: r.bio,
    websiteUrl: r.website_url,
    socialLinks: r.social_links_jsonb ?? {},
    expertiseTags: Array.isArray(r.expertise_tags) ? r.expertise_tags : [],
    privateEmail: r.private_email,
    privateNotes: r.private_notes,
    status: r.status as SpeakerProfileRecord['status'],
    createdAt: new Date(r.created_at),
    updatedAt: new Date(r.updated_at),
  };
}

function mapEventSpeaker(r: RawEventSpeakerRow): EventSpeakerRecord {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    eventId: r.event_id,
    speakerProfileId: r.speaker_profile_id,
    photoFileId: r.photo_file_id,
    fullName: r.full_name,
    title: r.title,
    organization: r.organization,
    bio: r.bio,
    websiteUrl: r.website_url,
    socialLinks: r.social_links_jsonb ?? {},
    expertiseTags: Array.isArray(r.expertise_tags) ? r.expertise_tags : [],
    privateNotes: r.private_notes,
    isFeatured: Boolean(r.is_featured),
    sortOrder: Number(r.sort_order),
    createdAt: new Date(r.created_at),
    updatedAt: new Date(r.updated_at),
  };
}

function toPublicSpeaker(r: RawEventSpeakerRow, speakerRole?: string): PublicSpeakerProjection {
  return {
    id: r.id,
    photoFileId: r.photo_file_id,
    fullName: r.full_name,
    title: r.title,
    organization: r.organization,
    bio: r.bio,
    websiteUrl: r.website_url,
    socialLinks: r.social_links_jsonb ?? {},
    expertiseTags: Array.isArray(r.expertise_tags) ? r.expertise_tags : [],
    isFeatured: Boolean(r.is_featured),
    sortOrder: Number(r.sort_order),
    ...(speakerRole ? { speakerRole } : {}),
  };
}

export interface EventProgramService {
  // Tracks
  listTracks(ctx: TrustedTenantContext, eventId: string): Promise<readonly EventTrackRecord[]>;
  createTrack(
    ctx: TrustedTenantContext,
    eventId: string,
    input: { name: string; slug?: string; description?: string | null; colorHex?: string | null; sortOrder?: number },
    meta: AuthRequestMeta
  ): Promise<EventTrackRecord>;
  updateTrack(
    ctx: TrustedTenantContext,
    eventId: string,
    trackId: string,
    patch: { name?: string; description?: string | null; colorHex?: string | null; status?: 'ACTIVE' | 'ARCHIVED'; sortOrder?: number },
    meta: AuthRequestMeta
  ): Promise<EventTrackRecord>;
  deleteTrack(
    ctx: TrustedTenantContext,
    eventId: string,
    trackId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly deleted: true; readonly trackId: string }>;

  // Reusable Organization Speaker Profiles
  listSpeakerProfiles(
    ctx: TrustedTenantContext,
    opts?: { readonly q?: string; readonly includeArchived?: boolean }
  ): Promise<readonly SpeakerProfileRecord[]>;
  createSpeakerProfile(
    ctx: TrustedTenantContext,
    input: {
      fullName: string;
      title?: string | null;
      organization?: string | null;
      bio?: string | null;
      websiteUrl?: string | null;
      photoFileId?: string | null;
      socialLinks?: Record<string, unknown>;
      expertiseTags?: readonly string[];
      privateEmail?: string | null;
      privateNotes?: string | null;
    },
    meta: AuthRequestMeta
  ): Promise<SpeakerProfileRecord>;
  updateSpeakerProfile(
    ctx: TrustedTenantContext,
    profileId: string,
    patch: Partial<{
      fullName: string;
      title: string | null;
      organization: string | null;
      bio: string | null;
      websiteUrl: string | null;
      photoFileId: string | null;
      socialLinks: Record<string, unknown>;
      expertiseTags: readonly string[];
      privateEmail: string | null;
      privateNotes: string | null;
      status: 'ACTIVE' | 'ARCHIVED';
    }>,
    meta: AuthRequestMeta
  ): Promise<SpeakerProfileRecord>;

  // Event Speaker Associations
  listEventSpeakers(ctx: TrustedTenantContext, eventId: string): Promise<readonly EventSpeakerRecord[]>;
  addSpeakerToEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    input: {
      speakerProfileId?: string | null;
      fullName?: string;
      title?: string | null;
      organization?: string | null;
      bio?: string | null;
      websiteUrl?: string | null;
      photoFileId?: string | null;
      socialLinks?: Record<string, unknown>;
      expertiseTags?: readonly string[];
      privateNotes?: string | null;
      isFeatured?: boolean;
      sortOrder?: number;
    },
    meta: AuthRequestMeta
  ): Promise<EventSpeakerRecord>;
  updateEventSpeaker(
    ctx: TrustedTenantContext,
    eventId: string,
    speakerId: string,
    patch: Partial<{
      fullName: string;
      title: string | null;
      organization: string | null;
      bio: string | null;
      websiteUrl: string | null;
      isFeatured: boolean;
      sortOrder: number;
      privateNotes: string | null;
    }>,
    meta: AuthRequestMeta
  ): Promise<EventSpeakerRecord>;
  removeSpeakerFromEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    speakerId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly removed: true; readonly speakerId: string }>;

  // Session Speaker Assignment
  setSessionSpeakers(
    ctx: TrustedTenantContext,
    eventId: string,
    sessionId: string,
    assignments: readonly { readonly speakerId: string; readonly speakerRole?: string; readonly sortOrder?: number }[],
    meta: AuthRequestMeta
  ): Promise<readonly PublicSpeakerProjection[]>;

  // Agenda Assembly (Admin + Public)
  getEventAgenda(
    ctx: TrustedTenantContext,
    eventId: string,
    opts?: { readonly trackId?: string }
  ): Promise<EventAgendaPayload>;
  getPublicEventAgenda(
    orgSlug: string,
    eventSlug: string,
    opts?: { readonly trackId?: string }
  ): Promise<EventAgendaPayload & { readonly organizationName: string; readonly organizationSlug: string }>;
}

export function createEventProgramService(params: {
  prisma: PrismaDatabaseClient;
  logger: Logger;
}): EventProgramService {
  const { prisma, logger } = params;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError('Program service is unavailable because PostgreSQL is not configured.', 30);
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

  async function loadEvent(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    eventId: string
  ) {
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        workspace_id: string;
        title: string;
        slug: string;
        timezone: string;
        status: string;
        visibility: string;
        start_at: Date;
        end_at: Date;
      }>
    >`
      SELECT "id", "workspace_id", "title", "slug"::text AS "slug", "timezone", "status", "visibility", "start_at", "end_at"
      FROM "events"
      WHERE "tenant_id" = ${tenantId}::uuid AND "id" = ${eventId}::uuid AND "deleted_at" IS NULL
      LIMIT 1
    `;
    if (!rows[0]) throw new NotFoundError('Event not found.');
    return rows[0];
  }

  async function buildAgendaInsideTx(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    ev: {
      id: string;
      title: string;
      slug: string;
      timezone: string;
      status: string;
      visibility: string;
      start_at: Date;
      end_at: Date;
    },
    trackIdFilter?: string
  ): Promise<EventAgendaPayload> {
    const trackRows = await tx.$queryRaw<RawTrackRow[]>`
      SELECT "id", "tenant_id", "event_id", "slug"::text AS "slug", "name", "description",
             "color_hex", "status", "sort_order", "created_at", "updated_at"
      FROM "event_tracks"
      WHERE "tenant_id" = ${tenantId}::uuid AND "event_id" = ${ev.id}::uuid AND "status" = 'ACTIVE'
      ORDER BY "sort_order" ASC, "name" ASC
    `;

    const speakerRows = await tx.$queryRaw<RawEventSpeakerRow[]>`
      SELECT * FROM "event_speakers"
      WHERE "tenant_id" = ${tenantId}::uuid AND "event_id" = ${ev.id}::uuid
      ORDER BY "is_featured" DESC, "sort_order" ASC, "full_name" ASC
    `;
    const speakerById = new Map(speakerRows.map((s) => [s.id, s]));

    const sessRows = await tx.$queryRaw<
      Array<{
        id: string;
        title: string;
        description: string | null;
        session_type: string;
        status: string;
        sort_order: number;
        track_id: string | null;
        track_name: string | null;
        track_color_hex: string | null;
        room_id: string | null;
        room_name: string | null;
        resolved_room_name: string | null;
        start_at: Date;
        end_at: Date;
        capacity: number | null;
      }>
    >`
      SELECT
        s."id", s."title", s."description", s."session_type", s."status", s."sort_order",
        s."track_id", t."name" AS "track_name", t."color_hex" AS "track_color_hex",
        s."room_id", s."room_name", r."name" AS "resolved_room_name",
        s."start_at", s."end_at", s."capacity"
      FROM "event_sessions" s
      LEFT JOIN "event_tracks" t ON t."tenant_id" = s."tenant_id" AND t."id" = s."track_id"
      LEFT JOIN "venue_rooms" r ON r."tenant_id" = s."tenant_id" AND r."id" = s."room_id"
      WHERE s."tenant_id" = ${tenantId}::uuid
        AND s."event_id" = ${ev.id}::uuid
        AND s."status" <> 'CANCELLED'
        AND (${trackIdFilter ?? null}::uuid IS NULL OR s."track_id" = ${trackIdFilter ?? null}::uuid)
      ORDER BY s."start_at" ASC, s."sort_order" ASC, s."title" ASC
    `;

    const assignmentRows = await tx.$queryRaw<
      Array<{ session_id: string; speaker_id: string; speaker_role: string; sort_order: number }>
    >`
      SELECT "session_id", "speaker_id", "speaker_role", "sort_order"
      FROM "event_session_speakers"
      WHERE "tenant_id" = ${tenantId}::uuid
      ORDER BY "sort_order" ASC
    `;

    const speakersBySession = new Map<string, PublicSpeakerProjection[]>();
    for (const a of assignmentRows) {
      const sp = speakerById.get(a.speaker_id);
      if (!sp) continue;
      const list = speakersBySession.get(a.session_id) ?? [];
      list.push(toPublicSpeaker(sp, a.speaker_role));
      speakersBySession.set(a.session_id, list);
    }

    const sessions: AgendaSessionItem[] = sessRows.map((s) => {
      const startAt = new Date(s.start_at);
      const endAt = new Date(s.end_at);
      return {
        id: s.id,
        title: s.title,
        description: s.description,
        sessionType: s.session_type,
        status: s.status,
        sortOrder: Number(s.sort_order),
        trackId: s.track_id,
        trackName: s.track_name,
        trackColorHex: s.track_color_hex,
        roomId: s.room_id,
        roomName: s.resolved_room_name ?? s.room_name,
        startAt,
        endAt,
        dateKey: getDateKeyInTimezone(startAt, ev.timezone),
        formattedStart: formatInstantInTimezone(startAt, ev.timezone),
        formattedEnd: formatInstantInTimezone(endAt, ev.timezone),
        capacity: s.capacity !== null ? Number(s.capacity) : null,
        speakers: speakersBySession.get(s.id) ?? [],
      };
    });

    const calendarDays = getEventCalendarDays(new Date(ev.start_at), new Date(ev.end_at), ev.timezone);

    return {
      eventId: ev.id,
      title: ev.title,
      slug: String(ev.slug),
      timezone: ev.timezone,
      status: ev.status,
      visibility: ev.visibility,
      tracks: trackRows.map((t) => ({
        id: t.id,
        name: t.name,
        slug: String(t.slug),
        description: t.description,
        colorHex: t.color_hex,
        sortOrder: Number(t.sort_order),
      })),
      speakers: speakerRows.map((s) => toPublicSpeaker(s)),
      days: calendarDays.map((day) => ({
        ...day,
        sessions: sessions.filter((s) => s.dateKey === day.dateKey),
      })),
      totalSessions: sessions.length,
    };
  }

  return {
    async listTracks(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        await loadEvent(tx, ctx.tenantId, eventId);
        const rows = await tx.$queryRaw<RawTrackRow[]>`
          SELECT "id", "tenant_id", "event_id", "slug"::text AS "slug", "name", "description",
                 "color_hex", "status", "sort_order", "created_at", "updated_at"
          FROM "event_tracks"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid
          ORDER BY "sort_order" ASC, "name" ASC
        `;
        return rows.map(mapTrack);
      });
    },

    async createTrack(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      const trackId = generateUuidV7();
      const slug = normalizeEventSlug(input.slug ?? input.name) || `track-${trackId.slice(0, 8)}`;
      const now = new Date();
      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const ev = await loadEvent(tx, ctx.tenantId, eventId);
          await tx.$executeRaw`
            INSERT INTO "event_tracks" (
              "id", "tenant_id", "workspace_id", "event_id", "slug", "name", "description",
              "color_hex", "status", "sort_order", "created_at", "updated_at"
            ) VALUES (
              ${trackId}::uuid, ${ctx.tenantId}::uuid, ${ev.workspace_id}::uuid, ${eventId}::uuid,
              ${slug}::citext, ${input.name}, ${input.description ?? null},
              ${input.colorHex ?? null}, 'ACTIVE', ${input.sortOrder ?? 0}, ${now}, ${now}
            )
          `;
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'EVENT_TRACK_CREATED', 'EVENT_TRACK', ${trackId}::uuid,
              ${JSON.stringify({ eventId, slug, name: input.name })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;
          const rows = await tx.$queryRaw<RawTrackRow[]>`
            SELECT "id", "tenant_id", "event_id", "slug"::text AS "slug", "name", "description",
                   "color_hex", "status", "sort_order", "created_at", "updated_at"
            FROM "event_tracks" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${trackId}::uuid LIMIT 1
          `;
          return mapTrack(rows[0]!);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async updateTrack(ctx, eventId, trackId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(trackId)) {
        throw new NotFoundError('Event track not found.');
      }
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawTrackRow[]>`
          SELECT "id", "tenant_id", "event_id", "slug"::text AS "slug", "name", "description",
                 "color_hex", "status", "sort_order", "created_at", "updated_at"
          FROM "event_tracks"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid AND "id" = ${trackId}::uuid
          LIMIT 1
        `;
        const existing = rows[0];
        if (!existing) throw new NotFoundError('Event track not found.');
        await tx.$executeRaw`
          UPDATE "event_tracks"
          SET "name" = ${patch.name ?? existing.name},
              "description" = ${patch.description !== undefined ? patch.description : existing.description},
              "color_hex" = ${patch.colorHex !== undefined ? patch.colorHex : existing.color_hex},
              "status" = ${patch.status ?? existing.status},
              "sort_order" = ${patch.sortOrder ?? existing.sort_order},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${trackId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_TRACK_UPDATED', 'EVENT_TRACK', ${trackId}::uuid,
            ${JSON.stringify({ eventId, updatedFields: Object.keys(patch) })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        const updated = await tx.$queryRaw<RawTrackRow[]>`
          SELECT "id", "tenant_id", "event_id", "slug"::text AS "slug", "name", "description",
                 "color_hex", "status", "sort_order", "created_at", "updated_at"
          FROM "event_tracks" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${trackId}::uuid LIMIT 1
        `;
        return mapTrack(updated[0]!);
      });
    },

    async deleteTrack(ctx, eventId, trackId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(trackId)) {
        throw new NotFoundError('Event track not found.');
      }
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const deleted = await tx.$queryRaw<Array<{ id: string }>>`
          DELETE FROM "event_tracks"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid AND "id" = ${trackId}::uuid
          RETURNING "id"
        `;
        if (deleted.length === 0) throw new NotFoundError('Event track not found.');
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_TRACK_DELETED', 'EVENT_TRACK', ${trackId}::uuid,
            ${JSON.stringify({ eventId })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { deleted: true as const, trackId };
      });
    },

    async listSpeakerProfiles(ctx, opts = {}) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      const includeArchived = Boolean(opts.includeArchived);
      const searchLike = opts.q?.trim() ? `%${opts.q.trim().replace(/[\\%_]/g, (m) => `\\${m}`)}%` : null;
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawSpeakerProfileRow[]>`
          SELECT * FROM "speaker_profiles"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND (${includeArchived}::boolean = true OR "status" <> 'ARCHIVED')
            AND (${searchLike}::text IS NULL OR "full_name" ILIKE ${searchLike} ESCAPE '\\' OR COALESCE("organization",'') ILIKE ${searchLike} ESCAPE '\\')
          ORDER BY "full_name" ASC
          LIMIT 200
        `;
        return rows.map(mapSpeakerProfile);
      });
    },

    async createSpeakerProfile(ctx, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'create' }, logger);
      ensureConfigured();
      const profileId = generateUuidV7();
      const now = new Date();
      const tags = Array.from(new Set((input.expertiseTags ?? []).map((t) => t.trim()).filter(Boolean)));
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const workspaceId = await resolveWorkspaceId(tx, ctx);
        await tx.$executeRaw`
          INSERT INTO "speaker_profiles" (
            "id", "tenant_id", "workspace_id", "photo_file_id", "full_name", "title",
            "organization", "bio", "website_url", "social_links_jsonb", "expertise_tags",
            "private_email", "private_notes", "status", "created_at", "updated_at"
          ) VALUES (
            ${profileId}::uuid, ${ctx.tenantId}::uuid, ${workspaceId}::uuid,
            ${input.photoFileId ?? null}::uuid, ${input.fullName}, ${input.title ?? null},
            ${input.organization ?? null}, ${input.bio ?? null}, ${input.websiteUrl ?? null},
            ${JSON.stringify(input.socialLinks ?? {})}::jsonb, ${tags}::text[],
            ${input.privateEmail ?? null}, ${input.privateNotes ?? null}, 'ACTIVE', ${now}, ${now}
          )
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'SPEAKER_PROFILE_CREATED', 'SPEAKER_PROFILE', ${profileId}::uuid,
            ${JSON.stringify({ fullName: input.fullName })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        const rows = await tx.$queryRaw<RawSpeakerProfileRow[]>`
          SELECT * FROM "speaker_profiles" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${profileId}::uuid LIMIT 1
        `;
        return mapSpeakerProfile(rows[0]!);
      });
    },

    async updateSpeakerProfile(ctx, profileId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(profileId)) throw new NotFoundError('Speaker profile not found.');
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawSpeakerProfileRow[]>`
          SELECT * FROM "speaker_profiles" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${profileId}::uuid LIMIT 1
        `;
        const existing = rows[0];
        if (!existing) throw new NotFoundError('Speaker profile not found.');
        const nextTags =
          patch.expertiseTags !== undefined
            ? Array.from(new Set(patch.expertiseTags.map((t) => t.trim()).filter(Boolean)))
            : existing.expertise_tags ?? [];
        const updated = await tx.$queryRaw<RawSpeakerProfileRow[]>`
          UPDATE "speaker_profiles"
          SET "full_name" = ${patch.fullName ?? existing.full_name},
              "title" = ${patch.title !== undefined ? patch.title : existing.title},
              "organization" = ${patch.organization !== undefined ? patch.organization : existing.organization},
              "bio" = ${patch.bio !== undefined ? patch.bio : existing.bio},
              "website_url" = ${patch.websiteUrl !== undefined ? patch.websiteUrl : existing.website_url},
              "photo_file_id" = ${patch.photoFileId !== undefined ? patch.photoFileId : existing.photo_file_id}::uuid,
              "social_links_jsonb" = ${JSON.stringify(patch.socialLinks ?? existing.social_links_jsonb ?? {})}::jsonb,
              "expertise_tags" = ${nextTags}::text[],
              "private_email" = ${patch.privateEmail !== undefined ? patch.privateEmail : existing.private_email},
              "private_notes" = ${patch.privateNotes !== undefined ? patch.privateNotes : existing.private_notes},
              "status" = ${patch.status ?? existing.status},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${profileId}::uuid
          RETURNING *
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'SPEAKER_PROFILE_UPDATED', 'SPEAKER_PROFILE', ${profileId}::uuid,
            ${JSON.stringify({ updatedFields: Object.keys(patch).filter((k) => !k.startsWith('private')) })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return mapSpeakerProfile(updated[0]!);
      });
    },

    async listEventSpeakers(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        await loadEvent(tx, ctx.tenantId, eventId);
        const rows = await tx.$queryRaw<RawEventSpeakerRow[]>`
          SELECT * FROM "event_speakers"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid
          ORDER BY "is_featured" DESC, "sort_order" ASC, "full_name" ASC
        `;
        return rows.map(mapEventSpeaker);
      });
    },

    async addSpeakerToEvent(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      const speakerId = generateUuidV7();
      const now = new Date();
      try {
        return await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
          const ev = await loadEvent(tx, ctx.tenantId, eventId);
          let profile: RawSpeakerProfileRow | null = null;
          if (input.speakerProfileId) {
            const pRows = await tx.$queryRaw<RawSpeakerProfileRow[]>`
              SELECT * FROM "speaker_profiles"
              WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${input.speakerProfileId}::uuid
              LIMIT 1
            `;
            profile = pRows[0] ?? null;
            if (!profile) throw new NotFoundError('Referenced speaker profile was not found in this organization.');
          }

          const fullName = input.fullName ?? profile?.full_name;
          if (!fullName) {
            throw new ConflictError('Speaker fullName is required when speakerProfileId is not provided.');
          }

          const tags = Array.from(
            new Set(
              (input.expertiseTags ?? profile?.expertise_tags ?? []).map((t) => t.trim()).filter(Boolean)
            )
          );

          await tx.$executeRaw`
            INSERT INTO "event_speakers" (
              "id", "tenant_id", "workspace_id", "event_id", "speaker_profile_id", "photo_file_id",
              "full_name", "title", "organization", "bio", "website_url", "social_links_jsonb",
              "expertise_tags", "private_notes", "is_featured", "sort_order", "created_at", "updated_at"
            ) VALUES (
              ${speakerId}::uuid, ${ctx.tenantId}::uuid, ${ev.workspace_id}::uuid, ${eventId}::uuid,
              ${input.speakerProfileId ?? null}::uuid, ${input.photoFileId ?? profile?.photo_file_id ?? null}::uuid,
              ${fullName}, ${input.title !== undefined ? input.title : profile?.title ?? null},
              ${input.organization !== undefined ? input.organization : profile?.organization ?? null},
              ${input.bio !== undefined ? input.bio : profile?.bio ?? null},
              ${input.websiteUrl !== undefined ? input.websiteUrl : profile?.website_url ?? null},
              ${JSON.stringify(input.socialLinks ?? profile?.social_links_jsonb ?? {})}::jsonb,
              ${tags}::text[],
              ${input.privateNotes !== undefined ? input.privateNotes : profile?.private_notes ?? null},
              ${Boolean(input.isFeatured)}, ${input.sortOrder ?? 0}, ${now}, ${now}
            )
          `;

          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
              'EVENT_SPEAKER_ADDED', 'EVENT_SPEAKER', ${speakerId}::uuid,
              ${JSON.stringify({ eventId, speakerProfileId: input.speakerProfileId ?? null, fullName })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;

          const rows = await tx.$queryRaw<RawEventSpeakerRow[]>`
            SELECT * FROM "event_speakers" WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${speakerId}::uuid LIMIT 1
          `;
          return mapEventSpeaker(rows[0]!);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async updateEventSpeaker(ctx, eventId, speakerId, patch, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(speakerId)) {
        throw new NotFoundError('Event speaker not found.');
      }
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawEventSpeakerRow[]>`
          SELECT * FROM "event_speakers"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid AND "id" = ${speakerId}::uuid
          LIMIT 1
        `;
        const existing = rows[0];
        if (!existing) throw new NotFoundError('Event speaker not found.');
        const updated = await tx.$queryRaw<RawEventSpeakerRow[]>`
          UPDATE "event_speakers"
          SET "full_name" = ${patch.fullName ?? existing.full_name},
              "title" = ${patch.title !== undefined ? patch.title : existing.title},
              "organization" = ${patch.organization !== undefined ? patch.organization : existing.organization},
              "bio" = ${patch.bio !== undefined ? patch.bio : existing.bio},
              "website_url" = ${patch.websiteUrl !== undefined ? patch.websiteUrl : existing.website_url},
              "is_featured" = ${patch.isFeatured !== undefined ? patch.isFeatured : existing.is_featured},
              "sort_order" = ${patch.sortOrder ?? existing.sort_order},
              "private_notes" = ${patch.privateNotes !== undefined ? patch.privateNotes : existing.private_notes},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${speakerId}::uuid
          RETURNING *
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_SPEAKER_UPDATED', 'EVENT_SPEAKER', ${speakerId}::uuid,
            ${JSON.stringify({ eventId, updatedFields: Object.keys(patch).filter((k) => k !== 'privateNotes') })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return mapEventSpeaker(updated[0]!);
      });
    },

    async removeSpeakerFromEvent(ctx, eventId, speakerId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(speakerId)) {
        throw new NotFoundError('Event speaker not found.');
      }
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const deleted = await tx.$queryRaw<Array<{ id: string }>>`
          DELETE FROM "event_speakers"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid AND "id" = ${speakerId}::uuid
          RETURNING "id"
        `;
        if (deleted.length === 0) throw new NotFoundError('Event speaker not found.');
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_SPEAKER_REMOVED', 'EVENT_SPEAKER', ${speakerId}::uuid,
            ${JSON.stringify({ eventId })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { removed: true as const, speakerId };
      });
    },

    async setSessionSpeakers(ctx, eventId, sessionId, assignments, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId) || !isValidEntityUuid(sessionId)) {
        throw new NotFoundError('Event session not found.');
      }
      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const sess = await tx.$queryRaw<Array<{ id: string; workspace_id: string }>>`
          SELECT "id", "workspace_id" FROM "event_sessions"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid AND "id" = ${sessionId}::uuid
          LIMIT 1
        `;
        if (!sess[0]) throw new NotFoundError('Event session not found.');

        const speakerIds = Array.from(new Set(assignments.map((a) => a.speakerId)));
        const validSpeakers =
          speakerIds.length > 0
            ? await tx.$queryRaw<RawEventSpeakerRow[]>`
                SELECT * FROM "event_speakers"
                WHERE "tenant_id" = ${ctx.tenantId}::uuid
                  AND "event_id" = ${eventId}::uuid
                  AND "id" = ANY(${speakerIds}::uuid[])
              `
            : [];
        if (validSpeakers.length !== speakerIds.length) {
          throw new NotFoundError(
            'One or more speakers do not belong to this event or organization.'
          );
        }

        await tx.$executeRaw`
          DELETE FROM "event_session_speakers"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "session_id" = ${sessionId}::uuid
        `;

        const speakerMap = new Map(validSpeakers.map((s) => [s.id, s]));
        const result: PublicSpeakerProjection[] = [];
        for (let i = 0; i < assignments.length; i += 1) {
          const item = assignments[i]!;
          const role = item.speakerRole ?? 'SPEAKER';
          const order = item.sortOrder ?? i;
          await tx.$executeRaw`
            INSERT INTO "event_session_speakers" ("session_id", "speaker_id", "tenant_id", "workspace_id", "speaker_role", "sort_order")
            VALUES (${sessionId}::uuid, ${item.speakerId}::uuid, ${ctx.tenantId}::uuid, ${sess[0].workspace_id}::uuid, ${role}, ${order})
            ON CONFLICT ("session_id", "speaker_id") DO UPDATE SET "speaker_role" = EXCLUDED."speaker_role", "sort_order" = EXCLUDED."sort_order"
          `;
          const sp = speakerMap.get(item.speakerId);
          if (sp) result.push(toPublicSpeaker(sp, role));
        }

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'SESSION_SPEAKERS_UPDATED', 'EVENT_SESSION', ${sessionId}::uuid,
            ${JSON.stringify({ eventId, speakerCount: result.length })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return result;
      });
    },

    async getEventAgenda(ctx, eventId, opts = {}) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      const trackFilter = opts.trackId && isValidEntityUuid(opts.trackId) ? opts.trackId : undefined;
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const ev = await loadEvent(tx, ctx.tenantId, eventId);
        return buildAgendaInsideTx(tx, ctx.tenantId, ev, trackFilter);
      });
    },

    async getPublicEventAgenda(orgSlug, eventSlug, opts = {}) {
      ensureConfigured();
      const client = prisma.getClient();
      const rows = await client.$queryRaw<
        Array<{
          event_id: string;
          tenant_id: string;
          organization_name: string;
          organization_slug: string;
          event_slug: string;
          title: string;
          subtitle: string | null;
          summary: string | null;
          event_format: string;
          status: string;
          visibility: string;
          start_at: Date;
          end_at: Date;
          timezone: string;
        }>
      >`
        SELECT * FROM public.fn_lookup_public_event_for_agenda(${orgSlug.trim().toLowerCase()}::citext, ${eventSlug.trim().toLowerCase()}::citext)
      `;
      const found = rows[0];
      if (!found) {
        throw new NotFoundError('Public event agenda not found.');
      }

      const trackFilter = opts.trackId && isValidEntityUuid(opts.trackId) ? opts.trackId : undefined;
      const agenda = await withTenantContext(
        client,
        { tenantId: found.tenant_id, actorType: 'SYSTEM' },
        (tx) =>
          buildAgendaInsideTx(
            tx,
            found.tenant_id,
            {
              id: found.event_id,
              title: found.title,
              slug: found.event_slug,
              timezone: found.timezone,
              status: found.status,
              visibility: found.visibility,
              start_at: found.start_at,
              end_at: found.end_at,
            },
            trackFilter
          )
      );

      return {
        ...agenda,
        organizationName: found.organization_name,
        organizationSlug: found.organization_slug,
      };
    },
  };
}
