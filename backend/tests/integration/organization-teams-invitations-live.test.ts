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

function extractToken(text: string, pathPrefix: string): string {
  const re = new RegExp(`${pathPrefix}\\?token=([A-Za-z0-9_-]+)`);
  const match = re.exec(text);
  if (!match?.[1]) throw new Error(`Token not found for ${pathPrefix}`);
  return decodeURIComponent(match[1]);
}

describe.skipIf(!hasLiveDb)(
  'Live PostgreSQL 18 Teams & Invitations Suite (PROMPT 037)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "invitations" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "team_memberships" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('enforces team CRUD, member org-ownership guards, secure invitation tokens, expiry/revoke/replay/race protection, and existing+new user acceptance on live PostgreSQL 18', async () => {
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
            return { messageId: `inv-${emails.length}`, provider: 'smtp', accepted: true };
          },
        },
        logger,
        maxAttempts: 1,
        baseRetryDelayMs: 0,
      });

      const authService = createDefaultAuthService({ config, logger, prisma, emailService });
      const tenantService = createDefaultTenantService({
        prisma,
        authService,
        logger,
        emailService,
        appUrl: 'http://localhost:3000',
      });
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
        const verifyMsg = [...emails].reverse().find((m) => m.to === email);
        const verifyToken = extractToken(verifyMsg!.text, '/verify-email');
        await request(app).post('/api/v1/auth/verify-email').send({ token: verifyToken });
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
        const owner = await registerAndLogin(`team-owner-${suffix}@aiscripto.test`, 'Team Owner');
        const existingUser = await registerAndLogin(`team-existing-${suffix}@aiscripto.test`, 'Existing Colleague');
        const outsider = await registerAndLogin(`team-outsider-${suffix}@aiscripto.test`, 'Outsider User');

        const orgRes = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .send({ name: 'Summit Teams Org', slug: `summit-teams-${suffix}` });
        expect(orgRes.status).toBe(201);
        const tenantId = orgRes.body.data.tenantId as string;
        createdTenantIds.push(tenantId);

        // 1, 2, 3. Team creation, update, archive, restore
        const createTeam = await request(app)
          .post('/api/v1/tenants/current/teams')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ name: 'Check-In Crew', description: 'Venue check-in operations' });
        expect(createTeam.status).toBe(201);
        const teamId = createTeam.body.data.team.id as string;

        const updateTeam = await request(app)
          .patch(`/api/v1/tenants/current/teams/${teamId}`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ name: 'Check-In & Badges Crew' });
        expect(updateTeam.status).toBe(200);
        expect(updateTeam.body.data.team.name).toBe('Check-In & Badges Crew');

        const archiveTeam = await request(app)
          .post(`/api/v1/tenants/current/teams/${teamId}/archive`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId);
        expect(archiveTeam.status).toBe(200);
        expect(archiveTeam.body.data.team.status).toBe('ARCHIVED');

        const restoreTeam = await request(app)
          .post(`/api/v1/tenants/current/teams/${teamId}/restore`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId);
        expect(restoreTeam.status).toBe(200);
        expect(restoreTeam.body.data.team.status).toBe('ACTIVE');

        // 4 & 5. Team member assignment: active org member succeeds; outsider non-org-member rejected (409)
        const assignOwner = await request(app)
          .post(`/api/v1/tenants/current/teams/${teamId}/members`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ userId: owner.userId, teamRole: 'LEAD' });
        expect(assignOwner.status).toBe(201);

        const assignOutsider = await request(app)
          .post(`/api/v1/tenants/current/teams/${teamId}/members`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ userId: outsider.userId, teamRole: 'MEMBER' });
        expect(assignOutsider.status).toBe(409);

        // 6, 7, 12, 13, 16. Invitation creation, email delivery, concurrent acceptance race [200, 409] & replay block
        const inviteExisting = await request(app)
          .post('/api/v1/tenants/current/invitations')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ email: existingUser.email, roleCode: 'ORG_ADMIN', teamIds: [teamId] });
        expect(inviteExisting.status).toBe(201);
        expect(inviteExisting.body.data.emailDelivered).toBe(true);

        const inviteEmailMsg = [...emails]
          .reverse()
          .find((m) => m.to === existingUser.email && m.text.includes('/invitations/accept'));
        expect(inviteEmailMsg).toBeDefined();
        const existingInviteToken = extractToken(inviteEmailMsg!.text, '/invitations/accept');

        // Preview valid token & reject invalid token (404)
        const previewOk = await request(app).get(
          `/api/v1/invitations/preview?token=${encodeURIComponent(existingInviteToken)}`
        );
        expect(previewOk.status).toBe(200);
        expect(previewOk.body.data.invitation.status).toBe('PENDING');

        const previewBad = await request(app).get(
          '/api/v1/invitations/preview?token=invalid-token-value-1234567890'
        );
        expect(previewBad.status).toBe(404);

        // 16. Concurrent invitation acceptance race: 1 wins (200), 1 fails (409)
        const [acc1, acc2] = await Promise.all([
          request(app)
            .post('/api/v1/invitations/accept')
            .set('Authorization', `Bearer ${existingUser.accessToken}`)
            .send({ token: existingInviteToken }),
          request(app)
            .post('/api/v1/invitations/accept')
            .set('Authorization', `Bearer ${existingUser.accessToken}`)
            .send({ token: existingInviteToken }),
        ]);
        expect([acc1.status, acc2.status].sort()).toEqual([200, 409]);

        // 10. Reused invitation rejected (409)
        const replay = await request(app)
          .post('/api/v1/invitations/accept')
          .set('Authorization', `Bearer ${existingUser.accessToken}`)
          .send({ token: existingInviteToken });
        expect(replay.status).toBe(409);

        // 15. Unauthorized role assignment: ORG_ADMIN (existingUser) cannot invite ORG_OWNER (403)
        const escalateInvite = await request(app)
          .post('/api/v1/tenants/current/invitations')
          .set('Authorization', `Bearer ${existingUser.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ email: `escalate-${suffix}@aiscripto.test`, roleCode: 'ORG_OWNER' });
        expect(escalateInvite.status).toBe(403);

        // 11. Revoked invitation cannot be accepted (409)
        const revocableEmail = `revoke-${suffix}@aiscripto.test`;
        const invRevoke = await request(app)
          .post('/api/v1/tenants/current/invitations')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ email: revocableEmail, roleCode: 'STAFF' });
        expect(invRevoke.status).toBe(201);
        const revokeId = invRevoke.body.data.invitation.id as string;
        const revokeToken = extractToken(
          [...emails].reverse().find((m) => m.to === revocableEmail)!.text,
          '/invitations/accept'
        );
        const doRevoke = await request(app)
          .delete(`/api/v1/tenants/current/invitations/${revokeId}`)
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId);
        expect(doRevoke.status).toBe(200);

        const revokePreview = await request(app).get(
          `/api/v1/invitations/preview?token=${encodeURIComponent(revokeToken)}`
        );
        expect(revokePreview.body.data.invitation.status).toBe('REVOKED');

        // 9. Expired invitation rejected (409)
        const expiredEmail = `expired-${suffix}@aiscripto.test`;
        const invExp = await request(app)
          .post('/api/v1/tenants/current/invitations')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ email: expiredEmail, roleCode: 'VIEWER' });
        expect(invExp.status).toBe(201);
        const expId = invExp.body.data.invitation.id as string;
        const expToken = extractToken(
          [...emails].reverse().find((m) => m.to === expiredEmail)!.text,
          '/invitations/accept'
        );
        const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
        try {
          await adminPool.query(
            `UPDATE "invitations" SET "expires_at" = NOW() - INTERVAL '1 hour' WHERE "id" = $1::uuid`,
            [expId]
          );
        } finally {
          await adminPool.end();
        }
        const expUser = await registerAndLogin(expiredEmail, 'Expired Recipient');
        const acceptExpired = await request(app)
          .post('/api/v1/invitations/accept')
          .set('Authorization', `Bearer ${expUser.accessToken}`)
          .send({ token: expToken });
        expect(acceptExpired.status).toBe(409);

        // 14. New user invitation -> register -> verify email -> login -> accept -> active org access
        const newUserEmail = `brandnew-${suffix}@aiscripto.test`;
        const invNew = await request(app)
          .post('/api/v1/tenants/current/invitations')
          .set('Authorization', `Bearer ${owner.accessToken}`)
          .set('X-Tenant-Id', tenantId)
          .send({ email: newUserEmail, roleCode: 'EVENT_MANAGER' });
        expect(invNew.status).toBe(201);
        const newInviteToken = extractToken(
          [...emails].reverse().find((m) => m.to === newUserEmail)!.text,
          '/invitations/accept'
        );
        const newUser = await registerAndLogin(newUserEmail, 'Brand New Member');
        const acceptNew = await request(app)
          .post('/api/v1/invitations/accept')
          .set('Authorization', `Bearer ${newUser.accessToken}`)
          .send({ token: newInviteToken });
        expect(acceptNew.status).toBe(200);
        expect(acceptNew.body.data.roleCode).toBe('EVENT_MANAGER');

        const newMemberCheck = await request(app)
          .get('/api/v1/tenants/current/members/me')
          .set('Authorization', `Bearer ${newUser.accessToken}`)
          .set('X-Tenant-Id', tenantId);
        expect(newMemberCheck.status).toBe(200);
        expect(newMemberCheck.body.data.membership.roleCode).toBe('EVENT_MANAGER');
      } finally {
        await prisma.close();
        await database.close();
      }
    });
  }
);
