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
  'Live PostgreSQL 18 Event Capacity, Availability & Waitlists Suite (PROMPT 047)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "event_waitlist_entries" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_capacity_allocations" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_sessions" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_registration_categories" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('enforces capacity updates, atomic parallel overbooking prevention, idempotency, release, waitlist ordering, expiration, RBAC, and cross-tenant isolation', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-ev47-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `ev47-${emails.length}`, provider: 'smtp', accepted: true };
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
        const verifyRes = await request(app).post('/api/v1/auth/verify-email').send({ token });
        expect(verifyRes.status).toBe(200);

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
      const ownerA = await registerAndLogin(`ev47-ownera-${runId}@example.com`, 'Cap Owner A');
      const viewerA = await registerAndLogin(`ev47-viewera-${runId}@example.com`, 'Cap Viewer A');
      const ownerB = await registerAndLogin(`ev47-ownerb-${runId}@example.com`, 'Cap Owner B');

      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Cap Org A ${runId}`, slug: `cap-org-a-${runId}` });
      expect(orgARes.status).toBe(201);
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Cap Org B ${runId}`, slug: `cap-org-b-${runId}` });
      expect(orgBRes.status).toBe(201);
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      // Add viewerA to Org A as VIEWER
      const addViewerRes = await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });
      expect(addViewerRes.status).toBe(201);

      // Create Event in Org A (initially unlimited)
      const evRes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Capacity Summit ${runId}`,
          slug: `capacity-summit-${runId}`,
          eventFormat: 'VIRTUAL',
          summary: 'Event for testing capacity, availability, and waitlists.',
          descriptionHtml: '<p>Full description for publishing validation.</p>',
          startAt: '2027-07-10T09:00:00.000Z',
          endAt: '2027-07-10T18:00:00.000Z',
          timezone: 'UTC',
          registrationStatus: 'OPEN',
          virtualJoinUrl: 'https://stream.aiscripto.local/ev47',
          locationDetails: {
            virtualDescription: 'Live stream via AIScripto Stage',
          },
        });
      expect(evRes.status).toBe(201);
      const eventId = evRes.body.data.event.id as string;

      // Publish event and enable waitlist in registration config
      const pubRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({});
      expect(pubRes.status).toBe(200);

      const regCfgRes = await request(app)
        .put(`/api/v1/tenants/current/events/${eventId}/registration-config`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          enabled: true,
          allowWaitlist: true,
        });
      expect(regCfgRes.status).toBe(200);

      // 1. Unlimited capacity snapshot
      const cap1 = await request(app)
        .get(`/api/v1/tenants/current/events/${eventId}/capacity`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(cap1.status).toBe(200);
      expect(cap1.body.data.capacity.isUnlimited).toBe(true);
      expect(cap1.body.data.capacity.availabilityStatus).toBe('AVAILABLE');

      // 2. Set fixed capacity = 3
      const setCap = await request(app)
        .patch(`/api/v1/tenants/current/events/${eventId}/capacity`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ capacity: 3, reason: 'Initial room cap' });
      expect(setCap.status).toBe(200);
      expect(setCap.body.data.capacity.totalCapacity).toBe(3);
      expect(setCap.body.data.capacity.remainingCapacity).toBe(3);

      // 3. Create category with maxQuantity = 3 and session with capacity = 3
      const catRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/registration-categories`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ code: 'GA', label: 'General Admission', maxQuantity: 3 });
      expect(catRes.status).toBe(201);
      const categoryId = catRes.body.data.category.id as string;

      const sessRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/sessions`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Main Keynote',
          startAt: '2027-07-10T10:00:00.000Z',
          endAt: '2027-07-10T11:30:00.000Z',
          capacity: 3,
        });
      expect(sessRes.status).toBe(201);
      const sessionId = sessRes.body.data.session.id as string;

      // 4. Parallel concurrent allocation race: 6 simultaneous requests for 1 seat each against capacity 3
      const parallelResponses = await Promise.all(
        Array.from({ length: 6 }, (_, idx) =>
          request(app)
            .post(`/api/v1/tenants/current/events/${eventId}/capacity/allocate`)
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({
              idempotencyKey: `race-key-${runId}-${idx}`,
              quantity: 1,
              allocationType: 'OCCUPIED',
              categoryId,
              sessionId,
              reason: `Parallel test ${idx}`,
            })
        )
      );

      const createdCount = parallelResponses.filter((r) => r.status === 201).length;
      const conflictCount = parallelResponses.filter((r) => r.status === 409).length;
      expect(createdCount).toBe(3);
      expect(conflictCount).toBe(3);

      const firstSuccess = parallelResponses.find((r) => r.status === 201)!;
      const allocationId = firstSuccess.body.data.allocation.id as string;

      // 5. Idempotency replay returns 200 deduplicated without double-counting
      const replayRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/capacity/allocate`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          idempotencyKey: firstSuccess.body.data.allocation.idempotencyKey,
          quantity: 1,
          allocationType: 'OCCUPIED',
          categoryId,
          sessionId,
        });
      expect(replayRes.status).toBe(200);
      expect(replayRes.body.data.allocation.deduplicated).toBe(true);
      expect(replayRes.body.data.allocation.id).toBe(allocationId);

      // Verify full & WAITLIST_AVAILABLE
      const fullSnap = await request(app)
        .get(`/api/v1/tenants/current/events/${eventId}/availability`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(fullSnap.status).toBe(200);
      expect(fullSnap.body.data.availability.remainingCapacity).toBe(0);
      expect(fullSnap.body.data.availability.availabilityStatus).toBe('WAITLIST_AVAILABLE');

      // 6. Decreasing capacity below committed (3) is blocked with 409
      const badDecrease = await request(app)
        .patch(`/api/v1/tenants/current/events/${eventId}/capacity`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ capacity: 2, reason: 'Unsafe shrink' });
      expect(badDecrease.status).toBe(409);

      // 7. Release one allocation -> remaining becomes 1
      const relRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/capacity/allocations/${allocationId}/release`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ reason: 'Attendee cancelled' });
      expect(relRes.status).toBe(200);
      expect(relRes.body.data.released).toBe(true);

      const afterRel = await request(app)
        .get(`/api/v1/tenants/current/events/${eventId}/capacity`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(afterRel.status).toBe(200);
      expect(afterRel.body.data.capacity.occupiedCapacity).toBe(2);
      expect(afterRel.body.data.capacity.remainingCapacity).toBe(1);

      // 8. Waitlist deterministic ordering & duplicate active email block
      const w1 = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/waitlist`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          email: 'alice.wait@example.com',
          fullName: 'Alice Wait',
          categoryId,
        });
      expect(w1.status).toBe(201);
      expect(w1.body.data.entry.positionSeq).toBe(1);

      const w2 = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/waitlist`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          email: 'bob.wait@example.com',
          fullName: 'Bob Wait',
          categoryId,
        });
      expect(w2.status).toBe(201);
      expect(w2.body.data.entry.positionSeq).toBe(2);

      const dupWait = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/waitlist`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          email: 'ALICE.WAIT@example.com',
          fullName: 'Alice Duplicate',
          categoryId,
        });
      expect(dupWait.status).toBe(409);

      // 9. Offer w1, backdate offer_expires_at in DB, and expire overdue
      const offerPast = await request(app)
        .patch(`/api/v1/tenants/current/events/${eventId}/waitlist/${w1.body.data.entry.id}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          status: 'OFFERED',
          offerExpiryHours: 24,
          notes: 'Promote first in line',
        });
      expect(offerPast.status).toBe(200);
      expect(offerPast.body.data.entry.status).toBe('OFFERED');

      const backdatePool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        await backdatePool.query(
          `UPDATE "event_waitlist_entries" SET "offer_expires_at" = $2 WHERE "id" = $1::uuid`,
          [w1.body.data.entry.id, new Date(Date.now() - 7 * 3600_000)]
        );
      } finally {
        await backdatePool.end();
      }

      const expRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/waitlist/expire-overdue`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({});
      expect(expRes.status).toBe(200);
      expect(expRes.body.data.expiredCount).toBe(1);

      // Offer w2 and accept
      const offerW2 = await request(app)
        .patch(`/api/v1/tenants/current/events/${eventId}/waitlist/${w2.body.data.entry.id}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ status: 'OFFERED', offerExpiryHours: 48 });
      expect(offerW2.status).toBe(200);

      const acceptW2 = await request(app)
        .patch(`/api/v1/tenants/current/events/${eventId}/waitlist/${w2.body.data.entry.id}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ status: 'ACCEPTED' });
      expect(acceptW2.status).toBe(200);
      expect(acceptW2.body.data.entry.status).toBe('ACCEPTED');

      // 10. RBAC: VIEWER cannot mutate capacity or waitlist
      const viewerPatch = await request(app)
        .patch(`/api/v1/tenants/current/events/${eventId}/capacity`)
        .set('Authorization', `Bearer ${viewerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ capacity: 100, reason: 'Viewer attempt' });
      expect(viewerPatch.status).toBe(403);

      // 11. Cross-tenant isolation: Org B cannot read or mutate Org A capacity or waitlist
      const crossCap = await request(app)
        .get(`/api/v1/tenants/current/events/${eventId}/capacity`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId);
      expect(crossCap.status).toBe(404);

      const crossWait = await request(app)
        .get(`/api/v1/tenants/current/events/${eventId}/waitlist`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId);
      expect(crossWait.status).toBe(404);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
