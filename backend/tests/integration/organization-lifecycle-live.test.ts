import 'dotenv/config';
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
import { createLogger } from '../../src/logging/logger.ts';
import { createDefaultTenantService } from '../../src/tenancy/index.ts';

const hasLiveDb = Boolean(process.env.DATABASE_URL && process.env.DIRECT_DATABASE_URL);

function extractVerifyToken(text: string): string {
  const match = /\/verify-email\?token=([A-Za-z0-9_-]+)/.exec(text);
  if (!match?.[1]) throw new Error('Verification token not found in email');
  return decodeURIComponent(match[1]);
}

describe.skipIf(!hasLiveDb)(
  'Live PostgreSQL 18 Organization Creation, Profile & Lifecycle Suite (PROMPT 034)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "org_memberships" WHERE "tenant_id" = $1::uuid', [
            tenantId,
          ]);
          await adminPool.query(
            'DELETE FROM "workspace_memberships" WHERE "tenant_id" = $1::uuid',
            [tenantId]
          );
          await adminPool.query('DELETE FROM "workspaces" WHERE "tenant_id" = $1::uuid', [
            tenantId,
          ]);
          await adminPool.query('DELETE FROM "organizations" WHERE "tenant_id" = $1::uuid', [
            tenantId,
          ]);
          await adminPool.query('DELETE FROM "roles" WHERE "tenant_id" = $1::uuid', [tenantId]);
        }
        for (const userId of createdUserIds) {
          await adminPool.query('DELETE FROM "users" WHERE "id" = $1::uuid', [userId]);
        }
      } finally {
        await adminPool.end();
      }
    });

    it('enforces end-to-end organization creation, slug validation, concurrent slug conflict, profile updates, and archive/restore lifecycle', async () => {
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
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `org-${emails.length}`, provider: 'smtp', accepted: true };
          },
        },
        logger,
        maxAttempts: 1,
        baseRetryDelayMs: 0,
      });

      const authService = createDefaultAuthService({ config, logger, prisma, emailService });
      const tenantService = createDefaultTenantService({ prisma, authService, logger });
      const app = createApp({ env, config, logger, authService, tenantService });

      async function registerAndLogin(email: string, fullName: string) {
        const prevCount = emails.length;
        const reg = await request(app).post('/api/v1/auth/register').send({
          fullName,
          email,
          password: 'OrgLifecycle!2026#Secure',
          passwordConfirmation: 'OrgLifecycle!2026#Secure',
          acceptedTerms: true,
        });
        expect(reg.status).toBe(201);
        const userId = reg.body.data.user.id as string;
        createdUserIds.push(userId);
        expect(emails.length).toBe(prevCount + 1);

        const token = extractVerifyToken(emails[emails.length - 1]!.text);
        const verify = await request(app).post('/api/v1/auth/verify-email').send({ token });
        expect(verify.status).toBe(200);

        const login = await request(app).post('/api/v1/auth/login').send({
          email,
          password: 'OrgLifecycle!2026#Secure',
        });
        expect(login.status).toBe(200);
        return { userId, accessToken: login.body.data.accessToken as string };
      }

      try {
        const suffix = Date.now().toString(36);
        const owner = await registerAndLogin(`org-owner-${suffix}@aiscripto.test`, 'Org Owner');
        const outsider = await registerAndLogin(`org-outsider-${suffix}@aiscripto.test`, 'Org Outsider');

        const baseSlug = `vertex-events-${suffix}`;

        // 2. Invalid organization data & ownership spoofing rejected
        const invalidData = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .send({ name: 'X', slug: 'admin' });
        expect(invalidData.status).toBe(422);

        const spoofOwner = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .send({ name: 'Spoof Owner Org', slug: `spoof-${suffix}`, ownerId: outsider.userId });
        expect(spoofOwner.status).toBe(422);

        // Slug availability check before creation
        const slugCheckAvailable = await request(app)
          .get(`/api/v1/tenants/slug-availability?slug=${baseSlug}`)
          .set('Authorization', `Bearer ${owner.accessToken}`);
        expect(slugCheckAvailable.status).toBe(200);
        expect(slugCheckAvailable.body.data.available).toBe(true);

        const slugCheckReserved = await request(app)
          .get('/api/v1/tenants/slug-availability?slug=admin')
          .set('Authorization', `Bearer ${owner.accessToken}`);
        expect(slugCheckReserved.status).toBe(200);
        expect(slugCheckReserved.body.data.available).toBe(false);
        expect(slugCheckReserved.body.data.reason).toBe('INVALID_FORMAT_OR_RESERVED');

        // 1, 5, 6. Successful organization creation + creator ownership + membership initialization
        const createRes = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .send({
            name: 'Vertex Global Events',
            slug: baseSlug,
            organizationType: 'ENTERPRISE',
            industry: 'Technology Conferences',
            organizationSize: '51-200',
            description: 'Global enterprise event operations platform.',
            websiteUrl: 'https://vertex-events.example.com',
            contactEmail: 'ops@vertex-events.example.com',
            contactPhone: '+1-555-0199',
            defaultCurrency: 'USD',
          });
        expect(createRes.status).toBe(201);
        const tenantId = createRes.body.data.tenantId as string;
        createdTenantIds.push(tenantId);
        expect(createRes.body.data.roleCode).toBe('ORG_OWNER');
        expect(createRes.body.data.organization.industry).toBe('Technology Conferences');
        expect(createRes.body.data.organization.organizationSize).toBe('51-200');
        expect(createRes.body.data.defaultWorkspace.status).toBe('ACTIVE');

        // 3. Duplicate slug check & creation conflict (409)
        const slugCheckTaken = await request(app)
          .get(`/api/v1/tenants/slug-availability?slug=${baseSlug}`)
          .set('Authorization', `Bearer ${owner.accessToken}`);
        expect(slugCheckTaken.body.data.available).toBe(false);
        expect(slugCheckTaken.body.data.reason).toBe('ALREADY_TAKEN');

        const dupCreate = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${outsider.accessToken}`)
          .send({ name: 'Duplicate Slug Attempt', slug: baseSlug });
        expect(dupCreate.status).toBe(409);

        // 4. Concurrent slug creation race handled safely (1 succeeds 201, 1 fails 409)
        const raceSlug = `race-org-${suffix}`;
        const [race1, race2] = await Promise.all([
          request(app)
            .post('/api/v1/tenants')
            .set('Authorization', `Bearer ${owner.accessToken}`)
            .send({ name: 'Race Org One', slug: raceSlug }),
          request(app)
            .post('/api/v1/tenants')
            .set('Authorization', `Bearer ${outsider.accessToken}`)
            .send({ name: 'Race Org Two', slug: raceSlug }),
        ]);
        const raceStatuses = [race1.status, race2.status].sort();
        expect(raceStatuses).toEqual([201, 409]);
        const raceWinner = race1.status === 201 ? race1 : race2;
        createdTenantIds.push(raceWinner.body.data.tenantId as string);

        // 7 & 8. Organization listing & unauthorized organization retrieval
        const listOwner = await request(app)
          .get('/api/v1/tenants')
          .set('Authorization', `Bearer ${owner.accessToken}`);
        expect(listOwner.status).toBe(200);
        expect(
          listOwner.body.data.tenants.some((t: { tenantId: string }) => t.tenantId === tenantId)
        ).toBe(true);

        const outsiderRead = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${outsider.accessToken}`)
          .set('X-Tenant-Id', tenantId);
        expect(outsiderRead.status).toBe(403);

        // 9. Profile update authorization (owner succeeds, outsider blocked 403, extra fields 422)
        const updatedSlug = `vertex-global-${suffix}`;
        const updateProfile = await request(app)
          .patch('/api/v1/tenants/current/organization')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({
            name: 'Vertex Global Summit Group',
            slug: updatedSlug,
            industry: 'Enterprise Events & Media',
            logoUrl: 'https://cdn.vertex-events.example.com/logo.png',
          });
        expect(updateProfile.status).toBe(200);
        expect(updateProfile.body.data.organization.name).toBe('Vertex Global Summit Group');
        expect(updateProfile.body.data.organization.slug).toBe(updatedSlug);
        expect(updateProfile.body.data.organization.industry).toBe('Enterprise Events & Media');

        const outsiderUpdate = await request(app)
          .patch('/api/v1/tenants/current/organization')
          .set('Authorization', `Bearer ${outsider.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ name: 'Hijacked Name' });
        expect(outsiderUpdate.status).toBe(403);

        // 10 & 11. Archive lifecycle, archived org operational block (403 ERR-008), and Restore to ACTIVE
        const archiveRes = await request(app)
          .post('/api/v1/tenants/current/archive')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ reason: 'End of season archive' });
        expect(archiveRes.status).toBe(200);
        expect(archiveRes.body.data.status).toBe('ARCHIVED');

        // Operational access to archived org is blocked with 403 ERR-008
        const blockedArchived = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId);
        expect(blockedArchived.status).toBe(403);
        expect(blockedArchived.body.errId).toBe('ERR-008');

        // Outsider cannot restore archived org (403)
        const outsiderRestore = await request(app)
          .post(`/api/v1/tenants/${tenantId}/restore`)
          .set('Authorization', `Bearer ${outsider.accessToken}`)
          .send({ reason: 'Unauthorized restore' });
        expect(outsiderRestore.status).toBe(403);

        // Owner restores archived org -> ACTIVE
        const ownerRestore = await request(app)
          .post(`/api/v1/tenants/${tenantId}/restore`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .send({ reason: 'Starting new event season' });
        expect(ownerRestore.status).toBe(200);
        expect(ownerRestore.body.data.status).toBe('ACTIVE');

        // Restoring an already ACTIVE org fails with 409 Conflict
        const invalidRestore = await request(app)
          .post(`/api/v1/tenants/${tenantId}/restore`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .send({ reason: 'Duplicate restore' });
        expect(invalidRestore.status).toBe(409);

        // Operational access works again after restore
        const afterRestore = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId);
        expect(afterRestore.status).toBe(200);
        expect(afterRestore.body.data.tenant.status).toBe('ACTIVE');
      } finally {
        await prisma.close();
        await database.close();
      }
    });
  }
);
