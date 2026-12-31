import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import { NotFoundError, ServiceUnavailableError } from '../errors/app-error.ts';
import type { ObjectStoragePort } from '../storage/storage.ts';
import { authorizeResourceOrThrow } from '../tenancy/authorization.ts';
import { toDbTenantContext, type TrustedTenantContext } from '../tenancy/context.ts';
import { computeAvailabilityStatus, type AvailabilityStatus } from './capacity-service.ts';
import { sanitizeEventHtml } from './constants.ts';

export interface PublicPageSponsor {
  readonly name: string;
  readonly tier: string;
  readonly websiteUrl?: string | null;
}

export interface PublicEventPageConfig {
  readonly accentColor: string;
  readonly backgroundStyle: 'light' | 'slate' | 'warm';
  readonly fontPair: 'modern' | 'editorial' | 'mono';
  readonly buttonStyle: 'solid' | 'outline' | 'pill';
  readonly ctaLabel: string;
  readonly showHero: boolean;
  readonly showAbout: boolean;
  readonly showSchedule: boolean;
  readonly showSpeakers: boolean;
  readonly showVenue: boolean;
  readonly showSponsors: boolean;
  readonly showRegistrationCta: boolean;
  readonly showFooter: boolean;
  readonly footerText: string | null;
  readonly sponsors: readonly PublicPageSponsor[];
}

export const DEFAULT_PUBLIC_PAGE_CONFIG: PublicEventPageConfig = {
  accentColor: '#2563EB',
  backgroundStyle: 'light',
  fontPair: 'modern',
  buttonStyle: 'solid',
  ctaLabel: 'Register for Event',
  showHero: true,
  showAbout: true,
  showSchedule: true,
  showSpeakers: true,
  showVenue: true,
  showSponsors: false,
  showRegistrationCta: true,
  showFooter: true,
  footerText: null,
  sponsors: [],
};

export function normalizePublicPageConfig(raw: unknown): PublicEventPageConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const bg =
    obj['backgroundStyle'] === 'slate' || obj['backgroundStyle'] === 'warm'
      ? obj['backgroundStyle']
      : 'light';
  const font =
    obj['fontPair'] === 'editorial' || obj['fontPair'] === 'mono' ? obj['fontPair'] : 'modern';
  const btn =
    obj['buttonStyle'] === 'outline' || obj['buttonStyle'] === 'pill' ? obj['buttonStyle'] : 'solid';
  const accent =
    typeof obj['accentColor'] === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj['accentColor'])
      ? obj['accentColor']
      : DEFAULT_PUBLIC_PAGE_CONFIG.accentColor;

  const rawSponsors = Array.isArray(obj['sponsors']) ? obj['sponsors'] : [];
  const sponsors: PublicPageSponsor[] = rawSponsors
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .slice(0, 24)
    .map((s) => ({
      name: typeof s['name'] === 'string' ? s['name'].slice(0, 120) : 'Sponsor',
      tier: typeof s['tier'] === 'string' ? s['tier'].slice(0, 40) : 'Partner',
      websiteUrl:
        typeof s['websiteUrl'] === 'string' && /^https?:\/\//i.test(s['websiteUrl'])
          ? s['websiteUrl'].slice(0, 512)
          : null,
    }));

  return {
    accentColor: accent,
    backgroundStyle: bg,
    fontPair: font,
    buttonStyle: btn,
    ctaLabel:
      typeof obj['ctaLabel'] === 'string' && obj['ctaLabel'].trim().length > 0
        ? obj['ctaLabel'].trim().slice(0, 60)
        : DEFAULT_PUBLIC_PAGE_CONFIG.ctaLabel,
    showHero: typeof obj['showHero'] === 'boolean' ? obj['showHero'] : true,
    showAbout: typeof obj['showAbout'] === 'boolean' ? obj['showAbout'] : true,
    showSchedule: typeof obj['showSchedule'] === 'boolean' ? obj['showSchedule'] : true,
    showSpeakers: typeof obj['showSpeakers'] === 'boolean' ? obj['showSpeakers'] : true,
    showVenue: typeof obj['showVenue'] === 'boolean' ? obj['showVenue'] : true,
    showSponsors: typeof obj['showSponsors'] === 'boolean' ? obj['showSponsors'] : false,
    showRegistrationCta:
      typeof obj['showRegistrationCta'] === 'boolean' ? obj['showRegistrationCta'] : true,
    showFooter: typeof obj['showFooter'] === 'boolean' ? obj['showFooter'] : true,
    footerText:
      typeof obj['footerText'] === 'string' && obj['footerText'].trim().length > 0
        ? obj['footerText'].trim().slice(0, 300)
        : null,
    sponsors,
  };
}

export interface DiscoverEventsQuery {
  readonly q?: string;
  readonly eventFormat?: string;
  readonly eventType?: string;
  readonly city?: string;
  readonly upcomingOnly?: boolean;
  readonly dateFrom?: Date;
  readonly dateTo?: Date;
  readonly sort?: 'START_ASC' | 'START_DESC' | 'RECENTLY_PUBLISHED';
  readonly page?: number;
  readonly limit?: number;
}

export interface PublicEventSummary {
  readonly eventId: string;
  readonly organizationName: string;
  readonly organizationSlug: string;
  readonly eventSlug: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly summary: string | null;
  readonly eventType: string;
  readonly eventFormat: string;
  readonly status: string;
  readonly registrationStatus: string;
  readonly availabilityStatus: AvailabilityStatus;
  readonly startAt: Date;
  readonly endAt: Date;
  readonly timezone: string;
  readonly capacity: number | null;
  readonly remainingCapacity: number | null;
  readonly bannerFileId: string | null;
  readonly accentColor: string | null;
  readonly tags: readonly string[];
  readonly publishedAt: Date | null;
  readonly city: string | null;
  readonly country: string | null;
}

export interface PublicEventPageDetail {
  readonly eventId: string;
  readonly organizationName: string;
  readonly organizationSlug: string;
  readonly eventSlug: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly summary: string | null;
  readonly descriptionHtml: string | null;
  readonly eventType: string;
  readonly eventFormat: string;
  readonly status: string;
  readonly visibility: 'PUBLIC' | 'UNLISTED';
  readonly registrationStatus: string;
  readonly availabilityStatus: AvailabilityStatus;
  readonly registrationEnabled: boolean;
  readonly startAt: Date;
  readonly endAt: Date;
  readonly timezone: string;
  readonly regOpenAt: Date | null;
  readonly regCloseAt: Date | null;
  readonly capacity: number | null;
  readonly remainingCapacity: number | null;
  readonly allowWaitlist: boolean;
  readonly bannerFileId: string | null;
  readonly logoFileId: string | null;
  readonly tags: readonly string[];
  readonly publishedAt: Date | null;
  readonly organizer: {
    readonly name: string;
    readonly contactEmail: string | null;
    readonly websiteUrl: string | null;
    readonly socialLinks: Record<string, string | null>;
  };
  readonly venue: {
    readonly name: string | null;
    readonly address: Record<string, unknown> | null;
    readonly accessibilityNotes: string | null;
    readonly virtualDescription: string | null;
  };
  readonly categories: ReadonlyArray<{ readonly id: string; readonly name: string; readonly slug: string }>;
  readonly tracks: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly description: string | null;
    readonly colorHex: string | null;
  }>;
  readonly sessions: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly description: string | null;
    readonly sessionType: string;
    readonly startAt: Date;
    readonly endAt: Date;
    readonly trackId: string | null;
    readonly roomName: string | null;
  }>;
  readonly speakers: ReadonlyArray<{
    readonly id: string;
    readonly fullName: string;
    readonly title: string | null;
    readonly organization: string | null;
    readonly bio: string | null;
    readonly photoFileId: string | null;
    readonly websiteUrl: string | null;
    readonly socialLinks: Record<string, unknown>;
    readonly expertiseTags: readonly string[];
    readonly isFeatured: boolean;
  }>;
  readonly registrationCategories: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly description: string | null;
    readonly categoryType: string;
    readonly remainingQuantity: number | null;
  }>;
  readonly pageConfig: PublicEventPageConfig;
}

export interface PublicEventService {
  discoverEvents(query: DiscoverEventsQuery): Promise<{
    readonly items: readonly PublicEventSummary[];
    readonly pagination: {
      readonly page: number;
      readonly limit: number;
      readonly total: number;
      readonly totalPages: number;
    };
  }>;
  getPublicEventPage(orgSlug: string, eventSlug: string): Promise<PublicEventPageDetail>;
  getPublicEventMedia(
    orgSlug: string,
    eventSlug: string,
    fileId: string
  ): Promise<{ readonly buffer: Buffer; readonly mimeType: string }>;
  getPublicSitemapEntries(): Promise<
    ReadonlyArray<{ readonly orgSlug: string; readonly eventSlug: string; readonly updatedAt: Date }>
  >;
  getPublicPageConfig(ctx: TrustedTenantContext, eventId: string): Promise<PublicEventPageConfig>;
  updatePublicPageConfig(
    ctx: TrustedTenantContext,
    eventId: string,
    input: Partial<PublicEventPageConfig>,
    meta: AuthRequestMeta
  ): Promise<PublicEventPageConfig>;
}

export function createPublicEventService(deps: {
  readonly prisma: PrismaDatabaseClient;
  readonly storage: ObjectStoragePort | null;
  readonly logger: Logger;
}): PublicEventService {
  const { prisma, storage, logger } = deps;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError('Database is not configured.');
    }
  }

  return {
    async discoverEvents(query) {
      ensureConfigured();
      const page = Math.max(1, query.page ?? 1);
      const limit = Math.min(48, Math.max(1, query.limit ?? 12));
      const offset = (page - 1) * limit;
      const sort = query.sort ?? 'START_ASC';

      const rows = await prisma.getClient().$queryRaw<
        Array<{
          event_id: string;
          organization_name: string;
          organization_slug: string;
          event_slug: string;
          title: string;
          subtitle: string | null;
          summary: string | null;
          event_type: string;
          event_format: string;
          status: string;
          registration_status: string;
          start_at: Date;
          end_at: Date;
          timezone: string;
          reg_open_at: Date | null;
          reg_close_at: Date | null;
          capacity: number | null;
          reserved_capacity: number;
          occupied_capacity: number;
          allow_waitlist: boolean;
          banner_file_id: string | null;
          branding_jsonb: Record<string, unknown> | null;
          tags: string[];
          published_at: Date | null;
          city: string | null;
          country: string | null;
          total_count: bigint;
        }>
      >`
        SELECT * FROM public.fn_discover_public_events(
          ${query.q ?? null}::text,
          ${query.eventFormat ?? null}::varchar,
          ${query.eventType ?? null}::varchar,
          ${query.city ?? null}::text,
          ${Boolean(query.upcomingOnly)}::boolean,
          ${query.dateFrom ?? null}::timestamptz,
          ${query.dateTo ?? null}::timestamptz,
          ${sort}::varchar,
          ${limit}::integer,
          ${offset}::integer
        )
      `;

      const total = rows[0] ? Number(rows[0].total_count) : 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));

      const items: PublicEventSummary[] = rows.map((r) => {
        const committed = Number(r.reserved_capacity) + Number(r.occupied_capacity);
        const remainingCapacity =
          r.capacity === null ? null : Math.max(0, Number(r.capacity) - committed);
        const availabilityStatus = computeAvailabilityStatus({
          eventStatus: r.status,
          registrationStatus: r.registration_status,
          totalCapacity: r.capacity,
          committedCapacity: committed,
          allowWaitlist: r.allow_waitlist,
          regOpenAt: r.reg_open_at,
          regCloseAt: r.reg_close_at,
        });
        const branding =
          r.branding_jsonb && typeof r.branding_jsonb === 'object' ? r.branding_jsonb : {};
        return {
          eventId: r.event_id,
          organizationName: r.organization_name,
          organizationSlug: r.organization_slug,
          eventSlug: r.event_slug,
          title: r.title,
          subtitle: r.subtitle,
          summary: r.summary,
          eventType: r.event_type,
          eventFormat: r.event_format,
          status: r.status,
          registrationStatus: r.registration_status,
          availabilityStatus,
          startAt: new Date(r.start_at),
          endAt: new Date(r.end_at),
          timezone: r.timezone,
          capacity: r.capacity,
          remainingCapacity,
          bannerFileId: r.banner_file_id,
          accentColor: typeof branding['accentColor'] === 'string' ? branding['accentColor'] : null,
          tags: Array.isArray(r.tags) ? r.tags : [],
          publishedAt: r.published_at ? new Date(r.published_at) : null,
          city: r.city,
          country: r.country,
        };
      });

      return {
        items,
        pagination: { page, limit, total, totalPages },
      };
    },

    async getPublicEventPage(orgSlug, eventSlug) {
      ensureConfigured();
      const cleanOrg = orgSlug.trim().toLowerCase();
      const cleanEvent = eventSlug.trim().toLowerCase();
      if (!cleanOrg || !cleanEvent) {
        throw new NotFoundError('Public event not found.');
      }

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
          description_html: string | null;
          event_type: string;
          event_format: string;
          status: string;
          visibility: 'PUBLIC' | 'UNLISTED';
          registration_status: string;
          start_at: Date;
          end_at: Date;
          timezone: string;
          reg_open_at: Date | null;
          reg_close_at: Date | null;
          capacity: number | null;
          reserved_capacity: number;
          occupied_capacity: number;
          allow_waitlist: boolean;
          banner_file_id: string | null;
          branding_jsonb: Record<string, unknown> | null;
          organizer_meta_jsonb: Record<string, unknown> | null;
          location_details_jsonb: Record<string, unknown> | null;
          tags: string[];
          published_at: Date | null;
          venue_name: string | null;
          venue_address_jsonb: Record<string, unknown> | null;
          venue_accessibility_notes: string | null;
          public_page_config_jsonb: Record<string, unknown> | null;
          registration_enabled: boolean;
        }>
      >`
        SELECT * FROM public.fn_lookup_public_event(${cleanOrg}::citext, ${cleanEvent}::citext)
      `;

      const found = rows[0];
      if (!found) {
        throw new NotFoundError('Public event not found.');
      }

      const tenantDetails = await withTenantContext(
        client,
        { tenantId: found.tenant_id, actorType: 'SYSTEM' },
        async (tx) => {
          const categories = await tx.$queryRaw<
            Array<{ id: string; name: string; slug: string }>
          >`
            SELECT c."id", c."name", c."slug"::text AS "slug"
            FROM "event_category_links" l
            JOIN "event_categories" c
              ON c."tenant_id" = l."tenant_id" AND c."id" = l."category_id"
            WHERE l."tenant_id" = ${found.tenant_id}::uuid
              AND l."event_id" = ${found.event_id}::uuid
            ORDER BY c."name" ASC
          `;

          const tracks = await tx.$queryRaw<
            Array<{
              id: string;
              name: string;
              slug: string;
              description: string | null;
              color_hex: string | null;
            }>
          >`
            SELECT "id", "name", "slug"::text AS "slug", "description", "color_hex"
            FROM "event_tracks"
            WHERE "tenant_id" = ${found.tenant_id}::uuid
              AND "event_id" = ${found.event_id}::uuid
              AND "status" = 'ACTIVE'
            ORDER BY "sort_order" ASC, "name" ASC
          `;

          const sessions = await tx.$queryRaw<
            Array<{
              id: string;
              title: string;
              description: string | null;
              session_type: string;
              start_at: Date;
              end_at: Date;
              track_id: string | null;
              room_name: string | null;
            }>
          >`
            SELECT "id", "title", "description", "session_type", "start_at", "end_at", "track_id", "room_name"
            FROM "event_sessions"
            WHERE "tenant_id" = ${found.tenant_id}::uuid
              AND "event_id" = ${found.event_id}::uuid
              AND "status" IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED')
            ORDER BY "start_at" ASC, "sort_order" ASC
          `;

          const speakers = await tx.$queryRaw<
            Array<{
              id: string;
              full_name: string;
              title: string | null;
              organization: string | null;
              bio: string | null;
              photo_file_id: string | null;
              website_url: string | null;
              social_links_jsonb: Record<string, unknown> | null;
              expertise_tags: string[];
              is_featured: boolean;
            }>
          >`
            SELECT
              es."id",
              COALESCE(sp."full_name", es."full_name") AS "full_name",
              COALESCE(sp."title", es."title") AS "title",
              COALESCE(sp."organization", es."organization") AS "organization",
              COALESCE(sp."bio", es."bio") AS "bio",
              COALESCE(sp."photo_file_id", es."photo_file_id") AS "photo_file_id",
              sp."website_url",
              COALESCE(sp."social_links_jsonb", es."social_links_jsonb", '{}'::jsonb) AS "social_links_jsonb",
              COALESCE(sp."expertise_tags", '{}'::text[]) AS "expertise_tags",
              es."is_featured"
            FROM "event_speakers" es
            LEFT JOIN "speaker_profiles" sp
              ON sp."tenant_id" = es."tenant_id" AND sp."id" = es."speaker_profile_id"
            WHERE es."tenant_id" = ${found.tenant_id}::uuid
              AND es."event_id" = ${found.event_id}::uuid
            ORDER BY es."is_featured" DESC, es."sort_order" ASC, es."full_name" ASC
          `;

          const regCategories = await tx.$queryRaw<
            Array<{
              id: string;
              label: string;
              description: string | null;
              category_type: string;
              max_quantity: number | null;
              reserved_quantity: number;
              occupied_quantity: number;
            }>
          >`
            SELECT "id", "label", "description", "category_type", "max_quantity", "reserved_quantity", "occupied_quantity"
            FROM "event_registration_categories"
            WHERE "tenant_id" = ${found.tenant_id}::uuid
              AND "event_id" = ${found.event_id}::uuid
              AND "is_active" = true
              AND "visibility" = 'PUBLIC'
            ORDER BY "sort_order" ASC, "created_at" ASC
          `;

          return { categories, tracks, sessions, speakers, regCategories };
        }
      );

      const committed = Number(found.reserved_capacity) + Number(found.occupied_capacity);
      const remainingCapacity =
        found.capacity === null ? null : Math.max(0, Number(found.capacity) - committed);
      const availabilityStatus = computeAvailabilityStatus({
        eventStatus: found.status,
        registrationStatus: found.registration_status,
        totalCapacity: found.capacity,
        committedCapacity: committed,
        allowWaitlist: found.allow_waitlist,
        regOpenAt: found.reg_open_at ? new Date(found.reg_open_at) : null,
        regCloseAt: found.reg_close_at ? new Date(found.reg_close_at) : null,
      });

      const branding =
        found.branding_jsonb && typeof found.branding_jsonb === 'object'
          ? found.branding_jsonb
          : {};
      const orgMeta =
        found.organizer_meta_jsonb && typeof found.organizer_meta_jsonb === 'object'
          ? found.organizer_meta_jsonb
          : {};
      const rawLoc =
        found.location_details_jsonb && typeof found.location_details_jsonb === 'object'
          ? found.location_details_jsonb
          : {};
      const { privateAccessNotes: _omitted, ...publicLoc } = rawLoc;

      const socialRaw =
        orgMeta['socialLinks'] && typeof orgMeta['socialLinks'] === 'object'
          ? (orgMeta['socialLinks'] as Record<string, unknown>)
          : {};

      const pageConfig = normalizePublicPageConfig({
        ...(typeof branding['accentColor'] === 'string'
          ? { accentColor: branding['accentColor'] }
          : {}),
        ...(found.public_page_config_jsonb ?? {}),
      });

      return {
        eventId: found.event_id,
        organizationName: found.organization_name,
        organizationSlug: found.organization_slug,
        eventSlug: found.event_slug,
        title: found.title,
        subtitle: found.subtitle,
        summary: found.summary,
        descriptionHtml: found.description_html ? sanitizeEventHtml(found.description_html) : null,
        eventType: found.event_type,
        eventFormat: found.event_format,
        status: found.status,
        visibility: found.visibility,
        registrationStatus: found.registration_status,
        availabilityStatus,
        registrationEnabled: found.registration_enabled,
        startAt: new Date(found.start_at),
        endAt: new Date(found.end_at),
        timezone: found.timezone,
        regOpenAt: found.reg_open_at ? new Date(found.reg_open_at) : null,
        regCloseAt: found.reg_close_at ? new Date(found.reg_close_at) : null,
        capacity: found.capacity,
        remainingCapacity,
        allowWaitlist: found.allow_waitlist,
        bannerFileId: found.banner_file_id,
        logoFileId: typeof branding['logoFileId'] === 'string' ? branding['logoFileId'] : null,
        tags: Array.isArray(found.tags) ? found.tags : [],
        publishedAt: found.published_at ? new Date(found.published_at) : null,
        organizer: {
          name:
            typeof orgMeta['organizerName'] === 'string' && orgMeta['organizerName'].trim()
              ? orgMeta['organizerName']
              : found.organization_name,
          contactEmail:
            typeof orgMeta['contactEmail'] === 'string' ? orgMeta['contactEmail'] : null,
          websiteUrl: typeof orgMeta['websiteUrl'] === 'string' ? orgMeta['websiteUrl'] : null,
          socialLinks: {
            linkedin: typeof socialRaw['linkedin'] === 'string' ? socialRaw['linkedin'] : null,
            x: typeof socialRaw['x'] === 'string' ? socialRaw['x'] : null,
            instagram: typeof socialRaw['instagram'] === 'string' ? socialRaw['instagram'] : null,
            youtube: typeof socialRaw['youtube'] === 'string' ? socialRaw['youtube'] : null,
          },
        },
        venue: {
          name:
            found.venue_name ??
            (typeof publicLoc['venueName'] === 'string' ? publicLoc['venueName'] : null),
          address: found.venue_address_jsonb ?? (Object.keys(publicLoc).length > 0 ? publicLoc : null),
          accessibilityNotes: found.venue_accessibility_notes,
          virtualDescription:
            typeof publicLoc['virtualDescription'] === 'string'
              ? publicLoc['virtualDescription']
              : null,
        },
        categories: tenantDetails.categories,
        tracks: tenantDetails.tracks.map((t) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          description: t.description,
          colorHex: t.color_hex,
        })),
        sessions: tenantDetails.sessions.map((s) => ({
          id: s.id,
          title: s.title,
          description: s.description,
          sessionType: s.session_type,
          startAt: new Date(s.start_at),
          endAt: new Date(s.end_at),
          trackId: s.track_id,
          roomName: s.room_name,
        })),
        speakers: tenantDetails.speakers.map((sp) => ({
          id: sp.id,
          fullName: sp.full_name,
          title: sp.title,
          organization: sp.organization,
          bio: sp.bio,
          photoFileId: sp.photo_file_id,
          websiteUrl: sp.website_url,
          socialLinks: sp.social_links_jsonb ?? {},
          expertiseTags: Array.isArray(sp.expertise_tags) ? sp.expertise_tags : [],
          isFeatured: sp.is_featured,
        })),
        registrationCategories: tenantDetails.regCategories.map((c) => ({
          id: c.id,
          label: c.label,
          description: c.description,
          categoryType: c.category_type,
          remainingQuantity:
            c.max_quantity === null
              ? null
              : Math.max(0, Number(c.max_quantity) - Number(c.reserved_quantity) - Number(c.occupied_quantity)),
        })),
        pageConfig,
      };
    },

    async getPublicEventMedia(orgSlug, eventSlug, fileId) {
      ensureConfigured();
      if (!storage || !isValidEntityUuid(fileId)) {
        throw new NotFoundError('Public media asset not found.');
      }

      const client = prisma.getClient();
      const rows = await client.$queryRaw<
        Array<{
          event_id: string;
          tenant_id: string;
          banner_file_id: string | null;
          branding_jsonb: Record<string, unknown> | null;
        }>
      >`
        SELECT "event_id", "tenant_id", "banner_file_id", "branding_jsonb"
        FROM public.fn_lookup_public_event(${orgSlug.trim().toLowerCase()}::citext, ${eventSlug.trim().toLowerCase()}::citext)
      `;
      const found = rows[0];
      if (!found) {
        throw new NotFoundError('Public media asset not found.');
      }

      const branding =
        found.branding_jsonb && typeof found.branding_jsonb === 'object'
          ? found.branding_jsonb
          : {};
      const allowedIds = new Set<string>();
      if (found.banner_file_id) allowedIds.add(found.banner_file_id);
      if (typeof branding['logoFileId'] === 'string') allowedIds.add(branding['logoFileId']);
      if (Array.isArray(branding['galleryFileIds'])) {
        for (const id of branding['galleryFileIds']) {
          if (typeof id === 'string') allowedIds.add(id);
        }
      }

      const fileObj = await withTenantContext(
        client,
        { tenantId: found.tenant_id, actorType: 'SYSTEM' },
        async (tx) => {
          if (!allowedIds.has(fileId)) {
            const speakerPhoto = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT es."id"
              FROM "event_speakers" es
              LEFT JOIN "speaker_profiles" sp
                ON sp."tenant_id" = es."tenant_id" AND sp."id" = es."speaker_profile_id"
              WHERE es."tenant_id" = ${found.tenant_id}::uuid
                AND es."event_id" = ${found.event_id}::uuid
                AND (es."photo_file_id" = ${fileId}::uuid OR sp."photo_file_id" = ${fileId}::uuid)
              LIMIT 1
            `;
            if (!speakerPhoto[0]) return null;
          }

          const files = await tx.$queryRaw<
            Array<{ object_key: string; detected_mime: string | null; declared_mime: string }>
          >`
            SELECT "object_key", "detected_mime", "declared_mime"
            FROM "file_objects"
            WHERE "tenant_id" = ${found.tenant_id}::uuid
              AND "id" = ${fileId}::uuid
            LIMIT 1
          `;
          return files[0] ?? null;
        }
      );

      if (!fileObj) {
        throw new NotFoundError('Public media asset not found.');
      }
      const downloaded = await storage.download(found.tenant_id, fileObj.object_key);
      return {
        buffer: downloaded.data,
        mimeType: fileObj.detected_mime ?? fileObj.declared_mime,
      };
    },

    async getPublicSitemapEntries() {
      ensureConfigured();
      const rows = await prisma.getClient().$queryRaw<
        Array<{
          organization_slug: string;
          event_slug: string;
          published_at: Date | null;
          start_at: Date;
        }>
      >`
        SELECT "organization_slug", "event_slug", "published_at", "start_at"
        FROM public.fn_discover_public_events(NULL, NULL, NULL, NULL, FALSE, NULL, NULL, 'RECENTLY_PUBLISHED', 100, 0)
      `;
      return rows.map((r) => ({
        orgSlug: r.organization_slug,
        eventSlug: r.event_slug,
        updatedAt: r.published_at ? new Date(r.published_at) : new Date(r.start_at),
      }));
    },

    async getPublicPageConfig(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<
          Array<{
            branding_jsonb: Record<string, unknown> | null;
            public_page_config_jsonb: Record<string, unknown> | null;
          }>
        >`
          SELECT e."branding_jsonb", es."public_page_config_jsonb"
          FROM "events" e
          LEFT JOIN "event_settings" es
            ON es."tenant_id" = e."tenant_id" AND es."event_id" = e."id"
          WHERE e."tenant_id" = ${ctx.tenantId}::uuid
            AND e."id" = ${eventId}::uuid
            AND e."deleted_at" IS NULL
          LIMIT 1
        `;
        const row = rows[0];
        if (!row) throw new NotFoundError('Event not found.');
        const branding = row.branding_jsonb ?? {};
        return normalizePublicPageConfig({
          ...(typeof branding['accentColor'] === 'string'
            ? { accentColor: branding['accentColor'] }
            : {}),
          ...(row.public_page_config_jsonb ?? {}),
        });
      });
    },

    async updatePublicPageConfig(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const now = new Date();
      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const existing = await tx.$queryRaw<
          Array<{
            workspace_id: string;
            public_page_config_jsonb: Record<string, unknown> | null;
          }>
        >`
          SELECT e."workspace_id", es."public_page_config_jsonb"
          FROM "events" e
          LEFT JOIN "event_settings" es
            ON es."tenant_id" = e."tenant_id" AND es."event_id" = e."id"
          WHERE e."tenant_id" = ${ctx.tenantId}::uuid
            AND e."id" = ${eventId}::uuid
            AND e."deleted_at" IS NULL
          LIMIT 1
        `;
        const row = existing[0];
        if (!row) throw new NotFoundError('Event not found.');

        const merged = normalizePublicPageConfig({
          ...(row.public_page_config_jsonb ?? {}),
          ...input,
        });

        await tx.$executeRaw`
          INSERT INTO "event_settings" (
            "id", "tenant_id", "workspace_id", "event_id", "public_page_config_jsonb", "updated_at"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${row.workspace_id}::uuid, ${eventId}::uuid,
            ${JSON.stringify(merged)}::jsonb, ${now}
          )
          ON CONFLICT ("tenant_id", "event_id")
          DO UPDATE SET
            "public_page_config_jsonb" = EXCLUDED."public_page_config_jsonb",
            "updated_at" = EXCLUDED."updated_at"
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            'EVENT_PUBLIC_PAGE_CONFIG_UPDATED', 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ accentColor: merged.accentColor, backgroundStyle: merged.backgroundStyle })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return merged;
      });
    },
  };
}
