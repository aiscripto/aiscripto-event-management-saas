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
  'Live PostgreSQL 18 Event Scheduling, Venues, Rooms & Sessions Suite (PROMPT 044)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "event_sessions" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "venue_rooms" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('enforces venues, rooms, hybrid virtual credential protection, multi-day scheduling, room conflict detection, capacity limits, and cross-tenant isolation on live PostgreSQL 18', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-ev44-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `ev44-${emails.length}`, provider: 'smtp', accepted: true };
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
          accessToken: login.body.data.accessToken as string,
        };
      }

      const runId = Date.now().toString(36);
      const ownerA = await registerAndLogin(`ev44-ownera-${runId}@example.com`, 'Sched Owner A');
      const ownerB = await registerAndLogin(`ev44-ownerb-${runId}@example.com`, 'Sched Owner B');

      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Sched Org A ${runId}`, slug: `sched-org-a-${runId}` });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Sched Org B ${runId}`, slug: `sched-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      // 1. Create HYBRID Venue with encrypted private virtual access secret (never leaked in API response)
      const venueRes = await request(app)
        .post('/api/v1/tenants/current/venues')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          name: `Apex Convention Center ${runId}`,
          venueType: 'HYBRID',
          timezone: 'America/New_York',
          maxCapacity: 500,
          address: { street1: '100 Main St', city: 'New York', country: 'US' },
          virtualPlatformMeta: {
            platformName: 'Zoom Events',
            meetingUrl: 'https://zoom.example.com/apex',
            publicVisibility: 'REGISTERED_ONLY',
          },
          privateAccessSecret: 'SUPER-SECRET-HOST-PIN-8899',
        });
      expect(venueRes.status).toBe(201);
      const venueId = venueRes.body.data.venue.id as string;
      expect(venueRes.body.data.venue.hasPrivateVirtualAccess).toBe(true);
      expect(JSON.stringify(venueRes.body)).not.toContain('SUPER-SECRET-HOST-PIN-8899');

      // 2. Create Rooms & verify room capacity <= venue maxCapacity
      const roomTooBig = await request(app)
        .post(`/api/v1/tenants/current/venues/${venueId}/rooms`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ name: 'Oversized Hall', capacity: 800 });
      expect(roomTooBig.status).toBe(422);

      const room1Res = await request(app)
        .post(`/api/v1/tenants/current/venues/${venueId}/rooms`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ name: 'Keynote Hall A', floor: '1', capacity: 200 });
      expect(room1Res.status).toBe(201);
      const room1Id = room1Res.body.data.room.id as string;

      const room2Res = await request(app)
        .post(`/api/v1/tenants/current/venues/${venueId}/rooms`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ name: 'Breakout Room B', floor: '2', capacity: 50 });
      expect(room2Res.status).toBe(201);
      const room2Id = room2Res.body.data.room.id as string;

      // 3. Create Multi-Day Event spanning DST boundary (2027-03-13 to 2027-03-15 America/New_York)
      const evRes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `DST Multi-Day Summit ${runId}`,
          slug: `dst-summit-${runId}`,
          eventFormat: 'HYBRID',
          summary: 'Multi-day conference across DST transition.',
          startAt: '2027-03-13T14:00:00.000Z',
          endAt: '2027-03-15T22:00:00.000Z',
          timezone: 'America/New_York',
          venueId,
        });
      expect(evRes.status).toBe(201);
      const eventId = evRes.body.data.event.id as string;

      // 4. Session outside event dates -> 422
      const outsideSess = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/sessions`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Too Early Talk',
          startAt: '2027-03-12T10:00:00.000Z',
          endAt: '2027-03-12T11:00:00.000Z',
          roomId: room1Id,
        });
      expect(outsideSess.status).toBe(422);

      // 5. Session capacity > room capacity -> 422
      const overCapSess = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/sessions`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Overcrowded Breakout',
          startAt: '2027-03-13T15:00:00.000Z',
          endAt: '2027-03-13T16:00:00.000Z',
          roomId: room2Id,
          capacity: 75,
        });
      expect(overCapSess.status).toBe(422);

      // 6. Valid Session 1 in Room 1
      const s1Res = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/sessions`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Opening Keynote',
          sessionType: 'KEYNOTE',
          startAt: '2027-03-13T15:00:00.000Z',
          endAt: '2027-03-13T16:30:00.000Z',
          roomId: room1Id,
          capacity: 180,
        });
      expect(s1Res.status).toBe(201);
      const s1Id = s1Res.body.data.session.id as string;

      // 7. Overlapping session in SAME room -> 409 Conflict
      const conflictRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/sessions`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Conflicting Talk in Hall A',
          startAt: '2027-03-13T16:00:00.000Z',
          endAt: '2027-03-13T17:00:00.000Z',
          roomId: room1Id,
        });
      expect(conflictRes.status).toBe(409);

      // 8. Concurrent session in DIFFERENT room (Room 2) -> 201 Allowed!
      const parallelRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/sessions`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Parallel Workshop in Room B',
          sessionType: 'WORKSHOP',
          startAt: '2027-03-13T16:00:00.000Z',
          endAt: '2027-03-13T17:00:00.000Z',
          roomId: room2Id,
          capacity: 40,
        });
      expect(parallelRes.status).toBe(201);

      // 9. Update session & verify multi-day schedule overview with DST offsets
      const updRes = await request(app)
        .patch(`/api/v1/tenants/current/events/${eventId}/sessions/${s1Id}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: 'Opening Keynote (Updated)' });
      expect(updRes.status).toBe(200);

      const schedRes = await request(app)
        .get(`/api/v1/tenants/current/events/${eventId}/schedule`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(schedRes.status).toBe(200);
      expect(schedRes.body.data.schedule.isMultiDay).toBe(true);
      expect(schedRes.body.data.schedule.days.length).toBe(3);
      expect(schedRes.body.data.schedule.totalSessions).toBe(2);

      // 10. Cross-tenant venue/room/schedule isolation -> 404
      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/venues/${venueId}`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/events/${eventId}/schedule`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
