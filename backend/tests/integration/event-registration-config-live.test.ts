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
import { generateUuidV7 } from '../../src/database/uuid.ts';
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
  'Live PostgreSQL 18 Event Registration Configuration Suite (PROMPT 046)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "event_registration_categories" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_settings" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "forms" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('enforces registration config CRUD, window/consent/limit validation, categories, tenant-scoped form linking, preview, RBAC, and cross-tenant isolation on live PostgreSQL 18', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-ev46-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `ev46-${emails.length}`, provider: 'smtp', accepted: true };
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
      const ownerA = await registerAndLogin(`ev46-ownera-${runId}@example.com`, 'Reg Owner A');
      const viewerA = await registerAndLogin(`ev46-viewera-${runId}@example.com`, 'Reg Viewer A');
      const ownerB = await registerAndLogin(`ev46-ownerb-${runId}@example.com`, 'Reg Owner B');

      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Reg Org A ${runId}`, slug: `reg-org-a-${runId}` });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      const wsAId = orgARes.body.data.defaultWorkspace.id as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Reg Org B ${runId}`, slug: `reg-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      const wsBId = orgBRes.body.data.defaultWorkspace.id as string;
      createdTenantIds.push(orgBId);

      await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });

      // Seed one form in Org A and one form in Org B via direct admin pool
      const formAId = generateUuidV7();
      const formBId = generateUuidV7();
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        await adminPool.query(
          `INSERT INTO "forms" ("id", "tenant_id", "workspace_id", "slug", "title", "status", "created_by_user_id")
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::citext, 'Org A Reg Form', 'PUBLISHED', $5::uuid)`,
          [formAId, orgAId, wsAId, `reg-form-a-${runId}`, ownerA.id]
        );
        await adminPool.query(
          `INSERT INTO "forms" ("id", "tenant_id", "workspace_id", "slug", "title", "status", "created_by_user_id")
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::citext, 'Org B Reg Form', 'PUBLISHED', $5::uuid)`,
          [formBId, orgBId, wsBId, `reg-form-b-${runId}`, ownerB.id]
        );
      } finally {
        await adminPool.end();
      }

      const evRes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Reg Config Summit ${runId}`,
          slug: `reg-summit-${runId}`,
          eventFormat: 'VIRTUAL',
          summary: 'Event for testing registration configuration.',
          startAt: '2027-12-01T09:00:00.000Z',
          endAt: '2027-12-02T17:00:00.000Z',
          timezone: 'America/New_York',
          capacity: 200,
        });
      expect(evRes.status).toBe(201);
      const eventId = evRes.body.data.event.id as string;

      // 1. Invalid registration window -> 422
      expect(
        (
          await request(app)
            .put(`/api/v1/tenants/current/events/${eventId}/registration-config`)
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({
              regOpenAt: '2027-11-20T00:00:00.000Z',
              regCloseAt: '2027-11-10T00:00:00.000Z',
            })
        ).status
      ).toBe(422);

      // 2. Consent required without consentText -> 422
      expect(
        (
          await request(app)
            .put(`/api/v1/tenants/current/events/${eventId}/registration-config`)
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ consentRequired: true })
        ).status
      ).toBe(422);

      // 3. Cross-tenant form association (Org A trying to link Org B's form) -> 404
      expect(
        (
          await request(app)
            .put(`/api/v1/tenants/current/events/${eventId}/registration-config`)
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ registrationFormId: formBId })
        ).status
      ).toBe(404);

      // 4. Valid registration config update with Org A's form, approval, limits, consent, timezone
      const updRes = await request(app)
        .put(`/api/v1/tenants/current/events/${eventId}/registration-config`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          enabled: true,
          timezone: 'America/New_York',
          mode: 'APPROVAL_REQUIRED',
          requireApproval: true,
          regOpenAt: '2027-11-01T09:00:00.000Z',
          regCloseAt: '2027-11-30T23:59:00.000Z',
          registrationFormId: formAId,
          maxRegistrations: 250,
          maxPerOrder: 3,
          duplicateEmailPolicy: 'BLOCK',
          consentRequired: true,
          consentText: 'I agree to the event privacy policy and code of conduct.',
        });
      expect(updRes.status).toBe(200);
      expect(updRes.body.data.registrationConfig.linkedForm.id).toBe(formAId);
      expect(updRes.body.data.registrationConfig.config.requireApproval).toBe(true);

      // Validate flags maxRegistrations (250) > capacity (200)
      const valRes = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/registration-config/validate`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(valRes.status).toBe(200);
      expect(valRes.body.data.validation.valid).toBe(false);

      // 5. Registration Categories (PUBLIC VIP + PRIVATE Staff)
      const cat1 = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/registration-categories`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ categoryType: 'VIP', label: 'VIP Executive Pass', maxQuantity: 50, requiresApproval: true });
      expect(cat1.status).toBe(201);

      const cat2 = await request(app)
        .post(`/api/v1/tenants/current/events/${eventId}/registration-categories`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ categoryType: 'STAFF', label: 'Internal Crew', visibility: 'PRIVATE', inviteOnly: true });
      expect(cat2.status).toBe(201);

      // Preview omits PRIVATE category
      const prevRes = await request(app)
        .get(`/api/v1/tenants/current/events/${eventId}/registration-config/preview`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(prevRes.status).toBe(200);
      expect((prevRes.body.data.preview.categories as unknown[]).length).toBe(1);

      // 6. RBAC & Cross-Tenant Isolation
      expect(
        (
          await request(app)
            .put(`/api/v1/tenants/current/events/${eventId}/registration-config`)
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ enabled: false })
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/events/${eventId}/registration-config`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
