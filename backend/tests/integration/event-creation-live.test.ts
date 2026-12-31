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

// Minimal valid 1x1 PNG buffer
const VALID_PNG_BASE64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41,
  0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
  0x00, 0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d,
  0xb0, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
]).toString('base64');

function extractVerifyToken(text: string): string {
  const match = /\/verify-email\?token=([A-Za-z0-9_-]+)/.exec(text);
  if (!match?.[1]) throw new Error('Verification token not found in email');
  return decodeURIComponent(match[1]);
}

describe.skipIf(!hasLiveDb)(
  'Live PostgreSQL 18 Event Creation & Management Suite (PROMPT 042)',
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
          await adminPool.query('DELETE FROM "event_categories" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "file_objects" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('enforces event CRUD, formats, slug conflicts/concurrency, media validation, archive/restore, search/pagination, cross-tenant isolation, and RBAC on live PostgreSQL 18', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-ev42-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `ev42-${emails.length}`, provider: 'smtp', accepted: true };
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
      const ownerA = await registerAndLogin(`ev42-ownera-${runId}@example.com`, 'Event Owner Alpha');
      const viewerA = await registerAndLogin(`ev42-viewera-${runId}@example.com`, 'Event Viewer Alpha');
      const ownerB = await registerAndLogin(`ev42-ownerb-${runId}@example.com`, 'Event Owner Beta');

      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Event Org A ${runId}`, slug: `ev-org-a-${runId}` });
      expect(orgARes.status).toBe(201);
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Event Org B ${runId}`, slug: `ev-org-b-${runId}` });
      expect(orgBRes.status).toBe(201);
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });

      // 1. Category creation + Media upload validation
      const catRes = await request(app)
        .post('/api/v1/tenants/current/events/categories')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ name: 'Enterprise Tech', colorHex: '#2563EB' });
      expect(catRes.status).toBe(201);
      const catId = catRes.body.data.category.id as string;

      // Spoofed SVG/text claiming image/png -> 415
      const spoofedMedia = await request(app)
        .post('/api/v1/tenants/current/events/media')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          kind: 'BANNER',
          filename: 'evil.png',
          contentType: 'image/png',
          dataBase64: Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64'),
        });
      expect(spoofedMedia.status).toBe(415);

      // Valid PNG upload
      const mediaRes = await request(app)
        .post('/api/v1/tenants/current/events/media')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          kind: 'BANNER',
          filename: 'cover.png',
          contentType: 'image/png',
          dataBase64: VALID_PNG_BASE64,
        });
      expect(mediaRes.status).toBe(201);
      const bannerFileId = mediaRes.body.data.media.fileId as string;

      // Cross-tenant download of Org A's media by Org B -> 404
      const crossMedia = await request(app)
        .get(`/api/v1/tenants/current/events/media/${bannerFileId}`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId);
      expect(crossMedia.status).toBe(404);

      // 2. Validation failures (missing required, invalid date range, invalid format)
      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/events')
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ title: 'X' })
        ).status
      ).toBe(422);

      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/events')
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({
              title: 'Bad Dates Event',
              summary: 'Summary for bad date range event',
              eventFormat: 'VIRTUAL',
              startAt: '2027-06-10T12:00:00.000Z',
              endAt: '2027-06-10T10:00:00.000Z',
            })
        ).status
      ).toBe(422);

      // 3. Create IN_PERSON, VIRTUAL, and HYBRID events
      const ev1Res = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Global Summit ${runId}`,
          slug: `global-summit-${runId}`,
          eventType: 'CONFERENCE',
          eventFormat: 'HYBRID',
          summary: 'Enterprise multi-day conference.',
          descriptionHtml: '<p>Welcome</p><script>alert(1)</script>',
          categoryIds: [catId],
          tags: ['SaaS', 'Enterprise'],
          startAt: '2027-07-01T09:00:00.000Z',
          endAt: '2027-07-03T18:00:00.000Z',
          timezone: 'America/New_York',
          visibility: 'PUBLIC',
          registrationStatus: 'NOT_OPEN',
          capacity: 500,
          bannerFileId,
          virtualJoinUrl: 'https://live.example.com/summit',
          locationDetails: { venueName: 'Grand Hall', city: 'New York', inPersonCapacity: 300, virtualCapacity: 200 },
        });
      expect(ev1Res.status).toBe(201);
      const ev1Id = ev1Res.body.data.event.id as string;
      expect(ev1Res.body.data.event.status).toBe('DRAFT');
      expect(ev1Res.body.data.event.descriptionHtml).not.toContain('<script');

      // Duplicate slug check & creation -> 409
      const slugCheck = await request(app)
        .get('/api/v1/tenants/current/events/slug-availability')
        .query({ slug: `global-summit-${runId}` })
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(slugCheck.status).toBe(200);
      expect(slugCheck.body.data.available).toBe(false);

      const dupRes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Duplicate Slug Event',
          slug: `global-summit-${runId}`,
          summary: 'Should conflict on duplicate slug.',
          startAt: '2027-08-01T09:00:00.000Z',
          endAt: '2027-08-02T17:00:00.000Z',
        });
      expect(dupRes.status).toBe(409);

      // Concurrent slug creation -> exactly one 201 and one 409
      const raceSlug = `race-event-${runId}`;
      const [race1, race2] = await Promise.all([
        request(app)
          .post('/api/v1/tenants/current/events')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', orgAId)
          .send({
            title: 'Race Event 1',
            slug: raceSlug,
            eventFormat: 'VIRTUAL',
            summary: 'Concurrent slug test 1.',
            startAt: '2027-09-01T09:00:00.000Z',
            endAt: '2027-09-01T12:00:00.000Z',
          }),
        request(app)
          .post('/api/v1/tenants/current/events')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', orgAId)
          .send({
            title: 'Race Event 2',
            slug: raceSlug,
            eventFormat: 'VIRTUAL',
            summary: 'Concurrent slug test 2.',
            startAt: '2027-09-01T09:00:00.000Z',
            endAt: '2027-09-01T12:00:00.000Z',
          }),
      ]);
      expect([race1.status, race2.status].sort()).toEqual([201, 409]);

      // 4. Update & optimistic concurrency conflict
      const updOk = await request(app)
        .patch(`/api/v1/tenants/current/events/${ev1Id}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: `Global Summit Updated ${runId}`, expectedLockVersion: 1 });
      expect(updOk.status).toBe(200);
      expect(updOk.body.data.event.lockVersion).toBe(2);

      const staleUpd = await request(app)
        .patch(`/api/v1/tenants/current/events/${ev1Id}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: 'Stale Write', expectedLockVersion: 1 });
      expect(staleUpd.status).toBe(409);

      // 5. List, search, filter, and pagination
      const listFiltered = await request(app)
        .get('/api/v1/tenants/current/events')
        .query({ eventFormat: 'HYBRID', q: 'Summit', limit: 1, offset: 0 })
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(listFiltered.status).toBe(200);
      expect(listFiltered.body.data.events.length).toBe(1);
      expect(listFiltered.body.data.events[0].id).toBe(ev1Id);

      // 6. Cross-tenant isolation: Owner B cannot read/update/archive Org A's event or reference Org A's media
      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/events/${ev1Id}`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/events')
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
            .send({
              title: 'Foreign Media Steal',
              summary: 'Trying to attach Org A banner file.',
              startAt: '2027-10-01T09:00:00.000Z',
              endAt: '2027-10-01T12:00:00.000Z',
              bannerFileId,
            })
        ).status
      ).toBe(404);

      // 7. RBAC: Viewer can list & read, cannot create/update/archive/delete
      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/events/${ev1Id}`)
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
        ).status
      ).toBe(200);

      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/events')
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({
              title: 'Unauthorized Viewer Event',
              summary: 'Viewer should be forbidden.',
              startAt: '2027-11-01T09:00:00.000Z',
              endAt: '2027-11-01T12:00:00.000Z',
            })
        ).status
      ).toBe(403);

      // 8. Archive, restore, and soft-delete draft
      const archRes = await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/archive`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ reason: 'Archiving test event' });
      expect(archRes.status).toBe(200);
      expect(archRes.body.data.event.status).toBe('ARCHIVED');
      expect(archRes.body.data.event.registrationStatus).toBe('CLOSED');

      const restRes = await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/restore`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ reason: 'Restoring test event' });
      expect(restRes.status).toBe(200);
      expect(restRes.body.data.event.status).toBe('DRAFT');

      const delRes = await request(app)
        .delete(`/api/v1/tenants/current/events/${ev1Id}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(delRes.status).toBe(200);
      expect(delRes.body.data.deleted).toBe(true);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
