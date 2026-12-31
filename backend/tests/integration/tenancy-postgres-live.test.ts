import 'dotenv/config';
import crypto from 'node:crypto';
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
import {
  buildTenantCacheKey,
  createDefaultTenantService,
  createPrismaTenantRepository,
  createTenantJobEnvelope,
  createTenantJobExecutor,
} from '../../src/tenancy/index.ts';

const hasLiveDb = Boolean(process.env.DATABASE_URL && process.env.DIRECT_DATABASE_URL);

function extractVerifyToken(text: string): string {
  const match = /\/verify-email\?token=([A-Za-z0-9_-]+)/.exec(text);
  if (!match?.[1]) throw new Error('Verification token not found in email');
  return decodeURIComponent(match[1]);
}

describe.skipIf(!hasLiveDb)(
  'Live PostgreSQL 18 Multi-Tenant Isolation & Authorization Suite (PROMPT 031)',
  () => {
    const runId = crypto.randomBytes(5).toString('hex');
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          // Disable immutability trigger on test cleanup only for isolated test tenants
          await adminPool.query(
            'DELETE FROM "org_memberships" WHERE "tenant_id" = $1::uuid',
            [tenantId]
          );
          await adminPool.query(
            'DELETE FROM "workspace_memberships" WHERE "tenant_id" = $1::uuid',
            [tenantId]
          );
          await adminPool.query(
            'DELETE FROM "workspaces" WHERE "tenant_id" = $1::uuid',
            [tenantId]
          );
          await adminPool.query(
            'DELETE FROM "organizations" WHERE "tenant_id" = $1::uuid',
            [tenantId]
          );
          await adminPool.query(
            'DELETE FROM "roles" WHERE "tenant_id" = $1::uuid',
            [tenantId]
          );
        }
        for (const userId of createdUserIds) {
          await adminPool.query('DELETE FROM "users" WHERE "id" = $1::uuid', [userId]);
        }
      } finally {
        await adminPool.end();
      }
    });

    it('enforces end-to-end multi-tenant provisioning, context authorization, suspended org blocking, and strict cross-tenant isolation on PostgreSQL 18', async () => {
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
            return { messageId: `t-${emails.length}`, provider: 'smtp', accepted: true };
          },
        },
        logger,
        maxAttempts: 1,
        baseRetryDelayMs: 0,
      });

      const authService = createDefaultAuthService({ config, logger, prisma, emailService });
      const tenantService = createDefaultTenantService({ prisma, authService, logger });
      const app = createApp({ env, config, logger, authService, tenantService });

      async function registerVerifiedUser(email: string, fullName: string) {
        const prevCount = emails.length;
        const reg = await request(app).post('/api/v1/auth/register').send({
          email,
          password: 'Harbor!Lantern#9284',
          passwordConfirmation: 'Harbor!Lantern#9284',
          fullName,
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
          password: 'Harbor!Lantern#9284',
        });
        expect(login.status).toBe(200);
        return { userId, accessToken: login.body.data.accessToken as string };
      }

      try {
        const userA = await registerVerifiedUser(
          `p031-user-a-${runId}@test.local.invalid`,
          'User Alpha'
        );
        const userB = await registerVerifiedUser(
          `p031-user-b-${runId}@test.local.invalid`,
          'User Beta'
        );

        // 3. Missing organization context -> 400 Bad Request
        const missingCtx = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${userA.accessToken}`);
        expect(missingCtx.status).toBe(400);

        // 4. Invalid organization context -> 400 Bad Request
        const invalidCtx = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${userA.accessToken}`)
          .set('X-Tenant-Id', 'not-a-valid-uuid');
        expect(invalidCtx.status).toBe(400);

        // 1. Tenant creation foundation: User A creates Org A, User B creates Org B
        const slugA = `org-alpha-${runId}`;
        const slugB = `org-beta-${runId}`;

        const createA = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${userA.accessToken}`)
          .send({ name: 'Alpha Events Corp', slug: slugA, defaultCurrency: 'USD' });
        expect(createA.status).toBe(201);
        const tenantAId = createA.body.data.tenantId as string;
        const wsA1Id = createA.body.data.defaultWorkspace.id as string;
        createdTenantIds.push(tenantAId);

        // Duplicate slug rejected with 409 Conflict
        const dupSlug = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${userB.accessToken}`)
          .send({ name: 'Duplicate Alpha', slug: slugA });
        expect(dupSlug.status).toBe(409);

        const createB = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${userB.accessToken}`)
          .send({ name: 'Beta Summit LLC', slug: slugB, defaultCurrency: 'EUR' });
        expect(createB.status).toBe(201);
        const tenantBId = createB.body.data.tenantId as string;
        const wsB1Id = createB.body.data.defaultWorkspace.id as string;
        createdTenantIds.push(tenantBId);

        // 2 & 6. Valid organization context + active membership + switch-tenant JWT re-scoping
        const listA = await request(app)
          .get('/api/v1/tenants')
          .set('Authorization', `Bearer ${userA.accessToken}`);
        expect(listA.status).toBe(200);
        expect(listA.body.data.tenants).toHaveLength(1);
        expect(listA.body.data.tenants[0].tenantId).toBe(tenantAId);

        const switchA = await request(app)
          .post('/api/v1/auth/switch-tenant')
          .set('Authorization', `Bearer ${userA.accessToken}`)
          .send({ tenantId: tenantAId });
        expect(switchA.status).toBe(200);
        const scopedTokenA = switchA.body.data.accessToken as string;

        const currentA = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${scopedTokenA}`);
        expect(currentA.status).toBe(200);
        expect(currentA.body.data.tenant.id).toBe(tenantAId);
        expect(currentA.body.data.organization.name).toBe('Alpha Events Corp');

        // 5. User without organization membership: User B cannot access Org A (403 Forbidden)
        const crossTenantHeader = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${userB.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(crossTenantHeader.status).toBe(403);

        const crossSwitch = await request(app)
          .post('/api/v1/auth/switch-tenant')
          .set('Authorization', `Bearer ${userB.accessToken}`)
          .send({ tenantId: tenantAId });
        expect(crossSwitch.status).toBe(403);

        // 11. Tenant ownership during resource creation (server assigns tenantId; client spoof rejected)
        const spoofCreate = await request(app)
          .post('/api/v1/tenants/current/workspaces')
          .set('Authorization', `Bearer ${scopedTokenA}`)
          .send({ name: 'Spoofed WS', tenantId: tenantBId });
        expect(spoofCreate.status).toBe(422);

        const wsACreated = await request(app)
          .post('/api/v1/tenants/current/workspaces')
          .set('Authorization', `Bearer ${scopedTokenA}`)
          .send({ name: 'EMEA Operations', slug: 'emea-ops' });
        expect(wsACreated.status).toBe(201);
        expect(wsACreated.body.data.workspace.tenantId).toBe(tenantAId);
        const wsA2Id = wsACreated.body.data.workspace.id as string;

        // 8. Cross-tenant record read: User A cannot fetch Org B's workspace by ID (404)
        const crossRead = await request(app)
          .get(`/api/v1/tenants/current/workspaces/${wsB1Id}`)
          .set('Authorization', `Bearer ${scopedTokenA}`);
        expect(crossRead.status).toBe(404);

        // 9. Cross-tenant update attempt: User A cannot update Org B's workspace (404)
        const crossUpdate = await request(app)
          .patch(`/api/v1/tenants/current/workspaces/${wsB1Id}`)
          .set('Authorization', `Bearer ${scopedTokenA}`)
          .send({ name: 'Hijacked Beta Workspace' });
        expect(crossUpdate.status).toBe(404);

        // 10. Cross-tenant deletion attempt: User A cannot archive Org B's workspace (404)
        const crossDelete = await request(app)
          .delete(`/api/v1/tenants/current/workspaces/${wsB1Id}`)
          .set('Authorization', `Bearer ${scopedTokenA}`);
        expect(crossDelete.status).toBe(404);

        // 12. Tenant isolation in nested resources: Org A context with Org B X-Workspace-Id -> 404
        const nestedCross = await request(app)
          .get('/api/v1/tenants/current/workspaces')
          .set('Authorization', `Bearer ${scopedTokenA}`)
          .set('X-Workspace-Id', wsB1Id);
        expect(nestedCross.status).toBe(404);

        // Legitimate nested workspace header succeeds for Org A
        const nestedValid = await request(app)
          .get('/api/v1/tenants/current/workspaces')
          .set('Authorization', `Bearer ${scopedTokenA}`)
          .set('X-Workspace-Id', wsA1Id);
        expect(nestedValid.status).toBe(200);
        expect(nestedValid.body.data.workspaces).toHaveLength(2);

        // Legitimate update & archive inside Org A succeed
        const ownUpdate = await request(app)
          .patch(`/api/v1/tenants/current/workspaces/${wsA2Id}`)
          .set('Authorization', `Bearer ${scopedTokenA}`)
          .send({ name: 'EMEA Operations Updated' });
        expect(ownUpdate.status).toBe(200);
        expect(ownUpdate.body.data.workspace.name).toBe('EMEA Operations Updated');

        const ownArchive = await request(app)
          .delete(`/api/v1/tenants/current/workspaces/${wsA2Id}`)
          .set('Authorization', `Bearer ${scopedTokenA}`);
        expect(ownArchive.status).toBe(200);

        // PROMPT 033: Live PostgreSQL 18 search, keyset pagination, bulk archive, reporting, CSV export, and cross-tenant FK guard
        const wsA3Res = await request(app)
          .post('/api/v1/tenants/current/workspaces')
          .set('Authorization', `Bearer ${scopedTokenA}`)
          .send({ name: '=Formula APAC Hub', slug: 'apac-hub', currencyCode: 'SGD' });
        expect(wsA3Res.status).toBe(201);
        const wsA3Id = wsA3Res.body.data.workspace.id as string;

        const wsA4Res = await request(app)
          .post('/api/v1/tenants/current/workspaces')
          .set('Authorization', `Bearer ${scopedTokenA}`)
          .send({ name: 'LATAM Summit Ops', slug: 'latam-ops', currencyCode: 'USD' });
        expect(wsA4Res.status).toBe(201);
        const wsA4Id = wsA4Res.body.data.workspace.id as string;

        // Tenant-scoped search returns only Org A matches (never Org B)
        const searchA = await request(app)
          .get('/api/v1/tenants/current/workspaces?q=APAC')
          .set('Authorization', `Bearer ${scopedTokenA}`);
        expect(searchA.status).toBe(200);
        expect(searchA.body.data.workspaces).toHaveLength(1);
        expect(searchA.body.data.workspaces[0].id).toBe(wsA3Id);

        // Keyset pagination strictly scoped to Org A
        const page1 = await request(app)
          .get('/api/v1/tenants/current/workspaces?limit=2')
          .set('Authorization', `Bearer ${scopedTokenA}`);
        expect(page1.status).toBe(200);
        expect(page1.body.data.workspaces).toHaveLength(2);
        expect(page1.body.data.pageInfo.hasMore).toBe(true);
        const page2 = await request(app)
          .get(`/api/v1/tenants/current/workspaces?limit=2&cursor=${page1.body.data.pageInfo.nextCursor}`)
          .set('Authorization', `Bearer ${scopedTokenA}`);
        expect(page2.status).toBe(200);
        expect(page2.body.data.workspaces).toHaveLength(1);
        expect(page2.body.data.pageInfo.hasMore).toBe(false);

        // Bulk archive with mixed Org A + Org B workspace IDs archives ONLY Org A's workspace
        const bulkRes = await request(app)
          .post('/api/v1/tenants/current/workspaces/bulk-archive')
          .set('Authorization', `Bearer ${scopedTokenA}`)
          .send({ workspaceIds: [wsA4Id, wsB1Id] });
        expect(bulkRes.status).toBe(200);
        expect(bulkRes.body.data.archivedIds).toEqual([wsA4Id]);
        expect(bulkRes.body.data.archivedCount).toBe(1);

        // Verify Org B's workspace is completely untouched
        const verifyBIntact = await request(app)
          .get(`/api/v1/tenants/current/workspaces/${wsB1Id}`)
          .set('Authorization', `Bearer ${userB.accessToken}`)
          .set('X-Tenant-Id', tenantBId);
        expect(verifyBIntact.status).toBe(200);
        expect(verifyBIntact.body.data.workspace.status).toBe('ACTIVE');

        // Tenant-scoped aggregate report + CSV export (with formula neutralization) run concurrently across Org A & Org B
        const [reportA, reportB, exportA, exportB] = await Promise.all([
          request(app)
            .get('/api/v1/tenants/current/workspaces/report')
            .set('Authorization', `Bearer ${scopedTokenA}`),
          request(app)
            .get('/api/v1/tenants/current/workspaces/report')
            .set('Authorization', `Bearer ${userB.accessToken}`)
            .set('X-Tenant-Id', tenantBId),
          request(app)
            .get('/api/v1/tenants/current/workspaces/export')
            .set('Authorization', `Bearer ${scopedTokenA}`),
          request(app)
            .get('/api/v1/tenants/current/workspaces/export')
            .set('Authorization', `Bearer ${userB.accessToken}`)
            .set('X-Tenant-Id', tenantBId),
        ]);
        expect(reportA.status).toBe(200);
        expect(reportA.body.data.report.tenantId).toBe(tenantAId);
        expect(reportA.body.data.report.activeCount).toBe(2);
        expect(reportA.body.data.report.archivedCount).toBe(2);

        expect(reportB.status).toBe(200);
        expect(reportB.body.data.report.tenantId).toBe(tenantBId);
        expect(reportB.body.data.report.activeCount).toBe(1);
        expect(reportB.body.data.report.archivedCount).toBe(0);

        expect(exportA.status).toBe(200);
        expect(exportA.headers['content-type']).toContain('text/csv');
        expect(exportA.text).toContain("'=Formula APAC Hub");
        expect(exportA.text).not.toContain(wsB1Id);

        expect(exportB.status).toBe(200);
        expect(exportB.text).toContain(wsB1Id);
        expect(exportB.text).not.toContain(wsA3Id);

        // Cross-tenant relationship creation blocked at repository + PostgreSQL RLS layer
        const orgBId = createB.body.data.organization.id as string;
        const tenantRepoCheck = createPrismaTenantRepository(prisma);
        await expect(
          tenantRepoCheck.createWorkspace(
            { tenantId: tenantAId, userId: userA.userId, actorType: 'USER' },
            { organizationId: orgBId, name: 'Cross-Tenant Link Attempt', slug: 'cross-link' },
            { actorUserId: userA.userId, correlationId: null, ipHash: null, userAgent: null }
          )
        ).rejects.toThrow(/does not belong/i);

        // 7. Suspended organization access blocked with 403 ERR-008
        const suspendB = await request(app)
          .patch('/api/v1/tenants/current/status')
          .set('Authorization', `Bearer ${userB.accessToken}`)
          .set('X-Tenant-Id', tenantBId)
          .send({ status: 'SUSPENDED', reason: 'Compliance hold test' });
        expect(suspendB.status).toBe(200);

        const accessSuspendedB = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${userB.accessToken}`)
          .set('X-Tenant-Id', tenantBId);
        expect(accessSuspendedB.status).toBe(403);
        expect(accessSuspendedB.body.errId).toBe('ERR-008');

        // 13. Cache key, concurrent multi-tenant HTTP isolation & live PG background job revalidation
        expect(buildTenantCacheKey(tenantAId, 'workspaces', 'list')).not.toBe(
          buildTenantCacheKey(tenantBId, 'workspaces', 'list')
        );

        // Concurrent requests from Org A and nonexistent org never bleed tenant context
        const nonexistentTenantId = '01940000-0000-7000-8000-999999999999';
        const [concA1, concA2, concNonexistent] = await Promise.all([
          request(app)
            .get('/api/v1/tenants/current')
            .set('Authorization', `Bearer ${scopedTokenA}`),
          request(app)
            .get('/api/v1/tenants/current/workspaces')
            .set('Authorization', `Bearer ${scopedTokenA}`),
          request(app)
            .get('/api/v1/tenants/current')
            .set('Authorization', `Bearer ${userA.accessToken}`)
            .set('X-Tenant-Id', nonexistentTenantId),
        ]);
        expect(concA1.status).toBe(200);
        expect(concA1.body.data.tenant.id).toBe(tenantAId);
        expect(concA2.status).toBe(200);
        expect(concNonexistent.status).toBe(403);

        // Live PostgreSQL TenantJobExecutor revalidation: active Org A passes, suspended Org B fails
        const tenantRepo = createPrismaTenantRepository(prisma);
        const jobExecutor = createTenantJobExecutor({ tenantRepository: tenantRepo, logger });
        const jobOut = await jobExecutor.runTenantJob(
          createTenantJobEnvelope({
            tenantId: tenantAId,
            jobType: 'org.sync',
            payload: { workspaceId: wsA1Id },
          }),
          async (dbCtx, payload) => ({ tenantId: dbCtx.tenantId, workspaceId: payload.workspaceId })
        );
        expect(jobOut).toEqual({ tenantId: tenantAId, workspaceId: wsA1Id });

        await expect(
          jobExecutor.runTenantJob(
            createTenantJobEnvelope({
              tenantId: tenantBId,
              jobType: 'org.sync',
              payload: {},
            }),
            async () => 'blocked'
          )
        ).rejects.toThrow(/not active/i);
      } finally {
        await prisma.close();
        await database.close();
      }
    });
  }
);
