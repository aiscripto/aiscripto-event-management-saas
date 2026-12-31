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
  'Live PostgreSQL 18 Organization Membership Management Suite (PROMPT 036)',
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

    it('enforces membership creation, duplicate prevention, role hierarchy, last-owner guard, suspension/reactivation/removal, multi-org isolation, and status enforcement on live PostgreSQL 18', async () => {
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
            return { messageId: `mem-${emails.length}`, provider: 'smtp', accepted: true };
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
        const ownerA = await registerAndLogin(`mem-owner-a-${suffix}@aiscripto.test`, 'Owner A');
        const memberB = await registerAndLogin(`mem-user-b-${suffix}@aiscripto.test`, 'Member B');
        const adminC = await registerAndLogin(`mem-admin-c-${suffix}@aiscripto.test`, 'Admin C');

        // Provision Org A (owned by ownerA) and Org B (owned by memberB for multi-org verification)
        const orgA = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .send({ name: 'Membership Org A', slug: `mem-org-a-${suffix}` });
        expect(orgA.status).toBe(201);
        const tenantAId = orgA.body.data.tenantId as string;
        const ownerAMembershipId = orgA.body.data.membershipId as string;
        createdTenantIds.push(tenantAId);

        const orgB = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${memberB.accessToken}`)
          .send({ name: 'Membership Org B', slug: `mem-org-b-${suffix}` });
        expect(orgB.status).toBe(201);
        const tenantBId = orgB.body.data.tenantId as string;
        createdTenantIds.push(tenantBId);

        // 1. Membership creation: add memberB (VIEWER) & adminC (ORG_ADMIN) to Org A
        const addB = await request(app)
          .post('/api/v1/tenants/current/members')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ email: memberB.email, roleCode: 'VIEWER' });
        expect(addB.status).toBe(201);
        const memberBId = addB.body.data.member.id as string;

        const addC = await request(app)
          .post('/api/v1/tenants/current/members')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ email: adminC.email, roleCode: 'ORG_ADMIN' });
        expect(addC.status).toBe(201);

        // 2. Duplicate membership prevention (409 Conflict)
        const dupB = await request(app)
          .post('/api/v1/tenants/current/members')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ email: memberB.email, roleCode: 'STAFF' });
        expect(dupB.status).toBe(409);

        // 3. Member listing + search
        const listA = await request(app)
          .get('/api/v1/tenants/current/members?q=Member')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(listA.status).toBe(200);
        expect(listA.body.data.members).toHaveLength(1);
        expect(listA.body.data.members[0].id).toBe(memberBId);

        // 4. Authorized role update (Owner promotes Member B -> STAFF)
        const promoteB = await request(app)
          .patch(`/api/v1/tenants/current/members/${memberBId}/role`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ roleCode: 'STAFF' });
        expect(promoteB.status).toBe(200);
        expect(promoteB.body.data.member.roleCode).toBe('STAFF');

        // 5. Unauthorized role updates:
        // - Staff (memberB) cannot update roles (403)
        const staffEscalate = await request(app)
          .patch(`/api/v1/tenants/current/members/${memberBId}/role`)
          .set('Authorization', `Bearer ${memberB.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ roleCode: 'ORG_ADMIN' });
        expect(staffEscalate.status).toBe(403);

        // - ORG_ADMIN (adminC) cannot promote anyone to ORG_OWNER (403) or modify ownerA (403)
        const adminPromoteOwner = await request(app)
          .patch(`/api/v1/tenants/current/members/${memberBId}/role`)
          .set('Authorization', `Bearer ${adminC.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ roleCode: 'ORG_OWNER' });
        expect(adminPromoteOwner.status).toBe(403);

        const adminTouchOwner = await request(app)
          .post(`/api/v1/tenants/current/members/${ownerAMembershipId}/suspend`)
          .set('Authorization', `Bearer ${adminC.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ reason: 'Unauthorized attempt' });
        expect(adminTouchOwner.status).toBe(403);

        // 9. Last-owner protection: ownerA cannot demote, suspend, or remove themselves as last active owner (409)
        const demoteLastOwner = await request(app)
          .patch(`/api/v1/tenants/current/members/${ownerAMembershipId}/role`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ roleCode: 'ORG_ADMIN' });
        expect(demoteLastOwner.status).toBe(409);

        const suspendLastOwner = await request(app)
          .post(`/api/v1/tenants/current/members/${ownerAMembershipId}/suspend`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ reason: 'Self suspend' });
        expect(suspendLastOwner.status).toBe(409);

        const removeLastOwner = await request(app)
          .delete(`/api/v1/tenants/current/members/${ownerAMembershipId}`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(removeLastOwner.status).toBe(409);

        // 10. Cross-tenant membership access: Member B (in Org B context) cannot read Org A's membership ID (404)
        const crossMemberRead = await request(app)
          .get(`/api/v1/tenants/current/members/${ownerAMembershipId}`)
          .set('Authorization', `Bearer ${memberB.accessToken}`)
          .set('X-Tenant-Id', tenantBId);
        expect(crossMemberRead.status).toBe(404);

        // 11. Multi-org user behavior: Member B sees BOTH Org A & Org B via /users/me/memberships
        const myOrgsBefore = await request(app)
          .get('/api/v1/users/me/memberships')
          .set('Authorization', `Bearer ${memberB.accessToken}`);
        expect(myOrgsBefore.status).toBe(200);
        expect(myOrgsBefore.body.data.memberships).toHaveLength(2);

        // 6 & 12. Suspension immediately blocks Member B from Org A APIs (403) while Org B stays accessible (200)
        const suspendB = await request(app)
          .post(`/api/v1/tenants/current/members/${memberBId}/suspend`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ reason: 'Temporary access review' });
        expect(suspendB.status).toBe(200);
        expect(suspendB.body.data.member.status).toBe('SUSPENDED');

        const blockedOrgA = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${memberB.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(blockedOrgA.status).toBe(403);

        const stillActiveOrgB = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${memberB.accessToken}`)
          .set('X-Tenant-Id', tenantBId);
        expect(stillActiveOrgB.status).toBe(200);

        // 7. Reactivation restores Member B's Org A access (200)
        const reactivateB = await request(app)
          .post(`/api/v1/tenants/current/members/${memberBId}/reactivate`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ reason: 'Review complete' });
        expect(reactivateB.status).toBe(200);
        expect(reactivateB.body.data.member.status).toBe('ACTIVE');

        const restoredOrgA = await request(app)
          .get('/api/v1/tenants/current/members/me')
          .set('Authorization', `Bearer ${memberB.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(restoredOrgA.status).toBe(200);
        expect(restoredOrgA.body.data.membership.roleCode).toBe('STAFF');

        // 8. Removal preserves historical record (status = REMOVED) & blocks future Org A access
        const removeB = await request(app)
          .delete(`/api/v1/tenants/current/members/${memberBId}`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ reason: 'Offboarded' });
        expect(removeB.status).toBe(200);

        const removedHistory = await request(app)
          .get('/api/v1/tenants/current/members?status=REMOVED')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(removedHistory.status).toBe(200);
        expect(removedHistory.body.data.members.some((m: { id: string }) => m.id === memberBId)).toBe(
          true
        );

        const blockedAfterRemove = await request(app)
          .get('/api/v1/tenants/current')
          .set('Authorization', `Bearer ${memberB.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(blockedAfterRemove.status).toBe(403);
      } finally {
        await prisma.close();
        await database.close();
      }
    });
  }
);
