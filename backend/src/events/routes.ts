import express, { Router, type Express, type Response } from 'express';
import { z } from 'zod';
import { createAuthGuards, type AuthenticatedRequest } from '../auth/middleware.ts';
import type { AuthRequestMeta, AuthService } from '../auth/service.ts';
import type { AppConfig } from '../config/config.ts';
import { ValidationError } from '../errors/app-error.ts';
import { asyncHandler } from '../middleware/error-handler.ts';
import { createTenantGuards, type TenantAuthenticatedRequest } from '../tenancy/middleware.ts';
import type { TenantService } from '../tenancy/service.ts';
import {
  addEventSpeakerBodySchema,
  allocateCapacityBodySchema,
  bulkArchiveEventsBodySchema,
  bulkAssignCategoryBodySchema,
  cancelEventBodySchema,
  createEventBodySchema,
  createEventCategoryBodySchema,
  createRegistrationCategoryBodySchema,
  createSessionBodySchema,
  createSpeakerProfileBodySchema,
  createTrackBodySchema,
  createVenueBodySchema,
  createVenueRoomBodySchema,
  eventReasonBodySchema,
  exportEventsBodySchema,
  joinWaitlistBodySchema,
  publishEventBodySchema,
  releaseCapacityBodySchema,
  schedulePublishBodySchema,
  setSessionSpeakersBodySchema,
  transitionEventStatusBodySchema,
  unpublishEventBodySchema,
  updateCategoryCapacityBodySchema,
  updateEventBodySchema,
  updateEventCapacityBodySchema,
  updateEventSpeakerBodySchema,
  updatePublicPageConfigBodySchema,
  updateRegistrationCategoryBodySchema,
  updateRegistrationConfigBodySchema,
  updateRegistrationStatusBodySchema,
  updateSessionBodySchema,
  updateSessionCapacityBodySchema,
  updateSpeakerProfileBodySchema,
  updateTrackBodySchema,
  updateVenueBodySchema,
  updateVenueRoomBodySchema,
  updateWaitlistStatusBodySchema,
  uploadEventMediaBodySchema,
} from './schemas.ts';
import type { EventService } from './service.ts';

const uuidParamSchema = z.string().uuid();

function parseBodyOrThrow<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ValidationError(
      result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        rule: issue.code,
        message: issue.message,
      })),
      'Invalid request payload.'
    );
  }
  return result.data;
}

function extractMeta(req: AuthenticatedRequest): AuthRequestMeta {
  return {
    ip: req.ip ?? req.socket.remoteAddress ?? undefined,
    userAgent:
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
    correlationId: req.correlationId,
  };
}

export function registerEventRoutes(
  app: Express,
  eventService: EventService,
  tenantService: TenantService,
  authService: AuthService,
  config: AppConfig
): void {
  const authGuards = createAuthGuards(authService, {
    allowedOrigins: config.app.corsAllowedOrigins,
  });
  const tenantGuards = createTenantGuards(tenantService);
  const router = Router();

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Categories
  router.get(
    '/categories',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const categories = await eventService.listCategories(req.tenantContext!);
      res.status(200).json({
        data: { categories },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/categories',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(createEventCategoryBodySchema, req.body);
      const category = await eventService.createCategory(
        req.tenantContext!,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: { category },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // Slug availability check
  router.get(
    '/slug-availability',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const slug = typeof req.query['slug'] === 'string' ? req.query['slug'] : '';
      const excludeEventId =
        typeof req.query['excludeEventId'] === 'string' ? req.query['excludeEventId'] : undefined;
      const result = await eventService.checkSlugAvailability(
        req.tenantContext!,
        slug,
        excludeEventId
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // Event Management Dashboard & Bulk Operations (PROMPT 049)
  router.get(
    '/dashboard',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const overview = await eventService.operations.getDashboardOverview(req.tenantContext!);
      res.status(200).json({
        data: { overview },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/bulk/archive',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'archive'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(bulkArchiveEventsBodySchema, req.body);
      const result = await eventService.operations.bulkArchiveEvents(
        req.tenantContext!,
        input.eventIds,
        input.reason,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/bulk/assign-category',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(bulkAssignCategoryBodySchema, req.body);
      const result = await eventService.operations.bulkAssignCategory(
        req.tenantContext!,
        input.eventIds,
        input.categoryId,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/export',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(exportEventsBodySchema, req.body ?? {});
      const csv = await eventService.operations.exportEventsCsv(req.tenantContext!, input.eventIds);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="events-export.csv"');
      res.status(200).send(csv);
    })
  );

  router.post(
    '/:eventId/duplicate',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const duplicated = await eventService.operations.duplicateEvent(
        req.tenantContext!,
        eid.data,
        extractMeta(req)
      );
      res.status(201).json({
        data: { event: duplicated },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:eventId/activity',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const limit = req.query['limit'] ? Number(req.query['limit']) : 50;
      const activity = await eventService.operations.getEventActivityTimeline(
        req.tenantContext!,
        eid.data,
        { limit: Number.isFinite(limit) ? limit : 50 }
      );
      res.status(200).json({
        data: { activity },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:eventId/alerts',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const alerts = await eventService.operations.getEventOperationalAlerts(
        req.tenantContext!,
        eid.data
      );
      res.status(200).json({
        data: { alerts },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // Event Media Upload & Tenant-Scoped Download
  router.post(
    '/media',
    express.json({ limit: '8mb' }),
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(uploadEventMediaBodySchema, req.body);
      const media = await eventService.uploadMedia(req.tenantContext!, input, extractMeta(req));
      res.status(201).json({
        data: { media },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/media/:fileId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const fid = uuidParamSchema.safeParse(req.params['fileId']);
      if (!fid.success) {
        throw new ValidationError([{ field: 'fileId', rule: 'INVALID_UUID', message: 'Invalid fileId.' }]);
      }
      const file = await eventService.downloadMedia(req.tenantContext!, fid.data);
      res.setHeader('Content-Type', file.contentType);
      res.setHeader('Content-Disposition', `inline; filename="${file.filename.replace(/"/g, '')}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(file.data);
    })
  );

  // Event CRUD
  router.get(
    '/',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const q = typeof req.query['q'] === 'string' ? req.query['q'] : undefined;
      const status = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
      const registrationStatus =
        typeof req.query['registrationStatus'] === 'string'
          ? req.query['registrationStatus']
          : undefined;
      const eventFormat =
        typeof req.query['eventFormat'] === 'string' ? req.query['eventFormat'] : undefined;
      const eventType =
        typeof req.query['eventType'] === 'string' ? req.query['eventType'] : undefined;
      const visibility =
        typeof req.query['visibility'] === 'string' ? req.query['visibility'] : undefined;
      const categoryId =
        typeof req.query['categoryId'] === 'string' ? req.query['categoryId'] : undefined;
      const includeArchived = req.query['includeArchived'] === 'true';
      const rawSortBy = typeof req.query['sortBy'] === 'string' ? req.query['sortBy'] : 'startAt';
      const sortBy =
        rawSortBy === 'createdAt' || rawSortBy === 'title' ? rawSortBy : 'startAt';
      const sortDir = req.query['sortDir'] === 'asc' ? 'asc' : 'desc';
      const limit = typeof req.query['limit'] === 'string' ? Number(req.query['limit']) : undefined;
      const offset = typeof req.query['offset'] === 'string' ? Number(req.query['offset']) : undefined;

      const result = await eventService.listEvents(req.tenantContext!, {
        q,
        status,
        registrationStatus,
        eventFormat,
        eventType,
        visibility,
        categoryId,
        includeArchived,
        sortBy,
        sortDir,
        limit: Number.isFinite(limit) ? limit : undefined,
        offset: Number.isFinite(offset) ? offset : undefined,
      });

      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(createEventBodySchema, req.body);
      const event = await eventService.createEvent(req.tenantContext!, input, extractMeta(req));
      res.status(201).json({
        data: { event },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:eventId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const event = await eventService.getEventById(req.tenantContext!, eid.data);
      res.status(200).json({
        data: { event },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/:eventId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const patch = parseBodyOrThrow(updateEventBodySchema, req.body);
      const event = await eventService.updateEvent(
        req.tenantContext!,
        eid.data,
        patch,
        extractMeta(req)
      );
      res.status(200).json({
        data: { event },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/archive',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'archive'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const body = parseBodyOrThrow(eventReasonBodySchema, req.body ?? {});
      const event = await eventService.archiveEvent(
        req.tenantContext!,
        eid.data,
        body.reason ?? 'Archived by event manager',
        extractMeta(req)
      );
      res.status(200).json({
        data: { event },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/restore',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const body = parseBodyOrThrow(eventReasonBodySchema, req.body ?? {});
      const event = await eventService.restoreEvent(
        req.tenantContext!,
        eid.data,
        body.reason ?? 'Restored from archive',
        extractMeta(req)
      );
      res.status(200).json({
        data: { event },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/:eventId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'delete'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const result = await eventService.deleteEvent(
        req.tenantContext!,
        eid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // ---------------------------------------------------------------------------
  // Event Lifecycle & Publishing Routes (PROMPT 043)
  // ---------------------------------------------------------------------------

  router.get(
    '/:eventId/publish-checklist',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const checklist = await eventService.lifecycle.getPublishChecklist(req.tenantContext!, eid.data);
      res.status(200).json({
        data: { checklist },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:eventId/preview',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const preview = await eventService.lifecycle.getPublicationPreview(req.tenantContext!, eid.data);
      res.status(200).json({
        data: { preview },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/publish',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'publish'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(publishEventBodySchema, req.body ?? {});
      const result = await eventService.lifecycle.publishEvent(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { lifecycle: result },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/schedule-publish',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'publish'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(schedulePublishBodySchema, req.body);
      const result = await eventService.lifecycle.schedulePublish(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { lifecycle: result },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/unpublish',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'publish'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(unpublishEventBodySchema, req.body ?? {});
      const result = await eventService.lifecycle.unpublishEvent(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { lifecycle: result },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/cancel',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'publish'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(cancelEventBodySchema, req.body);
      const result = await eventService.lifecycle.cancelEvent(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { lifecycle: result },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/status',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(transitionEventStatusBodySchema, req.body);
      const result = await eventService.lifecycle.transitionStatus(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { lifecycle: result },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/:eventId/registration-status',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(updateRegistrationStatusBodySchema, req.body);
      const result = await eventService.lifecycle.updateRegistrationStatus(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { lifecycle: result },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:eventId/status-history',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const history = await eventService.lifecycle.getStatusHistory(req.tenantContext!, eid.data);
      res.status(200).json({
        data: { history },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // ---------------------------------------------------------------------------
  // Event Schedule & Session Management Routes (PROMPT 044)
  // ---------------------------------------------------------------------------

  router.get(
    '/:eventId/schedule',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const schedule = await eventService.sessions.getSchedule(req.tenantContext!, eid.data);
      res.status(200).json({
        data: { schedule },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:eventId/sessions',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const roomId = typeof req.query['roomId'] === 'string' ? req.query['roomId'] : undefined;
      const trackId = typeof req.query['trackId'] === 'string' ? req.query['trackId'] : undefined;
      const dateKey = typeof req.query['dateKey'] === 'string' ? req.query['dateKey'] : undefined;
      const sessions = await eventService.sessions.listSessions(req.tenantContext!, eid.data, {
        roomId,
        trackId,
        dateKey,
      });
      res.status(200).json({
        data: { sessions },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/sessions',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(createSessionBodySchema, req.body);
      const session = await eventService.sessions.createSession(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: { session },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/:eventId/sessions/:sessionId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const sid = uuidParamSchema.safeParse(req.params['sessionId']);
      if (!eid.success || !sid.success) {
        throw new ValidationError([{ field: 'sessionId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const patch = parseBodyOrThrow(updateSessionBodySchema, req.body);
      const session = await eventService.sessions.updateSession(
        req.tenantContext!,
        eid.data,
        sid.data,
        patch,
        extractMeta(req)
      );
      res.status(200).json({
        data: { session },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/:eventId/sessions/:sessionId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const sid = uuidParamSchema.safeParse(req.params['sessionId']);
      if (!eid.success || !sid.success) {
        throw new ValidationError([{ field: 'sessionId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const result = await eventService.sessions.deleteSession(
        req.tenantContext!,
        eid.data,
        sid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // ---------------------------------------------------------------------------
  // Event Tracks, Speakers & Agenda Routes (PROMPT 045)
  // ---------------------------------------------------------------------------

  router.get(
    '/:eventId/tracks',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const tracks = await eventService.program.listTracks(req.tenantContext!, eid.data);
      res.status(200).json({ data: { tracks }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.post(
    '/:eventId/tracks',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const input = parseBodyOrThrow(createTrackBodySchema, req.body);
      const track = await eventService.program.createTrack(req.tenantContext!, eid.data, input, extractMeta(req));
      res.status(201).json({ data: { track }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.patch(
    '/:eventId/tracks/:trackId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const tid = uuidParamSchema.safeParse(req.params['trackId']);
      if (!eid.success || !tid.success) throw new ValidationError([{ field: 'trackId', rule: 'INVALID_UUID', message: 'Invalid UUID.' }]);
      const patch = parseBodyOrThrow(updateTrackBodySchema, req.body);
      const track = await eventService.program.updateTrack(req.tenantContext!, eid.data, tid.data, patch, extractMeta(req));
      res.status(200).json({ data: { track }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.delete(
    '/:eventId/tracks/:trackId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const tid = uuidParamSchema.safeParse(req.params['trackId']);
      if (!eid.success || !tid.success) throw new ValidationError([{ field: 'trackId', rule: 'INVALID_UUID', message: 'Invalid UUID.' }]);
      const result = await eventService.program.deleteTrack(req.tenantContext!, eid.data, tid.data, extractMeta(req));
      res.status(200).json({ data: result, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.get(
    '/:eventId/speakers',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const speakers = await eventService.program.listEventSpeakers(req.tenantContext!, eid.data);
      res.status(200).json({ data: { speakers }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.post(
    '/:eventId/speakers',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const input = parseBodyOrThrow(addEventSpeakerBodySchema, req.body);
      const speaker = await eventService.program.addSpeakerToEvent(req.tenantContext!, eid.data, input, extractMeta(req));
      res.status(201).json({ data: { speaker }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.patch(
    '/:eventId/speakers/:speakerId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const sid = uuidParamSchema.safeParse(req.params['speakerId']);
      if (!eid.success || !sid.success) throw new ValidationError([{ field: 'speakerId', rule: 'INVALID_UUID', message: 'Invalid UUID.' }]);
      const patch = parseBodyOrThrow(updateEventSpeakerBodySchema, req.body);
      const speaker = await eventService.program.updateEventSpeaker(req.tenantContext!, eid.data, sid.data, patch, extractMeta(req));
      res.status(200).json({ data: { speaker }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.delete(
    '/:eventId/speakers/:speakerId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const sid = uuidParamSchema.safeParse(req.params['speakerId']);
      if (!eid.success || !sid.success) throw new ValidationError([{ field: 'speakerId', rule: 'INVALID_UUID', message: 'Invalid UUID.' }]);
      const result = await eventService.program.removeSpeakerFromEvent(req.tenantContext!, eid.data, sid.data, extractMeta(req));
      res.status(200).json({ data: result, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.put(
    '/:eventId/sessions/:sessionId/speakers',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const sid = uuidParamSchema.safeParse(req.params['sessionId']);
      if (!eid.success || !sid.success) throw new ValidationError([{ field: 'sessionId', rule: 'INVALID_UUID', message: 'Invalid UUID.' }]);
      const input = parseBodyOrThrow(setSessionSpeakersBodySchema, req.body);
      const speakers = await eventService.program.setSessionSpeakers(
        req.tenantContext!,
        eid.data,
        sid.data,
        input.speakers,
        extractMeta(req)
      );
      res.status(200).json({ data: { speakers }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.get(
    '/:eventId/agenda',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const trackId = typeof req.query['trackId'] === 'string' ? req.query['trackId'] : undefined;
      const agenda = await eventService.program.getEventAgenda(req.tenantContext!, eid.data, { trackId });
      res.status(200).json({ data: { agenda }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  // ---------------------------------------------------------------------------
  // Event Registration Configuration Routes (PROMPT 046)
  // ---------------------------------------------------------------------------

  router.get(
    '/:eventId/registration-config',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const registrationConfig = await eventService.registration.getConfig(req.tenantContext!, eid.data);
      res.status(200).json({ data: { registrationConfig }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.put(
    '/:eventId/registration-config',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const input = parseBodyOrThrow(updateRegistrationConfigBodySchema, req.body);
      const registrationConfig = await eventService.registration.updateConfig(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({ data: { registrationConfig }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.post(
    '/:eventId/registration-config/validate',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const validation = await eventService.registration.validateConfig(req.tenantContext!, eid.data);
      res.status(200).json({ data: { validation }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.get(
    '/:eventId/registration-config/preview',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const preview = await eventService.registration.getPreview(req.tenantContext!, eid.data);
      res.status(200).json({ data: { preview }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.get(
    '/:eventId/available-forms',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const forms = await eventService.registration.listAvailableForms(req.tenantContext!);
      res.status(200).json({ data: { forms }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.get(
    '/:eventId/registration-categories',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const categories = await eventService.registration.listCategories(req.tenantContext!, eid.data);
      res.status(200).json({ data: { categories }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.post(
    '/:eventId/registration-categories',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      const input = parseBodyOrThrow(createRegistrationCategoryBodySchema, req.body);
      const category = await eventService.registration.createCategory(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(201).json({ data: { category }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.patch(
    '/:eventId/registration-categories/:categoryId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const cid = uuidParamSchema.safeParse(req.params['categoryId']);
      if (!eid.success || !cid.success) throw new ValidationError([{ field: 'categoryId', rule: 'INVALID_UUID', message: 'Invalid UUID.' }]);
      const patch = parseBodyOrThrow(updateRegistrationCategoryBodySchema, req.body);
      const category = await eventService.registration.updateCategory(
        req.tenantContext!,
        eid.data,
        cid.data,
        patch,
        extractMeta(req)
      );
      res.status(200).json({ data: { category }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  router.delete(
    '/:eventId/registration-categories/:categoryId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const cid = uuidParamSchema.safeParse(req.params['categoryId']);
      if (!eid.success || !cid.success) throw new ValidationError([{ field: 'categoryId', rule: 'INVALID_UUID', message: 'Invalid UUID.' }]);
      const result = await eventService.registration.deleteCategory(
        req.tenantContext!,
        eid.data,
        cid.data,
        extractMeta(req)
      );
      res.status(200).json({ data: result, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  // ---------------------------------------------------------------------------
  // Event Capacity, Availability & Waitlists Routes (PROMPT 047)
  // ---------------------------------------------------------------------------

  router.get(
    '/:eventId/capacity',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const capacity = await eventService.capacity.getCapacitySnapshot(req.tenantContext!, eid.data);
      res.status(200).json({
        data: { capacity },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/:eventId/capacity',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(updateEventCapacityBodySchema, req.body);
      const capacity = await eventService.capacity.updateEventCapacity(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { capacity },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:eventId/availability',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const availability = await eventService.capacity.getAvailability(req.tenantContext!, eid.data);
      res.status(200).json({
        data: { availability },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/:eventId/registration-categories/:categoryId/capacity',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const cid = uuidParamSchema.safeParse(req.params['categoryId']);
      if (!eid.success || !cid.success) {
        throw new ValidationError([{ field: 'categoryId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const input = parseBodyOrThrow(updateCategoryCapacityBodySchema, req.body);
      const category = await eventService.capacity.updateCategoryCapacity(
        req.tenantContext!,
        eid.data,
        cid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { category },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/:eventId/sessions/:sessionId/capacity',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const sid = uuidParamSchema.safeParse(req.params['sessionId']);
      if (!eid.success || !sid.success) {
        throw new ValidationError([{ field: 'sessionId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const input = parseBodyOrThrow(updateSessionCapacityBodySchema, req.body);
      const session = await eventService.capacity.updateSessionCapacity(
        req.tenantContext!,
        eid.data,
        sid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { session },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/capacity/allocate',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(allocateCapacityBodySchema, req.body);
      const allocation = await eventService.capacity.allocateCapacity(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(allocation.deduplicated ? 200 : 201).json({
        data: { allocation },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/capacity/allocations/:allocationId/release',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const aid = uuidParamSchema.safeParse(req.params['allocationId']);
      if (!eid.success || !aid.success) {
        throw new ValidationError([{ field: 'allocationId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const input = parseBodyOrThrow(releaseCapacityBodySchema, req.body ?? {});
      const result = await eventService.capacity.releaseAllocation(
        req.tenantContext!,
        eid.data,
        aid.data,
        input.reason ?? 'Released by organizer',
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/:eventId/waitlist',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const status = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
      const categoryId = typeof req.query['categoryId'] === 'string' ? req.query['categoryId'] : undefined;
      const sessionId = typeof req.query['sessionId'] === 'string' ? req.query['sessionId'] : undefined;
      const entries = await eventService.capacity.listWaitlist(req.tenantContext!, eid.data, {
        status,
        categoryId,
        sessionId,
      });
      res.status(200).json({
        data: { entries },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/waitlist',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(joinWaitlistBodySchema, req.body);
      const entry = await eventService.capacity.joinWaitlist(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: { entry },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/:eventId/waitlist/:entryId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      const wid = uuidParamSchema.safeParse(req.params['entryId']);
      if (!eid.success || !wid.success) {
        throw new ValidationError([{ field: 'entryId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const input = parseBodyOrThrow(updateWaitlistStatusBodySchema, req.body);
      const entry = await eventService.capacity.updateWaitlistStatus(
        req.tenantContext!,
        eid.data,
        wid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { entry },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/:eventId/waitlist/expire-overdue',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const result = await eventService.capacity.expireOverdueOffers(
        req.tenantContext!,
        eid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // ---------------------------------------------------------------------------
  // Public Event Page Builder Config (Organizer-Scoped, PROMPT 048)
  // ---------------------------------------------------------------------------
  router.get(
    '/:eventId/public-page-config',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const config = await eventService.publicPages.getPublicPageConfig(req.tenantContext!, eid.data);
      res.status(200).json({
        data: { config },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.put(
    '/:eventId/public-page-config',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const eid = uuidParamSchema.safeParse(req.params['eventId']);
      if (!eid.success) {
        throw new ValidationError([{ field: 'eventId', rule: 'INVALID_UUID', message: 'Invalid eventId.' }]);
      }
      const input = parseBodyOrThrow(updatePublicPageConfigBodySchema, req.body);
      const config = await eventService.publicPages.updatePublicPageConfig(
        req.tenantContext!,
        eid.data,
        input,
        extractMeta(req)
      );
      res.status(200).json({
        data: { config },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  app.use('/api/v1/tenants/current/events', router);

  // Reusable Organization Speaker Directory
  const speakerRouter = Router();
  speakerRouter.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  speakerRouter.get(
    '/',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const q = typeof req.query['q'] === 'string' ? req.query['q'] : undefined;
      const includeArchived = req.query['includeArchived'] === 'true';
      const speakers = await eventService.program.listSpeakerProfiles(req.tenantContext!, { q, includeArchived });
      res.status(200).json({ data: { speakers }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  speakerRouter.post(
    '/',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(createSpeakerProfileBodySchema, req.body);
      const speaker = await eventService.program.createSpeakerProfile(req.tenantContext!, input, extractMeta(req));
      res.status(201).json({ data: { speaker }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  speakerRouter.patch(
    '/:profileId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const pid = uuidParamSchema.safeParse(req.params['profileId']);
      if (!pid.success) throw new ValidationError([{ field: 'profileId', rule: 'INVALID_UUID', message: 'Invalid profileId.' }]);
      const patch = parseBodyOrThrow(updateSpeakerProfileBodySchema, req.body);
      const speaker = await eventService.program.updateSpeakerProfile(req.tenantContext!, pid.data, patch, extractMeta(req));
      res.status(200).json({ data: { speaker }, meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' } });
    })
  );

  app.use('/api/v1/tenants/current/speakers', speakerRouter);

  // Public Event Discovery, Pages & Media (PROMPT 048)
  app.get(
    '/api/v1/public/events',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const q = typeof req.query['q'] === 'string' ? req.query['q'] : undefined;
      const eventFormat =
        typeof req.query['format'] === 'string' ? req.query['format'].toUpperCase() : undefined;
      const eventType =
        typeof req.query['type'] === 'string' ? req.query['type'].toUpperCase() : undefined;
      const city = typeof req.query['city'] === 'string' ? req.query['city'] : undefined;
      const upcomingOnly = req.query['upcoming'] === 'true';
      const dateFromRaw =
        typeof req.query['dateFrom'] === 'string' ? new Date(req.query['dateFrom']) : undefined;
      const dateToRaw =
        typeof req.query['dateTo'] === 'string' ? new Date(req.query['dateTo']) : undefined;
      const sortRaw = typeof req.query['sort'] === 'string' ? req.query['sort'].toUpperCase() : undefined;
      const sort =
        sortRaw === 'START_DESC' || sortRaw === 'RECENTLY_PUBLISHED' ? sortRaw : 'START_ASC';
      const page = req.query['page'] ? Number(req.query['page']) : 1;
      const limit = req.query['limit'] ? Number(req.query['limit']) : 12;

      const result = await eventService.publicPages.discoverEvents({
        q,
        eventFormat,
        eventType,
        city,
        upcomingOnly,
        dateFrom: dateFromRaw && !Number.isNaN(dateFromRaw.getTime()) ? dateFromRaw : undefined,
        dateTo: dateToRaw && !Number.isNaN(dateToRaw.getTime()) ? dateToRaw : undefined,
        sort,
        page: Number.isFinite(page) ? page : 1,
        limit: Number.isFinite(limit) ? limit : 12,
      });

      res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  app.get(
    '/api/v1/public/events/sitemap',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const entries = await eventService.publicPages.getPublicSitemapEntries();
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
      res.status(200).json({
        data: { entries },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  app.get(
    '/api/v1/public/events/:orgSlug/:eventSlug',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const orgSlug = String(req.params['orgSlug'] ?? '');
      const eventSlug = String(req.params['eventSlug'] ?? '');
      const event = await eventService.publicPages.getPublicEventPage(orgSlug, eventSlug);
      res.setHeader(
        'Cache-Control',
        event.visibility === 'PUBLIC'
          ? 'public, max-age=30, stale-while-revalidate=60'
          : 'private, no-store'
      );
      res.status(200).json({
        data: { event },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  app.get(
    '/api/v1/public/events/:orgSlug/:eventSlug/media/:fileId',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const orgSlug = String(req.params['orgSlug'] ?? '');
      const eventSlug = String(req.params['eventSlug'] ?? '');
      const fileId = String(req.params['fileId'] ?? '');
      const asset = await eventService.publicPages.getPublicEventMedia(orgSlug, eventSlug, fileId);
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      res.setHeader('Content-Type', asset.mimeType);
      res.status(200).send(asset.buffer);
    })
  );

  // Public Event Agenda Projection (Read-only, respects PUBLISHED & PUBLIC/UNLISTED visibility)
  app.get(
    '/api/v1/public/events/:orgSlug/:eventSlug/agenda',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const orgSlug = String(req.params['orgSlug'] ?? '');
      const eventSlug = String(req.params['eventSlug'] ?? '');
      const trackId = typeof req.query['trackId'] === 'string' ? req.query['trackId'] : undefined;
      const agenda = await eventService.program.getPublicEventAgenda(orgSlug, eventSlug, { trackId });
      const visibility = (agenda as { event?: { visibility?: string } }).event?.visibility;
      res.setHeader(
        'Cache-Control',
        visibility === 'PUBLIC' ? 'public, max-age=30, stale-while-revalidate=60' : 'private, no-store'
      );
      res.status(200).json({
        data: { agenda },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // ---------------------------------------------------------------------------
  // Organization-Scoped Venues & Rooms Routes (PROMPT 044)
  // ---------------------------------------------------------------------------
  const venueRouter = Router();
  venueRouter.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  venueRouter.get(
    '/',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const includeArchived = req.query['includeArchived'] === 'true';
      const venueType = typeof req.query['venueType'] === 'string' ? req.query['venueType'] : undefined;
      const q = typeof req.query['q'] === 'string' ? req.query['q'] : undefined;
      const venues = await eventService.venues.listVenues(req.tenantContext!, {
        includeArchived,
        venueType,
        q,
      });
      res.status(200).json({
        data: { venues },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  venueRouter.post(
    '/',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(createVenueBodySchema, req.body);
      const venue = await eventService.venues.createVenue(req.tenantContext!, input, extractMeta(req));
      res.status(201).json({
        data: { venue },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  venueRouter.get(
    '/:venueId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const vid = uuidParamSchema.safeParse(req.params['venueId']);
      if (!vid.success) {
        throw new ValidationError([{ field: 'venueId', rule: 'INVALID_UUID', message: 'Invalid venueId.' }]);
      }
      const venue = await eventService.venues.getVenueById(req.tenantContext!, vid.data);
      res.status(200).json({
        data: { venue },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  venueRouter.patch(
    '/:venueId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const vid = uuidParamSchema.safeParse(req.params['venueId']);
      if (!vid.success) {
        throw new ValidationError([{ field: 'venueId', rule: 'INVALID_UUID', message: 'Invalid venueId.' }]);
      }
      const patch = parseBodyOrThrow(updateVenueBodySchema, req.body);
      const venue = await eventService.venues.updateVenue(
        req.tenantContext!,
        vid.data,
        patch,
        extractMeta(req)
      );
      res.status(200).json({
        data: { venue },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  venueRouter.post(
    '/:venueId/archive',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'archive'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const vid = uuidParamSchema.safeParse(req.params['venueId']);
      if (!vid.success) {
        throw new ValidationError([{ field: 'venueId', rule: 'INVALID_UUID', message: 'Invalid venueId.' }]);
      }
      const venue = await eventService.venues.archiveVenue(req.tenantContext!, vid.data, extractMeta(req));
      res.status(200).json({
        data: { venue },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  venueRouter.get(
    '/:venueId/rooms',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const vid = uuidParamSchema.safeParse(req.params['venueId']);
      if (!vid.success) {
        throw new ValidationError([{ field: 'venueId', rule: 'INVALID_UUID', message: 'Invalid venueId.' }]);
      }
      const rooms = await eventService.venues.listRooms(req.tenantContext!, vid.data);
      res.status(200).json({
        data: { rooms },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  venueRouter.post(
    '/:venueId/rooms',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const vid = uuidParamSchema.safeParse(req.params['venueId']);
      if (!vid.success) {
        throw new ValidationError([{ field: 'venueId', rule: 'INVALID_UUID', message: 'Invalid venueId.' }]);
      }
      const input = parseBodyOrThrow(createVenueRoomBodySchema, req.body);
      const room = await eventService.venues.createRoom(
        req.tenantContext!,
        vid.data,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: { room },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  venueRouter.patch(
    '/:venueId/rooms/:roomId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const vid = uuidParamSchema.safeParse(req.params['venueId']);
      const rid = uuidParamSchema.safeParse(req.params['roomId']);
      if (!vid.success || !rid.success) {
        throw new ValidationError([{ field: 'roomId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const patch = parseBodyOrThrow(updateVenueRoomBodySchema, req.body);
      const room = await eventService.venues.updateRoom(
        req.tenantContext!,
        vid.data,
        rid.data,
        patch,
        extractMeta(req)
      );
      res.status(200).json({
        data: { room },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  venueRouter.post(
    '/:venueId/rooms/:roomId/archive',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('event', 'archive'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const vid = uuidParamSchema.safeParse(req.params['venueId']);
      const rid = uuidParamSchema.safeParse(req.params['roomId']);
      if (!vid.success || !rid.success) {
        throw new ValidationError([{ field: 'roomId', rule: 'INVALID_UUID', message: 'Invalid UUID parameter.' }]);
      }
      const room = await eventService.venues.archiveRoom(
        req.tenantContext!,
        vid.data,
        rid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: { room },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  app.use('/api/v1/tenants/current/venues', venueRouter);
}
