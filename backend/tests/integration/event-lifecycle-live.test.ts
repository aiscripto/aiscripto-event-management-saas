import 'dotenv/config';
import os from 'node:os';
import path from 'node:path';
import { Writable } from 'node:stream';
import pg from 'pg';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.ts';
import { createDefaultAuthService } from '../../src/auth/index.ts';
import { buildAppConfig } from '../../src/config/config.ts';
import { loadEnvOrThrow } from '../../src/config/env.ts';
import { createDatabaseManager } from '../../src/database/connection.ts';
import { createPrismaClientManager } from '../../src/database/prisma.ts';
import { createEmailService, type EmailMessage } from '../../src/email/index.ts';
import { createEventService } from '../../src/events/index.ts';
import { createLogger } from '../../src/logging/logger.ts';
import { LocalFilesystemStorageAdapter } from '../../src/storage/storage.ts';
import { createDefaultTenantService } from '../../src/tenancy/index.ts';

const hasLiveDb = Boolean(process.env.DATABASE_URL && process.env.DIRECT_DATABASE_URL);

function extractVerifyToken(text: string): string {
  const match = /\/verify-email\?token=([A-Za-z0-9_-]+)/.exec(text);
  if (!match?.[1]) throw new Error('Verification token not found in email');
  return decodeURIComponent(match[1]);
}

describe.skipIf(!hasLiveDb)(
  'Live PostgreSQL 18 Event Lifecycle & Publishing Suite (PROMPT 043)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "event_category_links" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_settings" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "organization_settings" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "org_memberships" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "workspace_memberships" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "roles" WHERE "tenant_id" = $1::uuid', [tenantId]);
        }
        for (const userId of createdUserIds) {
          await adminPool.query('DELETE FROM "users" WHERE "id" = $1::uuid', [userId]);
        }
      } finally {
        await adminPool.end();
      }
    });

    it('enforces valid/invalid transitions, publish checklist, draft privacy, scheduled publish + idempotent retries, unpublish/republish, cancellation, concurrent locking, cross-tenant isolation, and audit history on live PostgreSQL 18', async () => {
      const env = loadEnvOrThrow({
        ...process.env,
        NODE_ENV: 'test',
        AUTH_REQUIRE_VERIFIED_EMAIL_ON_LOGIN: 'true',
      });
      const config = buildAppConfig(env);
      const logger = createLogger({
        level: 'silent',
        destination: new Writable({
          write(_c, _e, cb) {
            cb();
          },
        }),
      });

      const database = createDatabaseManager(config, logger);
      const prisma = createPrismaClientManager(config, logger, database);
      const storage = new LocalFilesystemStorageAdapter({
        baseDir: path.join(os.tmpdir(), `aiscripto-ev43-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `ev43-${emails.length}`, provider: 'smtp', accepted: true };
          },
        },
        logger,
        maxAttempts: 1,
        baseRetryDelayMs: 0,
      });

      const authService = createDefaultAuthService({ config, logger, prisma, emailService });
      const tenantService = createDefaultTenantService({ prisma, authService, logger, emailService });
      const eventService = createEventService({ prisma, storage, logger });
      const app = createApp({ env, config, logger, authService, tenantService, eventService });

      async function registerAndLogin(email: string, fullName: string) {
        const reg = await request(app).post('/api/v1/auth/register').send({
          fullName,
          email,
          password: 'Harbor!Lantern#9284',
          passwordConfirmation: 'Harbor!Lantern#9284',
          acceptedTerms: true,
        });
        expect(reg.status).toBe(201);
        createdUserIds.push(reg.body.data.user.id as string);
        const token = extractVerifyToken(emails[emails.length - 1]!.text);
        await request(app).post('/api/v1/auth/verify-email').send({ token });
        const login = await request(app).post('/api/v1/auth/login').send({
          email,
          password: 'Harbor!Lantern#9284',
        });
        expect(login.status).toBe(200);
        return {
          id: reg.body.data.user.id as string,
          email,
          accessToken: login.body.data.accessToken as string,
        };
      }

      const runId = Date.now().toString(36);
      const ownerA = await registerAndLogin(`ev43-ownera-${runId}@example.com`, 'Lifecycle Owner A');
      const viewerA = await registerAndLogin(`ev43-viewera-${runId}@example.com`, 'Lifecycle Viewer A');
      const ownerB = await registerAndLogin(`ev43-ownerb-${runId}@example.com`, 'Lifecycle Owner B');

      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `LC Org A ${runId}`, slug: `lc-org-a-${runId}` });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `LC Org B ${runId}`, slug: `lc-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });

      // 1. Create incomplete IN_PERSON draft (missing venue) -> publish fails 422
      const evRes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Lifecycle Summit ${runId}`,
          slug: `lifecycle-summit-${runId}`,
          eventFormat: 'IN_PERSON',
          summary: 'Enterprise lifecycle validation test event.',
          startAt: '2027-08-10T09:00:00.000Z',
          endAt: '2027-08-11T17:00:00.000Z',
          timezone: 'America/New_York',
          locationDetails: { privateAccessNotes: 'SECRET-DOOR-CODE-999' },
        });
      expect(evRes.status).toBe(201);
      const eventId = evRes.body.data.event.id as string;

      // Preview strips privateAccessNotes and marks draft as not publicly accessible
      const previewRes = await request(app)
        .get(`/api/v1/tenants/current/events/${eventId}/preview`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(previewRes.status).toBe(200);
      expect(previewRes.body.data.preview.isPubliclyAccessible).toBe(false);
      expect(JSON.stringify(previewRes.body.data.preview.publicLocation)).not.toContain('SECRET-DOOR-CODE');
      expect(previewRes.body.data.preview.checklist.ready).toBe(false);

      // Publish fails 422 until venue is added
      const failPub = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({});
      expect(failPub.status).toBe(422);

      // Invalid transition DRAFT -> COMPLETED (409) & registration OPEN while DRAFT (409)
      expect(
        (
          await request(app)
            .post(`/api/v1/tenants/current/events/${eventId}/status`)
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ targetStatus: 'COMPLETED' })
        ).status
      ).toBe(409);

      expect(
        (
          await request(app)
            .patch(`/api/v1/tenants/current/events/${eventId}/registration-status`)
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ registrationStatus: 'OPEN' })
        ).status
      ).toBe(409);

      // 2. Complete venue details -> Schedule Publish -> Execute Scheduled Publish twice (idempotency!)
      await request(app)
        .patch(`/api/v1/tenants/current/events/${eventId}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ locationDetails: { venueName: 'Metro Hall', city: 'New York' } });

      const futureIso = new Date(Date.now() + 3600_000).toISOString();
      const schedRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/schedule-publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ scheduledPublishAt: futureIso });
      expect(schedRes.status).toBe(200);
      expect(schedRes.body.data.lifecycle.status).toBe('SCHEDULED');
      const jobKey = schedRes.body.data.lifecycle.jobKey as string;

      // First scheduled job execution publishes the event
      const exec1 = await eventService.lifecycle.executeScheduledPublish({
        tenantId: orgAId,
        eventId,
        jobKey,
      });
      expect(exec1.outcome).toBe('PUBLISHED');
      expect(exec1.domainEventEmitted).toBe(true);

      // Duplicate / retried job execution is a safe NO-OP with zero duplicate notifications
      const exec2 = await eventService.lifecycle.executeScheduledPublish({
        tenantId: orgAId,
        eventId,
        jobKey,
      });
      expect(exec2.outcome).toBe('NOOP_ALREADY_PROCESSED');
      expect(exec2.domainEventEmitted).toBe(false);

      // 3. Separated Registration Status: OPEN -> CLOSED while PUBLISHED
      const regOpen = await request(app)
        .patch(`/api/v1/tenants/current/events/${eventId}/registration-status`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ registrationStatus: 'OPEN' });
      expect(regOpen.status).toBe(200);
      expect(regOpen.body.data.lifecycle.registrationStatus).toBe('OPEN');

      // 4. Unpublish -> Republish
      const unpub = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/unpublish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ reason: 'Updating agenda before relaunch' });
      expect(unpub.status).toBe(200);
      expect(unpub.body.data.lifecycle.status).toBe('DRAFT');
      expect(unpub.body.data.lifecycle.registrationStatus).toBe('NOT_OPEN');

      const repub = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ openRegistration: true });
      expect(repub.status).toBe(200);
      expect(repub.body.data.lifecycle.status).toBe('PUBLISHED');
      expect(repub.body.data.lifecycle.registrationStatus).toBe('OPEN');
      const currentLock = repub.body.data.lifecycle.lockVersion as number;

      // 5. Concurrent status changes with same expectedLockVersion -> [200, 409]
      const [conc1, conc2] = await Promise.all([
        request(app)
          .post(`/api/v1/tenants/current/events/${eventId}/status`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', orgAId)
          .send({ targetStatus: 'ONGOING', expectedLockVersion: currentLock }),
        request(app)
          .post(`/api/v1/tenants/current/events/${eventId}/cancel`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', orgAId)
          .send({
            reason: 'Concurrent cancel race test',
            confirmCancellation: true,
            expectedLockVersion: currentLock,
          }),
      ]);
      expect([conc1.status, conc2.status].sort()).toEqual([200, 409]);

      // 6. Cancel event (if still ONGOING) and verify registration forced CLOSED
      if (conc1.status === 200) {
        const cancelRes = await request(app)
          .post(`/api/v1/tenants/current/events/${eventId}/cancel`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', orgAId)
          .send({ reason: 'Severe weather safety notice', confirmCancellation: true });
        expect(cancelRes.status).toBe(200);
        expect(cancelRes.body.data.lifecycle.status).toBe('CANCELLED');
        expect(cancelRes.body.data.lifecycle.registrationStatus).toBe('CLOSED');
      }

      // 7. Cross-tenant isolation & RBAC
      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/events/${eventId}/status-history`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      expect(
        (
          await request(app)
            .post(`/api/v1/tenants/current/events/${eventId}/publish`)
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({})
        ).status
      ).toBe(403);

      // 8. Audit history recorded all transitions
      const histRes = await request(app)
        .get(`/api/v1/tenants/current/events/${eventId}/status-history`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(histRes.status).toBe(200);
      expect((histRes.body.data.history as unknown[]).length).toBeGreaterThanOrEqual(5);

      // Verify domain event bus recorded unique idempotency keys
      const emitted = eventService.lifecycle.getDispatchedDomainEvents();
      const uniqueKeys = new Set(emitted.map((e) => e.idempotencyKey));
      expect(uniqueKeys.size).toBe(emitted.length);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
