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
import { QUEUE_NAMES, type QueueManager } from '../queue/queue.ts';
import { authorizeResourceOrThrow } from '../tenancy/authorization.ts';
import { toDbTenantContext, type TrustedTenantContext } from '../tenancy/context.ts';
import {
  EVENT_AUDIT_ACTIONS,
  EVENT_FORMATS,
  EVENT_VISIBILITIES,
  isValidIanaTimezone,
  VALID_EVENT_STATUS_TRANSITIONS,
  VALID_REGISTRATION_STATUS_BY_EVENT_STATUS,
  type EventFormat,
  type EventRegistrationStatus,
  type EventStatus,
  type EventVisibility,
} from './constants.ts';
import type {
  CancelEventInput,
  PublishEventInput,
  SchedulePublishInput,
  TransitionEventStatusInput,
  UnpublishEventInput,
  UpdateRegistrationStatusInput,
} from './schemas.ts';

export interface PublishCheckItem {
  readonly code: string;
  readonly label: string;
  readonly passed: boolean;
  readonly message: string;
}

export interface PublishChecklistReport {
  readonly eventId: string;
  readonly ready: boolean;
  readonly checks: readonly PublishCheckItem[];
}

export interface EventStatusHistoryRecord {
  readonly id: string;
  readonly eventId: string;
  readonly actorUserId: string | null;
  readonly fromStatus: string | null;
  readonly toStatus: string;
  readonly reason: string | null;
  readonly checklistSnapshot: Record<string, unknown>;
  readonly occurredAt: Date;
}

export interface EventLifecycleDomainEvent {
  readonly idempotencyKey: string;
  readonly eventType: string;
  readonly tenantId: string;
  readonly workspaceId: string;
  readonly eventId: string;
  readonly actorUserId: string | null;
  readonly fromStatus: string | null;
  readonly toStatus: string;
  readonly occurredAt: string;
  readonly payload: Record<string, unknown>;
}

export interface EventPublicationPreview {
  readonly isPreview: true;
  readonly isPubliclyAccessible: boolean;
  readonly eventId: string;
  readonly slug: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly summary: string | null;
  readonly descriptionHtml: string | null;
  readonly eventType: string;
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
  readonly bannerFileId: string | null;
  readonly branding: Record<string, unknown>;
  readonly organizerMeta: Record<string, unknown>;
  readonly publicLocation: Record<string, unknown>;
  readonly checklist: PublishChecklistReport;
}

export interface LifecycleTransitionResult {
  readonly eventId: string;
  readonly status: EventStatus;
  readonly registrationStatus: EventRegistrationStatus;
  readonly publishedAt: Date | null;
  readonly scheduledPublishAt: Date | null;
  readonly cancelledAt: Date | null;
  readonly cancelReason: string | null;
  readonly unpublishedAt: Date | null;
  readonly lockVersion: number;
  readonly domainEventEmitted: boolean;
  readonly scheduledJobEnqueued?: boolean;
}

interface RawLifecycleEventRow {
  id: string;
  tenant_id: string;
  workspace_id: string;
  venue_id: string | null;
  slug: string;
  title: string;
  subtitle: string | null;
  event_type: string;
  summary: string | null;
  description_html: string | null;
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
  scheduled_publish_at: Date | null;
  cancelled_at: Date | null;
  cancel_reason: string | null;
  unpublished_at: Date | null;
  last_lifecycle_job_key: string | null;
  archived_at: Date | null;
  lock_version: number;
}

export function evaluatePublishChecklistForRow(row: RawLifecycleEventRow): PublishChecklistReport {
  const loc = (row.location_details_jsonb ?? {}) as Record<string, unknown>;
  const hasPhysical =
    Boolean(row.venue_id) ||
    (typeof loc['venueName'] === 'string' &&
      loc['venueName'].trim().length >= 2 &&
      typeof loc['city'] === 'string' &&
      loc['city'].trim().length >= 2);
  const hasVirtual =
    Boolean(row.virtual_join_url && row.virtual_join_url.trim().length > 0) ||
    (typeof loc['virtualPlatform'] === 'string' && loc['virtualPlatform'].trim().length >= 2);

  let locationPassed = false;
  let locationMsg = 'Required venue or virtual location is configured.';
  if (row.event_format === 'IN_PERSON') {
    locationPassed = hasPhysical;
    if (!locationPassed) {
      locationMsg = 'In-person events require an assigned venue or venue name + city.';
    }
  } else if (row.event_format === 'VIRTUAL') {
    locationPassed = hasVirtual;
    if (!locationPassed) {
      locationMsg = 'Virtual events require a virtual join URL or virtual platform.';
    }
  } else if (row.event_format === 'HYBRID') {
    locationPassed = hasPhysical && hasVirtual;
    if (!locationPassed) {
      locationMsg = 'Hybrid events require both a physical venue and virtual delivery details.';
    }
  }

  const startMs = new Date(row.start_at).getTime();
  const endMs = new Date(row.end_at).getTime();
  const regWindowValid =
    !row.reg_open_at ||
    !row.reg_close_at ||
    new Date(row.reg_close_at).getTime() > new Date(row.reg_open_at).getTime();

  const checks: PublishCheckItem[] = [
    {
      code: 'TITLE_VALID',
      label: 'Event name',
      passed: typeof row.title === 'string' && row.title.trim().length >= 3,
      message:
        typeof row.title === 'string' && row.title.trim().length >= 3
          ? 'Event name is present.'
          : 'Event name must be at least 3 characters.',
    },
    {
      code: 'DESCRIPTION_PRESENT',
      label: 'Event description or summary',
      passed:
        (typeof row.summary === 'string' && row.summary.trim().length >= 5) ||
        (typeof row.description_html === 'string' && row.description_html.trim().length >= 10),
      message:
        (typeof row.summary === 'string' && row.summary.trim().length >= 5) ||
        (typeof row.description_html === 'string' && row.description_html.trim().length >= 10)
          ? 'Event summary/description is configured.'
          : 'Provide an event summary (5+ chars) or description before publishing.',
    },
    {
      code: 'FORMAT_VALID',
      label: 'Event format',
      passed: (EVENT_FORMATS as readonly string[]).includes(row.event_format),
      message: (EVENT_FORMATS as readonly string[]).includes(row.event_format)
        ? `Event format is ${row.event_format}.`
        : 'Invalid event format.',
    },
    {
      code: 'DATE_RANGE_VALID',
      label: 'Event schedule & timezone',
      passed: Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs && isValidIanaTimezone(row.timezone),
      message:
        endMs > startMs && isValidIanaTimezone(row.timezone)
          ? `Valid schedule in timezone ${row.timezone}.`
          : 'End time must be after start time with a valid IANA timezone.',
    },
    {
      code: 'LOCATION_COMPLETE',
      label: 'Venue / virtual location',
      passed: locationPassed,
      message: locationMsg,
    },
    {
      code: 'VISIBILITY_VALID',
      label: 'Event visibility',
      passed: (EVENT_VISIBILITIES as readonly string[]).includes(row.visibility),
      message: `Event visibility is set to ${row.visibility}.`,
    },
    {
      code: 'CAPACITY_VALID',
      label: 'Capacity configuration',
      passed: row.capacity === null || Number(row.capacity) > 0,
      message:
        row.capacity === null || Number(row.capacity) > 0
          ? 'Event capacity is valid.'
          : 'Capacity must be greater than 0 or left unlimited.',
    },
    {
      code: 'REGISTRATION_WINDOW_VALID',
      label: 'Registration window',
      passed: regWindowValid,
      message: regWindowValid
        ? 'Registration window is valid.'
        : 'Registration close time must be after registration open time.',
    },
  ];

  return {
    eventId: row.id,
    ready: checks.every((c) => c.passed),
    checks,
  };
}

export interface EventLifecycleService {
  getDispatchedDomainEvents(): readonly EventLifecycleDomainEvent[];
  getPublishChecklist(ctx: TrustedTenantContext, eventId: string): Promise<PublishChecklistReport>;
  getPublicationPreview(ctx: TrustedTenantContext, eventId: string): Promise<EventPublicationPreview>;
  publishEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    input: PublishEventInput,
    meta: AuthRequestMeta
  ): Promise<LifecycleTransitionResult>;
  schedulePublish(
    ctx: TrustedTenantContext,
    eventId: string,
    input: SchedulePublishInput,
    meta: AuthRequestMeta
  ): Promise<LifecycleTransitionResult & { readonly jobKey: string }>;
  executeScheduledPublish(params: {
    readonly tenantId: string;
    readonly eventId: string;
    readonly jobKey: string;
    readonly correlationId?: string;
  }): Promise<{
    readonly outcome: 'PUBLISHED' | 'NOOP_ALREADY_PROCESSED' | 'VALIDATION_FAILED';
    readonly status?: EventStatus;
    readonly domainEventEmitted: boolean;
    readonly failedChecks?: readonly PublishCheckItem[];
  }>;
  unpublishEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    input: UnpublishEventInput,
    meta: AuthRequestMeta
  ): Promise<LifecycleTransitionResult>;
  cancelEvent(
    ctx: TrustedTenantContext,
    eventId: string,
    input: CancelEventInput,
    meta: AuthRequestMeta
  ): Promise<LifecycleTransitionResult>;
  transitionStatus(
    ctx: TrustedTenantContext,
    eventId: string,
    input: TransitionEventStatusInput,
    meta: AuthRequestMeta
  ): Promise<LifecycleTransitionResult>;
  updateRegistrationStatus(
    ctx: TrustedTenantContext,
    eventId: string,
    input: UpdateRegistrationStatusInput,
    meta: AuthRequestMeta
  ): Promise<LifecycleTransitionResult>;
  getStatusHistory(
    ctx: TrustedTenantContext,
    eventId: string
  ): Promise<readonly EventStatusHistoryRecord[]>;
}

export function createEventLifecycleService(params: {
  prisma: PrismaDatabaseClient;
  queue?: QueueManager;
  logger: Logger;
  onDomainEvent?: (event: EventLifecycleDomainEvent) => void;
}): EventLifecycleService {
  const { prisma, queue, logger, onDomainEvent } = params;
  const emittedIdempotencyKeys = new Set<string>();
  const dispatchedEvents: EventLifecycleDomainEvent[] = [];

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError(
        'Event lifecycle service is unavailable because PostgreSQL is not configured.',
        30
      );
    }
  }

  function emitDomainEventOnce(evt: EventLifecycleDomainEvent): boolean {
    if (emittedIdempotencyKeys.has(evt.idempotencyKey)) {
      logger.info(
        { event: 'events.lifecycle.notification_deduped', idempotencyKey: evt.idempotencyKey },
        'Skipped duplicate lifecycle domain event notification'
      );
      return false;
    }
    emittedIdempotencyKeys.add(evt.idempotencyKey);
    dispatchedEvents.push(evt);
    if (dispatchedEvents.length > 500) {
      dispatchedEvents.shift();
    }
    logger.info(
      {
        event: evt.eventType,
        idempotencyKey: evt.idempotencyKey,
        tenantId: evt.tenantId,
        eventId: evt.eventId,
        fromStatus: evt.fromStatus,
        toStatus: evt.toStatus,
      },
      `Emitted event lifecycle domain event ${evt.eventType}`
    );
    onDomainEvent?.(evt);
    return true;
  }

  async function lockEventRow(
    tx: Parameters<Parameters<typeof withTenantContext>[2]>[0],
    tenantId: string,
    eventId: string
  ): Promise<RawLifecycleEventRow | null> {
    const rows = await tx.$queryRaw<RawLifecycleEventRow[]>`
      SELECT
        "id", "tenant_id", "workspace_id", "venue_id", "slug"::text AS "slug",
        "title", "subtitle", "event_type", "summary", "description_html",
        "event_format", "status", "registration_status", "visibility",
        "start_at", "end_at", "timezone", "capacity", "reg_open_at", "reg_close_at",
        "virtual_join_url", "banner_file_id", "branding_jsonb", "organizer_meta_jsonb",
        "location_details_jsonb", "published_at", "scheduled_publish_at",
        "cancelled_at", "cancel_reason", "unpublished_at", "last_lifecycle_job_key",
        "archived_at", "lock_version"
      FROM "events"
      WHERE "tenant_id" = ${tenantId}::uuid
        AND "id" = ${eventId}::uuid
        AND "deleted_at" IS NULL
      FOR UPDATE
    `;
    return rows[0] ?? null;
  }

  function assertLockVersion(row: RawLifecycleEventRow, expected?: number): void {
    if (expected !== undefined && Number(row.lock_version) !== expected) {
      throw new ConflictError(
        'Event status was modified concurrently. Refresh the event and retry.'
      );
    }
  }

  function assertValidTransition(fromStatus: EventStatus, toStatus: EventStatus): void {
    const allowed = VALID_EVENT_STATUS_TRANSITIONS[fromStatus] ?? [];
    if (!allowed.includes(toStatus)) {
      throw new ConflictError(
        `Invalid event lifecycle transition from '${fromStatus}' to '${toStatus}'.`
      );
    }
  }

  return {
    getDispatchedDomainEvents() {
      return [...dispatchedEvents];
    },

    async getPublishChecklist(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      const row = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), (tx) =>
        lockEventRow(tx, ctx.tenantId, eventId)
      );
      if (!row) throw new NotFoundError('Event not found.');
      return evaluatePublishChecklistForRow(row);
    },

    async getPublicationPreview(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');
      const row = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), (tx) =>
        lockEventRow(tx, ctx.tenantId, eventId)
      );
      if (!row) throw new NotFoundError('Event not found.');
      const checklist = evaluatePublishChecklistForRow(row);
      const rawLoc = (row.location_details_jsonb ?? {}) as Record<string, unknown>;
      // Strip privateAccessNotes from preview projection
      const { privateAccessNotes: _omitted, ...publicLocation } = rawLoc;

      return {
        isPreview: true as const,
        isPubliclyAccessible:
          (row.status === 'PUBLISHED' || row.status === 'ONGOING') &&
          (row.visibility === 'PUBLIC' || row.visibility === 'UNLISTED'),
        eventId: row.id,
        slug: String(row.slug),
        title: row.title,
        subtitle: row.subtitle,
        summary: row.summary,
        descriptionHtml: row.description_html,
        eventType: row.event_type,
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
        bannerFileId: row.banner_file_id,
        branding: row.branding_jsonb ?? {},
        organizerMeta: row.organizer_meta_jsonb ?? {},
        publicLocation,
        checklist,
      };
    },

    async publishEvent(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'publish' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const result = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const row = await lockEventRow(tx, ctx.tenantId, eventId);
        if (!row) throw new NotFoundError('Event not found.');
        assertLockVersion(row, input.expectedLockVersion);

        const fromStatus = row.status as EventStatus;
        assertValidTransition(fromStatus, 'PUBLISHED');

        const checklist = evaluatePublishChecklistForRow(row);
        if (!checklist.ready) {
          throw new ValidationError(
            checklist.checks
              .filter((c) => !c.passed)
              .map((c) => ({ field: c.code, rule: 'PUBLISH_CHECKLIST_FAILED', message: c.message })),
            'Event cannot be published until all pre-flight checks pass.'
          );
        }

        const now = new Date();
        const isRepublish = row.unpublished_at !== null || row.published_at !== null;
        const nextRegStatus: EventRegistrationStatus = input.openRegistration
          ? 'OPEN'
          : (row.registration_status as EventRegistrationStatus);
        const nextLock = Number(row.lock_version) + 1;

        await tx.$executeRaw`
          UPDATE "events"
          SET "status" = 'PUBLISHED',
              "registration_status" = ${nextRegStatus},
              "published_at" = ${now},
              "scheduled_publish_at" = NULL,
              "unpublished_at" = NULL,
              "lock_version" = ${nextLock},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;

        const action = isRepublish
          ? EVENT_AUDIT_ACTIONS.EVENT_REPUBLISHED
          : EVENT_AUDIT_ACTIONS.EVENT_PUBLISHED;
        const reason = input.reason ?? (isRepublish ? 'Event republished' : 'Event published');

        await tx.$executeRaw`
          INSERT INTO "event_status_history" (
            "id", "tenant_id", "workspace_id", "event_id", "actor_user_id",
            "from_status", "to_status", "reason", "checklist_snapshot_jsonb", "occurred_at"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${row.workspace_id}::uuid,
            ${eventId}::uuid, ${ctx.userId}::uuid, ${fromStatus}, 'PUBLISHED',
            ${reason}, ${JSON.stringify(checklist)}::jsonb, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${action}, 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ fromStatus, toStatus: 'PUBLISHED', registrationStatus: nextRegStatus, isRepublish })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          workspaceId: row.workspace_id,
          fromStatus,
          nextRegStatus,
          now,
          nextLock,
          isRepublish,
        };
      });

      const emitted = emitDomainEventOnce({
        idempotencyKey: `${ctx.tenantId}:${eventId}:PUBLISHED:${result.nextLock}`,
        eventType: result.isRepublish ? 'event.republished' : 'event.published',
        tenantId: ctx.tenantId,
        workspaceId: result.workspaceId,
        eventId,
        actorUserId: ctx.userId,
        fromStatus: result.fromStatus,
        toStatus: 'PUBLISHED',
        occurredAt: result.now.toISOString(),
        payload: { registrationStatus: result.nextRegStatus },
      });

      return {
        eventId,
        status: 'PUBLISHED',
        registrationStatus: result.nextRegStatus,
        publishedAt: result.now,
        scheduledPublishAt: null,
        cancelledAt: null,
        cancelReason: null,
        unpublishedAt: null,
        lockVersion: result.nextLock,
        domainEventEmitted: emitted,
      };
    },

    async schedulePublish(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'publish' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const targetTime = new Date(input.scheduledPublishAt);
      if (targetTime.getTime() <= Date.now()) {
        throw new ValidationError([
          {
            field: 'scheduledPublishAt',
            rule: 'FUTURE_DATE_REQUIRED',
            message: 'Scheduled publication timestamp must be in the future.',
          },
        ]);
      }

      const jobKey = `publish:${ctx.tenantId}:${eventId}:${targetTime.toISOString()}`;

      const result = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const row = await lockEventRow(tx, ctx.tenantId, eventId);
        if (!row) throw new NotFoundError('Event not found.');
        assertLockVersion(row, input.expectedLockVersion);

        const fromStatus = row.status as EventStatus;
        assertValidTransition(fromStatus, 'SCHEDULED');

        const checklist = evaluatePublishChecklistForRow(row);
        if (!checklist.ready) {
          throw new ValidationError(
            checklist.checks
              .filter((c) => !c.passed)
              .map((c) => ({ field: c.code, rule: 'PUBLISH_CHECKLIST_FAILED', message: c.message })),
            'Event cannot be scheduled for publication until all pre-flight checks pass.'
          );
        }

        const now = new Date();
        const nextLock = Number(row.lock_version) + 1;

        await tx.$executeRaw`
          UPDATE "events"
          SET "status" = 'SCHEDULED',
              "scheduled_publish_at" = ${targetTime},
              "last_lifecycle_job_key" = ${jobKey},
              "lock_version" = ${nextLock},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "event_status_history" (
            "id", "tenant_id", "workspace_id", "event_id", "actor_user_id",
            "from_status", "to_status", "reason", "checklist_snapshot_jsonb", "occurred_at"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${row.workspace_id}::uuid,
            ${eventId}::uuid, ${ctx.userId}::uuid, ${fromStatus}, 'SCHEDULED',
            ${input.reason ?? `Scheduled for ${targetTime.toISOString()}`},
            ${JSON.stringify({ ...checklist, scheduledPublishAt: targetTime.toISOString(), jobKey })}::jsonb,
            ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${EVENT_AUDIT_ACTIONS.EVENT_SCHEDULED}, 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ scheduledPublishAt: targetTime.toISOString(), jobKey })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          workspaceId: row.workspace_id,
          fromStatus,
          regStatus: row.registration_status as EventRegistrationStatus,
          now,
          nextLock,
        };
      });

      let scheduledJobEnqueued = false;
      const workflowsQueue = queue?.configured ? queue.getQueue(QUEUE_NAMES.WORKFLOWS) : null;
      if (workflowsQueue) {
        const delayMs = Math.max(0, targetTime.getTime() - Date.now());
        await workflowsQueue.add(
          'event.scheduled_publish',
          {
            tenantId: ctx.tenantId,
            correlationId: meta.correlationId ?? generateUuidV7(),
            jobType: 'event.scheduled_publish',
            enqueuedAt: result.now.toISOString(),
            payload: { eventId, jobKey },
          },
          { jobId: jobKey.replace(/:/g, '_'), delay: delayMs }
        );
        scheduledJobEnqueued = true;
      }

      const emitted = emitDomainEventOnce({
        idempotencyKey: `${ctx.tenantId}:${eventId}:SCHEDULED:${result.nextLock}`,
        eventType: 'event.scheduled',
        tenantId: ctx.tenantId,
        workspaceId: result.workspaceId,
        eventId,
        actorUserId: ctx.userId,
        fromStatus: result.fromStatus,
        toStatus: 'SCHEDULED',
        occurredAt: result.now.toISOString(),
        payload: { scheduledPublishAt: targetTime.toISOString(), jobKey, scheduledJobEnqueued },
      });

      return {
        eventId,
        status: 'SCHEDULED',
        registrationStatus: result.regStatus,
        publishedAt: null,
        scheduledPublishAt: targetTime,
        cancelledAt: null,
        cancelReason: null,
        unpublishedAt: null,
        lockVersion: result.nextLock,
        domainEventEmitted: emitted,
        scheduledJobEnqueued,
        jobKey,
      };
    },

    async executeScheduledPublish({ tenantId, eventId, jobKey, correlationId }) {
      ensureConfigured();
      const outcome = await withTenantContext(
        prisma.getClient(),
        { tenantId, actorType: 'SYSTEM' },
        async (tx) => {
          const row = await lockEventRow(tx, tenantId, eventId);
          if (!row) {
            return { outcome: 'NOOP_ALREADY_PROCESSED' as const };
          }
          if (row.status !== 'SCHEDULED' || row.last_lifecycle_job_key !== jobKey) {
            return {
              outcome: 'NOOP_ALREADY_PROCESSED' as const,
              status: row.status as EventStatus,
            };
          }

          const checklist = evaluatePublishChecklistForRow(row);
          if (!checklist.ready) {
            logger.warn(
              {
                event: 'events.scheduled_publish.checklist_failed',
                tenantId,
                eventId,
                jobKey,
                correlationId,
              },
              'Scheduled publish aborted because pre-flight checklist failed'
            );
            return {
              outcome: 'VALIDATION_FAILED' as const,
              status: row.status as EventStatus,
              failedChecks: checklist.checks.filter((c) => !c.passed),
            };
          }

          const now = new Date();
          const nextLock = Number(row.lock_version) + 1;
          await tx.$executeRaw`
            UPDATE "events"
            SET "status" = 'PUBLISHED',
                "published_at" = ${now},
                "scheduled_publish_at" = NULL,
                "lock_version" = ${nextLock},
                "updated_at" = ${now}
            WHERE "tenant_id" = ${tenantId}::uuid AND "id" = ${eventId}::uuid
          `;

          await tx.$executeRaw`
            INSERT INTO "event_status_history" (
              "id", "tenant_id", "workspace_id", "event_id", "actor_user_id",
              "from_status", "to_status", "reason", "checklist_snapshot_jsonb", "occurred_at"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${tenantId}::uuid, ${row.workspace_id}::uuid,
              ${eventId}::uuid, NULL, 'SCHEDULED', 'PUBLISHED',
              ${`Scheduled publication executed (${jobKey})`},
              ${JSON.stringify(checklist)}::jsonb, ${now}
            )
          `;

          return {
            outcome: 'PUBLISHED' as const,
            status: 'PUBLISHED' as EventStatus,
            workspaceId: row.workspace_id,
            now,
            nextLock,
          };
        }
      );

      if (outcome.outcome === 'PUBLISHED') {
        const emitted = emitDomainEventOnce({
          idempotencyKey: `scheduled:${jobKey}`,
          eventType: 'event.published',
          tenantId,
          workspaceId: outcome.workspaceId,
          eventId,
          actorUserId: null,
          fromStatus: 'SCHEDULED',
          toStatus: 'PUBLISHED',
          occurredAt: outcome.now.toISOString(),
          payload: { jobKey, automated: true },
        });
        return { outcome: 'PUBLISHED', status: 'PUBLISHED', domainEventEmitted: emitted };
      }

      return {
        outcome: outcome.outcome,
        status: outcome.status,
        domainEventEmitted: false,
        ...('failedChecks' in outcome ? { failedChecks: outcome.failedChecks } : {}),
      };
    },

    async unpublishEvent(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'publish' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const result = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const row = await lockEventRow(tx, ctx.tenantId, eventId);
        if (!row) throw new NotFoundError('Event not found.');
        assertLockVersion(row, input.expectedLockVersion);

        const fromStatus = row.status as EventStatus;
        assertValidTransition(fromStatus, 'DRAFT');

        // Block unpublishing if confirmed attendees exist
        const regCountRows = await tx.$queryRaw<Array<{ cnt: number }>>`
          SELECT COUNT(*)::int AS "cnt"
          FROM "event_attendees"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "event_id" = ${eventId}::uuid
            AND "checkin_status" <> 'CANCELLED'
        `;
        if (Number(regCountRows[0]?.cnt ?? 0) > 0) {
          throw new ConflictError(
            'Cannot unpublish an event with active confirmed registrations. Cancel the event instead.'
          );
        }

        const now = new Date();
        const nextLock = Number(row.lock_version) + 1;
        await tx.$executeRaw`
          UPDATE "events"
          SET "status" = 'DRAFT',
              "registration_status" = 'NOT_OPEN',
              "scheduled_publish_at" = NULL,
              "unpublished_at" = ${now},
              "lock_version" = ${nextLock},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "event_status_history" (
            "id", "tenant_id", "workspace_id", "event_id", "actor_user_id",
            "from_status", "to_status", "reason", "checklist_snapshot_jsonb", "occurred_at"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${row.workspace_id}::uuid,
            ${eventId}::uuid, ${ctx.userId}::uuid, ${fromStatus}, 'DRAFT',
            ${input.reason ?? 'Event unpublished to draft'}, '{}'::jsonb, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${EVENT_AUDIT_ACTIONS.EVENT_UNPUBLISHED}, 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ fromStatus, reason: input.reason ?? null })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return { workspaceId: row.workspace_id, fromStatus, now, nextLock };
      });

      const emitted = emitDomainEventOnce({
        idempotencyKey: `${ctx.tenantId}:${eventId}:UNPUBLISHED:${result.nextLock}`,
        eventType: 'event.unpublished',
        tenantId: ctx.tenantId,
        workspaceId: result.workspaceId,
        eventId,
        actorUserId: ctx.userId,
        fromStatus: result.fromStatus,
        toStatus: 'DRAFT',
        occurredAt: result.now.toISOString(),
        payload: {},
      });

      return {
        eventId,
        status: 'DRAFT',
        registrationStatus: 'NOT_OPEN',
        publishedAt: null,
        scheduledPublishAt: null,
        cancelledAt: null,
        cancelReason: null,
        unpublishedAt: result.now,
        lockVersion: result.nextLock,
        domainEventEmitted: emitted,
      };
    },

    async cancelEvent(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'publish' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const result = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const row = await lockEventRow(tx, ctx.tenantId, eventId);
        if (!row) throw new NotFoundError('Event not found.');
        assertLockVersion(row, input.expectedLockVersion);

        const fromStatus = row.status as EventStatus;
        assertValidTransition(fromStatus, 'CANCELLED');

        const now = new Date();
        const nextLock = Number(row.lock_version) + 1;
        await tx.$executeRaw`
          UPDATE "events"
          SET "status" = 'CANCELLED',
              "registration_status" = 'CLOSED',
              "scheduled_publish_at" = NULL,
              "cancelled_at" = ${now},
              "cancel_reason" = ${input.reason},
              "lock_version" = ${nextLock},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "event_status_history" (
            "id", "tenant_id", "workspace_id", "event_id", "actor_user_id",
            "from_status", "to_status", "reason", "checklist_snapshot_jsonb", "occurred_at"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${row.workspace_id}::uuid,
            ${eventId}::uuid, ${ctx.userId}::uuid, ${fromStatus}, 'CANCELLED',
            ${input.reason}, '{}'::jsonb, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${EVENT_AUDIT_ACTIONS.EVENT_CANCELLED}, 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ fromStatus, reason: input.reason, automaticRefundsIssued: false })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return { workspaceId: row.workspace_id, fromStatus, now, nextLock, publishedAt: row.published_at };
      });

      const emitted = emitDomainEventOnce({
        idempotencyKey: `${ctx.tenantId}:${eventId}:CANCELLED:${result.nextLock}`,
        eventType: 'event.cancelled',
        tenantId: ctx.tenantId,
        workspaceId: result.workspaceId,
        eventId,
        actorUserId: ctx.userId,
        fromStatus: result.fromStatus,
        toStatus: 'CANCELLED',
        occurredAt: result.now.toISOString(),
        payload: { reason: input.reason, automaticRefundsIssued: false },
      });

      return {
        eventId,
        status: 'CANCELLED',
        registrationStatus: 'CLOSED',
        publishedAt: result.publishedAt ? new Date(result.publishedAt) : null,
        scheduledPublishAt: null,
        cancelledAt: result.now,
        cancelReason: input.reason,
        unpublishedAt: null,
        lockVersion: result.nextLock,
        domainEventEmitted: emitted,
      };
    },

    async transitionStatus(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const result = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const row = await lockEventRow(tx, ctx.tenantId, eventId);
        if (!row) throw new NotFoundError('Event not found.');
        assertLockVersion(row, input.expectedLockVersion);

        const fromStatus = row.status as EventStatus;
        const toStatus = input.targetStatus as EventStatus;
        assertValidTransition(fromStatus, toStatus);

        // Prevent restoring completed/cancelled events back to DRAFT
        if (fromStatus === 'ARCHIVED' && toStatus === 'DRAFT' && row.cancelled_at !== null) {
          throw new ConflictError('Cancelled events cannot be restored to draft.');
        }

        const now = new Date();
        const nextLock = Number(row.lock_version) + 1;
        const nextRegStatus: EventRegistrationStatus =
          toStatus === 'COMPLETED' || toStatus === 'ARCHIVED'
            ? 'CLOSED'
            : toStatus === 'DRAFT'
              ? 'NOT_OPEN'
              : (row.registration_status as EventRegistrationStatus);

        await tx.$executeRaw`
          UPDATE "events"
          SET "status" = ${toStatus},
              "registration_status" = ${nextRegStatus},
              "archived_at" = ${toStatus === 'ARCHIVED' ? now : toStatus === 'DRAFT' ? null : row.archived_at},
              "lock_version" = ${nextLock},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;

        const action =
          toStatus === 'ONGOING'
            ? EVENT_AUDIT_ACTIONS.EVENT_STARTED
            : toStatus === 'COMPLETED'
              ? EVENT_AUDIT_ACTIONS.EVENT_COMPLETED
              : toStatus === 'ARCHIVED'
                ? EVENT_AUDIT_ACTIONS.EVENT_ARCHIVED
                : EVENT_AUDIT_ACTIONS.EVENT_RESTORED;

        await tx.$executeRaw`
          INSERT INTO "event_status_history" (
            "id", "tenant_id", "workspace_id", "event_id", "actor_user_id",
            "from_status", "to_status", "reason", "checklist_snapshot_jsonb", "occurred_at"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${ctx.tenantId}::uuid, ${row.workspace_id}::uuid,
            ${eventId}::uuid, ${ctx.userId}::uuid, ${fromStatus}, ${toStatus},
            ${input.reason ?? `Transitioned to ${toStatus}`}, '{}'::jsonb, ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${action}, 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ fromStatus, toStatus, registrationStatus: nextRegStatus })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          workspaceId: row.workspace_id,
          fromStatus,
          toStatus,
          nextRegStatus,
          now,
          nextLock,
          publishedAt: row.published_at,
          cancelledAt: row.cancelled_at,
          cancelReason: row.cancel_reason,
        };
      });

      const emitted = emitDomainEventOnce({
        idempotencyKey: `${ctx.tenantId}:${eventId}:${result.toStatus}:${result.nextLock}`,
        eventType: `event.${result.toStatus.toLowerCase()}`,
        tenantId: ctx.tenantId,
        workspaceId: result.workspaceId,
        eventId,
        actorUserId: ctx.userId,
        fromStatus: result.fromStatus,
        toStatus: result.toStatus,
        occurredAt: result.now.toISOString(),
        payload: { registrationStatus: result.nextRegStatus },
      });

      return {
        eventId,
        status: result.toStatus,
        registrationStatus: result.nextRegStatus,
        publishedAt: result.publishedAt ? new Date(result.publishedAt) : null,
        scheduledPublishAt: null,
        cancelledAt: result.cancelledAt ? new Date(result.cancelledAt) : null,
        cancelReason: result.cancelReason,
        unpublishedAt: null,
        lockVersion: result.nextLock,
        domainEventEmitted: emitted,
      };
    },

    async updateRegistrationStatus(ctx, eventId, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'update' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      const result = await withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const row = await lockEventRow(tx, ctx.tenantId, eventId);
        if (!row) throw new NotFoundError('Event not found.');
        assertLockVersion(row, input.expectedLockVersion);

        const currentStatus = row.status as EventStatus;
        const allowedRegStatuses = VALID_REGISTRATION_STATUS_BY_EVENT_STATUS[currentStatus] ?? [];
        if (!allowedRegStatuses.includes(input.registrationStatus)) {
          throw new ConflictError(
            `Registration status '${input.registrationStatus}' is not allowed while event is '${currentStatus}'.`
          );
        }

        const now = new Date();
        const nextLock = Number(row.lock_version) + 1;
        await tx.$executeRaw`
          UPDATE "events"
          SET "registration_status" = ${input.registrationStatus},
              "lock_version" = ${nextLock},
              "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${EVENT_AUDIT_ACTIONS.EVENT_REGISTRATION_STATUS_CHANGED}, 'EVENT', ${eventId}::uuid,
            ${JSON.stringify({ from: row.registration_status, to: input.registrationStatus, reason: input.reason ?? null })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          workspaceId: row.workspace_id,
          currentStatus,
          fromReg: row.registration_status,
          now,
          nextLock,
          publishedAt: row.published_at,
          scheduledPublishAt: row.scheduled_publish_at,
          cancelledAt: row.cancelled_at,
          cancelReason: row.cancel_reason,
          unpublishedAt: row.unpublished_at,
        };
      });

      const emitted = emitDomainEventOnce({
        idempotencyKey: `${ctx.tenantId}:${eventId}:REG_${input.registrationStatus}:${result.nextLock}`,
        eventType: `event.registration.${input.registrationStatus.toLowerCase()}`,
        tenantId: ctx.tenantId,
        workspaceId: result.workspaceId,
        eventId,
        actorUserId: ctx.userId,
        fromStatus: result.fromReg,
        toStatus: input.registrationStatus,
        occurredAt: result.now.toISOString(),
        payload: { eventStatus: result.currentStatus },
      });

      return {
        eventId,
        status: result.currentStatus,
        registrationStatus: input.registrationStatus,
        publishedAt: result.publishedAt ? new Date(result.publishedAt) : null,
        scheduledPublishAt: result.scheduledPublishAt ? new Date(result.scheduledPublishAt) : null,
        cancelledAt: result.cancelledAt ? new Date(result.cancelledAt) : null,
        cancelReason: result.cancelReason,
        unpublishedAt: result.unpublishedAt ? new Date(result.unpublishedAt) : null,
        lockVersion: result.nextLock,
        domainEventEmitted: emitted,
      };
    },

    async getStatusHistory(ctx, eventId) {
      authorizeResourceOrThrow(ctx, { domain: 'event', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(eventId)) throw new NotFoundError('Event not found.');

      return withTenantContext(prisma.getClient(), toDbTenantContext(ctx), async (tx) => {
        const ev = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "events"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${eventId}::uuid AND "deleted_at" IS NULL
          LIMIT 1
        `;
        if (ev.length === 0) throw new NotFoundError('Event not found.');

        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            event_id: string;
            actor_user_id: string | null;
            from_status: string | null;
            to_status: string;
            reason: string | null;
            checklist_snapshot_jsonb: Record<string, unknown> | null;
            occurred_at: Date;
          }>
        >`
          SELECT "id", "event_id", "actor_user_id", "from_status", "to_status",
                 "reason", "checklist_snapshot_jsonb", "occurred_at"
          FROM "event_status_history"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "event_id" = ${eventId}::uuid
          ORDER BY "occurred_at" DESC
          LIMIT 100
        `;
        return rows.map((r) => ({
          id: r.id,
          eventId: r.event_id,
          actorUserId: r.actor_user_id,
          fromStatus: r.from_status,
          toStatus: r.to_status,
          reason: r.reason,
          checklistSnapshot: r.checklist_snapshot_jsonb ?? {},
          occurredAt: new Date(r.occurred_at),
        }));
      });
    },
  };
}
