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
  'Live PostgreSQL 18 Public Event Pages & Discovery Suite (PROMPT 048)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "event_speakers" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "speaker_profiles" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_sessions" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_tracks" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('enforces public discovery, visibility/draft/archive/suspended privacy, private field redaction, caching headers, page builder RBAC, and cross-tenant URL isolation', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-ev48-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `ev48-${emails.length}`, provider: 'smtp', accepted: true };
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
      const ownerA = await registerAndLogin(`ev48-ownera-${runId}@example.com`, 'Pub Owner A');
      const viewerA = await registerAndLogin(`ev48-viewera-${runId}@example.com`, 'Pub Viewer A');
      const ownerB = await registerAndLogin(`ev48-ownerb-${runId}@example.com`, 'Pub Owner B');

      const orgASlug = `pub-org-a-${runId}`;
      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Pub Org A ${runId}`, slug: orgASlug });
      expect(orgARes.status).toBe(201);
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBSlug = `pub-org-b-${runId}`;
      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Pub Org B ${runId}`, slug: orgBSlug });
      expect(orgBRes.status).toBe(201);
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });

      // 1. Create & publish PUBLIC HYBRID event in Austin with private speaker notes & private access notes
      const pubSlug = `public-summit-${runId}`;
      const pubEvRes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Public Summit ${runId}`,
          slug: pubSlug,
          eventType: 'CONFERENCE',
          eventFormat: 'HYBRID',
          visibility: 'PUBLIC',
          summary: `Public summary ${runId}`,
          descriptionHtml: '<p>Welcome to the summit</p>',
          startAt: '2028-05-10T09:00:00.000Z',
          endAt: '2028-05-10T17:00:00.000Z',
          timezone: 'America/Chicago',
          virtualJoinUrl: 'https://stream.aiscripto.local/pub48',
          locationDetails: {
            venueName: 'Austin Convention Hall',
            city: 'Austin',
            country: 'USA',
            privateAccessNotes: 'SECRET_PIN_9999',
          },
        });
      expect(pubEvRes.status).toBe(201);
      const pubEventId = pubEvRes.body.data.event.id as string;

      await request(app)
        .post(`/api/v1/tenants/current/events/${pubEventId}/speakers`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          fullName: 'Dr. Ada Lovelace',
          title: 'Chief Architect',
          privateNotes: 'CONFIDENTIAL_SPEAKER_FEE',
        });

      const pubRes = await request(app)
        .post(`/api/v1/tenants/current/events/${pubEventId}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({});
      expect(pubRes.status).toBe(200);

      // 2. Create DRAFT event, PRIVATE published event, and UNLISTED published event
      const draftSlug = `draft-ev-${runId}`;
      await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Draft Event ${runId}`,
          slug: draftSlug,
          eventFormat: 'VIRTUAL',
          visibility: 'PUBLIC',
          summary: `Draft summary ${runId}`,
          startAt: '2028-06-01T09:00:00.000Z',
          endAt: '2028-06-01T12:00:00.000Z',
          timezone: 'UTC',
        });

      const privSlug = `private-ev-${runId}`;
      const privEv = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Private Event ${runId}`,
          slug: privSlug,
          eventFormat: 'VIRTUAL',
          visibility: 'PRIVATE',
          summary: `Private summary ${runId}`,
          startAt: '2028-06-02T09:00:00.000Z',
          endAt: '2028-06-02T12:00:00.000Z',
          timezone: 'UTC',
          virtualJoinUrl: 'https://stream.aiscripto.local/priv48',
        });
      await request(app)
        .post(`/api/v1/tenants/current/events/${privEv.body.data.event.id}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({});

      const unlistedSlug = `unlisted-ev-${runId}`;
      const unlistedEv = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Unlisted Event ${runId}`,
          slug: unlistedSlug,
          eventFormat: 'VIRTUAL',
          visibility: 'UNLISTED',
          summary: `Unlisted summary ${runId}`,
          startAt: '2028-06-03T09:00:00.000Z',
          endAt: '2028-06-03T12:00:00.000Z',
          timezone: 'UTC',
          virtualJoinUrl: 'https://stream.aiscripto.local/unlisted48',
        });
      await request(app)
        .post(`/api/v1/tenants/current/events/${unlistedEv.body.data.event.id}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({});

      // 3. Discovery returns ONLY the PUBLIC published event
      const discRes = await request(app)
        .get(`/api/v1/public/events?q=${encodeURIComponent(runId)}&city=Austin&format=HYBRID`);
      expect(discRes.status).toBe(200);
      expect(discRes.headers['cache-control']).toContain('public');
      expect(discRes.body.data.items).toHaveLength(1);
      expect(discRes.body.data.items[0].eventSlug).toBe(pubSlug);

      // 4. Sitemap includes PUBLIC, excludes PRIVATE/DRAFT/UNLISTED
      const sitemapRes = await request(app).get('/api/v1/public/events/sitemap');
      expect(sitemapRes.status).toBe(200);
      const slugsInSitemap = (sitemapRes.body.data.entries as Array<{ eventSlug: string }>).map(
        (e) => e.eventSlug
      );
      expect(slugsInSitemap).toContain(pubSlug);
      expect(slugsInSitemap).not.toContain(privSlug);
      expect(slugsInSitemap).not.toContain(draftSlug);
      expect(slugsInSitemap).not.toContain(unlistedSlug);

      // 5. Public event detail returns event without private fields
      const detailRes = await request(app).get(`/api/v1/public/events/${orgASlug}/${pubSlug}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.headers['cache-control']).toContain('public');
      expect(JSON.stringify(detailRes.body)).not.toContain('SECRET_PIN_9999');
      expect(JSON.stringify(detailRes.body)).not.toContain('CONFIDENTIAL_SPEAKER_FEE');
      expect(detailRes.body.data.event.speakers[0].fullName).toBe('Dr. Ada Lovelace');

      // 6. Unlisted event is accessible directly with private, no-store cache header
      const unlistedDetail = await request(app).get(
        `/api/v1/public/events/${orgASlug}/${unlistedSlug}`
      );
      expect(unlistedDetail.status).toBe(200);
      expect(unlistedDetail.headers['cache-control']).toBe('private, no-store');

      // 7. Draft, Private, Invalid, and Cross-Tenant Org-Slug combinations return 404
      expect((await request(app).get(`/api/v1/public/events/${orgASlug}/${draftSlug}`)).status).toBe(404);
      expect((await request(app).get(`/api/v1/public/events/${orgASlug}/${privSlug}`)).status).toBe(404);
      expect((await request(app).get(`/api/v1/public/events/${orgBSlug}/${pubSlug}`)).status).toBe(404);
      expect((await request(app).get(`/api/v1/public/events/no-such-org/no-such-ev`)).status).toBe(404);

      // 8. Public Page Builder config RBAC & persistence
      const viewerPut = await request(app)
        .put(`/api/v1/tenants/current/events/${pubEventId}/public-page-config`)
        .set('Authorization', `Bearer ${viewerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ ctaLabel: 'Viewer Hack' });
      expect(viewerPut.status).toBe(403);

      const ownerPut = await request(app)
        .put(`/api/v1/tenants/current/events/${pubEventId}/public-page-config`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          accentColor: '#0EA5E9',
          backgroundStyle: 'warm',
          buttonStyle: 'pill',
          ctaLabel: 'Reserve Spot',
        });
      expect(ownerPut.status).toBe(200);
      expect(ownerPut.body.data.config.ctaLabel).toBe('Reserve Spot');

      // 9. Suspended tenant hides its public event from discovery and detail
      const suspendPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        await suspendPool.query(`UPDATE "tenants" SET "status" = 'SUSPENDED' WHERE "id" = $1::uuid`, [
          orgAId,
        ]);
      } finally {
        await suspendPool.end();
      }
      expect((await request(app).get(`/api/v1/public/events/${orgASlug}/${pubSlug}`)).status).toBe(404);
      const discAfterSuspend = await request(app).get(
        `/api/v1/public/events?q=${encodeURIComponent(runId)}`
      );
      expect(discAfterSuspend.status).toBe(200);
      expect(discAfterSuspend.body.data.items).toHaveLength(0);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
