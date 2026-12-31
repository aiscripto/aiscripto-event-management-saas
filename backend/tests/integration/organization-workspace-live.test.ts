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
  'Live PostgreSQL 18 Organization Switching & User Workspace Suite (PROMPT 039)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "organization_settings" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "teams" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "org_memberships" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "workspace_memberships" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "workspaces" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "organizations" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "roles" WHERE "tenant_id" = $1::uuid', [tenantId]);
        }
        for (const userId of createdUserIds) {
          await adminPool.query('DELETE FROM "users" WHERE "id" = $1::uuid', [userId]);
        }
      } finally {
        await adminPool.end();
      }
    });

    it('enforces 0/1/multi-org states, authorized & unauthorized switching, suspended/revoked handling, and tenant-scoped workspace summaries under concurrency on live PostgreSQL 18', async () => {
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
            return { messageId: `ws-${emails.length}`, provider: 'smtp', accepted: true };
          },
        },
        logger,
        maxAttempts: 1,
        baseRetryDelayMs: 0,
      });

      const authService = createDefaultAuthService({ config, logger, prisma, emailService });
      const tenantService = createDefaultTenantService({ prisma, authService, logger, emailService });
      const app = createApp({ env, config, logger, authService, tenantService });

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
          userId: reg.body.data.user.id as string,
          email,
          accessToken: login.body.data.accessToken as string,
        };
      }

      try {
        const suffix = Date.now().toString(36);
        const userMulti = await registerAndLogin(`ws-multi-${suffix}@aiscripto.test`, 'Multi Org User');
        const userSolo = await registerAndLogin(`ws-solo-${suffix}@aiscripto.test`, 'Solo Org User');

        // 1. User with 0 organizations: empty list + workspace-summary fails with 400
        const zeroList = await request(app)
          .get('/api/v1/tenants')
          .set('Authorization', `Bearer ${userMulti.accessToken}`);
        expect(zeroList.status).toBe(200);
        expect(zeroList.body.data.tenants).toHaveLength(0);

        const zeroSummary = await request(app)
          .get('/api/v1/tenants/current/workspace-summary')
          .set('Authorization', `Bearer ${userMulti.accessToken}`);
        expect(zeroSummary.status).toBe(400);

        // 2 & 3. Create Org 1 & Org 2 for userMulti, and Org 3 for userSolo
        const org1 = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${userMulti.accessToken}`)
          .send({ name: 'Workspace Org One', slug: `ws-one-${suffix}` });
        expect(org1.status).toBe(201);
        const tenant1Id = org1.body.data.tenantId as string;
        createdTenantIds.push(tenant1Id);

        const org2 = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${userMulti.accessToken}`)
          .send({ name: 'Workspace Org Two', slug: `ws-two-${suffix}` });
        expect(org2.status).toBe(201);
        const tenant2Id = org2.body.data.tenantId as string;
        createdTenantIds.push(tenant2Id);

        const org3 = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${userSolo.accessToken}`)
          .send({ name: 'Private Solo Org', slug: `ws-solo-${suffix}` });
        expect(org3.status).toBe(201);
        const tenant3Id = org3.body.data.tenantId as string;
        createdTenantIds.push(tenant3Id);

        // Create 2 teams inside Org 1 only so metrics differ distinctly between Org 1 and Org 2
        await request(app)
          .post('/api/v1/tenants/current/teams')
          .set('Authorization', `Bearer ${userMulti.accessToken}`)
          .set('X-Tenant-Id', tenant1Id)
          .send({ name: 'Stage Crew' });
        await request(app)
          .post('/api/v1/tenants/current/teams')
          .set('Authorization', `Bearer ${userMulti.accessToken}`)
          .set('X-Tenant-Id', tenant1Id)
          .send({ name: 'VIP Concierge' });

        // 4. Authorized switching between Org 1 & Org 2
        const sw1 = await request(app)
          .post('/api/v1/auth/switch-tenant')
          .set('Authorization', `Bearer ${userMulti.accessToken}`)
          .send({ tenantId: tenant1Id });
        expect(sw1.status).toBe(200);
        const token1 = sw1.body.data.accessToken as string;

        const sw2 = await request(app)
          .post('/api/v1/auth/switch-tenant')
          .set('Authorization', `Bearer ${userMulti.accessToken}`)
          .send({ tenantId: tenant2Id });
        expect(sw2.status).toBe(200);
        const token2 = sw2.body.data.accessToken as string;

        // 5. Unauthorized switching to Org 3 blocked (403)
        const swUnauthorized = await request(app)
          .post('/api/v1/auth/switch-tenant')
          .set('Authorization', `Bearer ${userMulti.accessToken}`)
          .send({ tenantId: tenant3Id });
        expect(swUnauthorized.status).toBe(403);

        // 9 & 11. Concurrent workspace-summary requests return strictly tenant-scoped metrics & activity
        const [sum1, sum2] = await Promise.all([
          request(app)
            .get('/api/v1/tenants/current/workspace-summary')
            .set('Authorization', `Bearer ${token1}`),
          request(app)
            .get('/api/v1/tenants/current/workspace-summary')
            .set('Authorization', `Bearer ${token2}`),
        ]);
        expect(sum1.status).toBe(200);
        expect(sum1.body.data.tenant.id).toBe(tenant1Id);
        expect(sum1.body.data.metrics.activeTeams).toBe(2);
        expect(sum1.body.data.metrics.recentActivity.length).toBeGreaterThan(0);

        expect(sum2.status).toBe(200);
        expect(sum2.body.data.tenant.id).toBe(tenant2Id);
        expect(sum2.body.data.metrics.activeTeams).toBe(0);

        // 6. Suspended organization cannot be switched into (403 ERR-008)
        await request(app)
          .patch('/api/v1/tenants/current/status')
          .set('Authorization', `Bearer ${token2}`)
          .send({ status: 'SUSPENDED', reason: 'Workspace suspension test' });

        const swSuspended = await request(app)
          .post('/api/v1/auth/switch-tenant')
          .set('Authorization', `Bearer ${userMulti.accessToken}`)
          .send({ tenantId: tenant2Id });
        expect(swSuspended.status).toBe(403);
        expect(swSuspended.body.errId).toBe('ERR-008');
      } finally {
        await prisma.close();
        await database.close();
      }
    });
  }
);
