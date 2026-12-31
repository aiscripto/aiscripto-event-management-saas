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
  'Live PostgreSQL 18 Event Management Security & Validation Audit (PROMPT 050)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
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

    it('enforces EV-SEC-01 agenda caching privacy, mass-assignment rejection, spoofed media rejection, invalid state transitions, BOLA/BFLA, and cross-tenant isolation', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-ev50-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `ev50-${emails.length}`, provider: 'smtp', accepted: true };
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
      const ownerA = await registerAndLogin(`ev50-ownera-${runId}@example.com`, 'Sec Owner A');
      const viewerA = await registerAndLogin(`ev50-viewera-${runId}@example.com`, 'Sec Viewer A');
      const ownerB = await registerAndLogin(`ev50-ownerb-${runId}@example.com`, 'Sec Owner B');

      const orgASlug = `sec-org-a-${runId}`;
      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Sec Org A ${runId}`, slug: orgASlug });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Sec Org B ${runId}`, slug: `sec-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });

      // 1. Mass-assignment rejection on POST /events
      const massAssignRes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Mass Assign ${runId}`,
          summary: 'Should fail strict Zod validation',
          startAt: '2028-10-01T09:00:00.000Z',
          endAt: '2028-10-01T17:00:00.000Z',
          tenantId: orgBId,
          status: 'PUBLISHED',
        });
      expect(massAssignRes.status).toBe(422);

      // 2. Spoofed media upload rejection (text masquerading as image/png)
      const spoofUpload = await request(app)
        .post('/api/v1/tenants/current/events/media')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          kind: 'BANNER',
          filename: 'evil.png',
          mimeType: 'image/png',
          contentBase64: Buffer.from('not-a-real-png-script').toString('base64'),
        });
      expect([415, 422]).toContain(spoofUpload.status);

      // 3. Create & publish an UNLISTED event -> verify EV-SEC-01 (agenda Cache-Control: private, no-store)
      const unlistedSlug = `sec-unlisted-${runId}`;
      const evRes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Unlisted Security ${runId}`,
          slug: unlistedSlug,
          eventFormat: 'VIRTUAL',
          visibility: 'UNLISTED',
          summary: 'Unlisted security audit event',
          startAt: '2028-10-02T09:00:00.000Z',
          endAt: '2028-10-02T17:00:00.000Z',
          timezone: 'UTC',
          virtualJoinUrl: 'https://stream.aiscripto.local/sec50',
        });
      expect(evRes.status).toBe(201);
      const eventId = evRes.body.data.event.id as string;

      // Invalid state transition: DRAFT -> COMPLETED must be rejected
      const badTransition = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/status`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ targetStatus: 'COMPLETED' });
      expect([409, 422]).toContain(badTransition.status);

      // Publish unlisted event
      const pubRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({});
      expect(pubRes.status).toBe(200);

      // EV-SEC-01 check: UNLISTED agenda must NOT have Cache-Control: public
      const unlistedAgenda = await request(app).get(
        `/api/v1/public/events/${orgASlug}/${unlistedSlug}/agenda`
      );
      expect(unlistedAgenda.status).toBe(200);
      expect(unlistedAgenda.headers['cache-control']).toBe('private, no-store');

      // 404 agenda must NOT have Cache-Control: public
      const notFoundAgenda = await request(app).get(
        `/api/v1/public/events/${orgASlug}/non-existent-${runId}/agenda`
      );
      expect(notFoundAgenda.status).toBe(404);
      expect(notFoundAgenda.headers['cache-control'] ?? '').not.toContain('public');

      // 4. BFLA (VIEWER) & BOLA (Org B) across protected event endpoints
      expect(
        (
          await request(app)
            .patch(`/api/v1/tenants/current/events/${eventId}`)
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ title: 'Viewer Hack' })
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/events/${eventId}`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      expect(
        (
          await request(app)
            .delete(`/api/v1/tenants/current/events/${eventId}`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
