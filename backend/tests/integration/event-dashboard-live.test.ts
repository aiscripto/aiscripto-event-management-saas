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
  'Live PostgreSQL 18 Event Management Dashboard & Operations Suite (PROMPT 049)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "event_category_links" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_categories" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_capacity_allocations" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('computes accurate dashboard metrics, operational alerts, activity timeline, duplication, bulk actions, CSV export, RBAC, and cross-tenant isolation', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-ev49-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `ev49-${emails.length}`, provider: 'smtp', accepted: true };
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
        return {
          id: reg.body.data.user.id as string,
          email,
          accessToken: login.body.data.accessToken as string,
        };
      }

      const runId = Date.now().toString(36);
      const ownerA = await registerAndLogin(`ev49-ownera-${runId}@example.com`, 'Dash Owner A');
      const viewerA = await registerAndLogin(`ev49-viewera-${runId}@example.com`, 'Dash Viewer A');
      const ownerB = await registerAndLogin(`ev49-ownerb-${runId}@example.com`, 'Dash Owner B');

      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Dash Org A ${runId}`, slug: `dash-org-a-${runId}` });
      expect(orgARes.status).toBe(201);
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Dash Org B ${runId}`, slug: `dash-org-b-${runId}` });
      expect(orgBRes.status).toBe(201);
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });

      // Create category in Org A
      const catRes = await request(app)
        .post('/api/v1/tenants/current/events/categories')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ name: 'Leadership', slug: `leadership-${runId}` });
      expect(catRes.status).toBe(201);
      const categoryId = catRes.body.data.category.id as string;

      // Create 2 events in Org A: one published (capacity 10, missing banner -> alert), one draft
      const ev1 = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `=FormulaTitle ${runId}`,
          slug: `dash-ev1-${runId}`,
          eventType: 'CONFERENCE',
          eventFormat: 'VIRTUAL',
          summary: 'Published event for dashboard metrics',
          descriptionHtml: '<p>Full details</p>',
          startAt: '2028-08-10T09:00:00.000Z',
          endAt: '2028-08-10T17:00:00.000Z',
          timezone: 'UTC',
          capacity: 10,
          virtualJoinUrl: 'https://stream.aiscripto.local/ev49',
        });
      expect(ev1.status).toBe(201);
      const ev1Id = ev1.body.data.event.id as string;

      await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({});

      const ev2 = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Draft Ops ${runId}`,
          slug: `dash-ev2-${runId}`,
          eventType: 'WORKSHOP',
          eventFormat: 'IN_PERSON',
          summary: 'Draft workshop',
          startAt: '2028-09-10T09:00:00.000Z',
          endAt: '2028-09-10T12:00:00.000Z',
          timezone: 'UTC',
        });
      expect(ev2.status).toBe(201);
      const ev2Id = ev2.body.data.event.id as string;

      // Allocate 5 of 10 seats on ev1 -> 50% capacity utilization
      await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/capacity/allocate`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ idempotencyKey: `dash-alloc-${runId}`, quantity: 5, allocationType: 'OCCUPIED' });

      // 1. Dashboard Overview
      const dashRes = await request(app)
        .get('/api/v1/tenants/current/events/dashboard')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(dashRes.status).toBe(200);
      const ov = dashRes.body.data.overview;
      expect(ov.summary.totalEvents).toBe(2);
      expect(ov.summary.publishedEvents).toBe(1);
      expect(ov.summary.draftEvents).toBe(1);
      expect(ov.summary.upcomingEvents).toBe(2);
      expect(ov.capacitySummary.totalConfiguredCapacity).toBe(10);
      expect(ov.capacitySummary.totalCommittedCapacity).toBe(5);
      expect(ov.capacitySummary.utilizationPct).toBe(50);
      expect(ov.alerts.some((a: { code: string }) => a.code === 'MISSING_MEDIA')).toBe(true);
      expect(ov.alerts.some((a: { code: string }) => a.code === 'INCOMPLETE_INFO')).toBe(true);
      expect(ov.recentActivity.length).toBeGreaterThan(0);

      // 2. Event Activity Timeline & Alerts
      const actRes = await request(app)
        .get(`/api/v1/tenants/current/events/${ev1Id}/activity`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(actRes.status).toBe(200);
      expect(actRes.body.data.activity.length).toBeGreaterThan(0);

      const alertRes = await request(app)
        .get(`/api/v1/tenants/current/events/${ev1Id}/alerts`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(alertRes.status).toBe(200);
      expect(alertRes.body.data.alerts.some((a: { code: string }) => a.code === 'MISSING_MEDIA')).toBe(true);

      // 3. Duplicate Event
      const dupRes = await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/duplicate`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(dupRes.status).toBe(201);
      const dupId = dupRes.body.data.event.id as string;
      expect(dupRes.body.data.event.title).toContain('Copy of');

      // 4. Bulk Assign Category & Bulk Archive
      const bulkCatRes = await request(app)
        .post('/api/v1/tenants/current/events/bulk/assign-category')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ eventIds: [ev1Id, ev2Id], categoryId });
      expect(bulkCatRes.status).toBe(200);
      expect(bulkCatRes.body.data.assignedCount).toBe(2);

      const bulkArchRes = await request(app)
        .post('/api/v1/tenants/current/events/bulk/archive')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ eventIds: [ev2Id, dupId], reason: 'Cleanup drafts' });
      expect(bulkArchRes.status).toBe(200);
      expect(bulkArchRes.body.data.archivedCount).toBe(2);

      // 5. CSV Export with formula injection neutralization
      const csvRes = await request(app)
        .post('/api/v1/tenants/current/events/export')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ eventIds: [ev1Id] });
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.text).toContain(`'=FormulaTitle ${runId}`);

      // 6. RBAC: VIEWER can read dashboard, cannot duplicate or bulk archive
      expect(
        (
          await request(app)
            .get('/api/v1/tenants/current/events/dashboard')
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
        ).status
      ).toBe(200);
      expect(
        (
          await request(app)
            .post(`/api/v1/tenants/current/events/${ev1Id}/duplicate`)
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
        ).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/events/bulk/archive')
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ eventIds: [ev1Id] })
        ).status
      ).toBe(403);

      // 7. Cross-tenant isolation: Org B dashboard sees 0 events and gets 404 on Org A activity/alerts
      const orgBDash = await request(app)
        .get('/api/v1/tenants/current/events/dashboard')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId);
      expect(orgBDash.status).toBe(200);
      expect(orgBDash.body.data.overview.summary.totalEvents).toBe(0);

      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/events/${ev1Id}/activity`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
