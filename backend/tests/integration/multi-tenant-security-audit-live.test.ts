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

function extractInviteToken(text: string): string {
  const match = /\/invitations\/accept\?token=([A-Za-z0-9_-]+)/.exec(text);
  if (!match?.[1]) throw new Error('Invitation token not found in email');
  return decodeURIComponent(match[1]);
}

describe.skipIf(!hasLiveDb)(
  'Live PostgreSQL 18 Multi-Tenant & Organization Security Audit Suite (PROMPT 040)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "organization_settings" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('validates all 10 security personas, cross-tenant BOLA/IDOR, BFLA, mass assignment, suspended/revoked enforcement, rate limiting, and concurrent tenant isolation on live PostgreSQL 18', async () => {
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
            return { messageId: `sec40-${emails.length}`, provider: 'smtp', accepted: true };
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
        const token = extractVerifyToken(emails[emails.length - 1]!.text);
        const ver = await request(app).post('/api/v1/auth/verify-email').send({ token });
        expect(ver.status).toBe(200);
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

      // ─── 1. Provision all 10 Required Personas & Fixtures ─────────────────
      const ownerA = await registerAndLogin(`sec40-ownera-${runId}@example.com`, 'Alpha Owner');
      const ownerB = await registerAndLogin(`sec40-ownerb-${runId}@example.com`, 'Beta Owner');
      const multiUser = await registerAndLogin(`sec40-multi-${runId}@example.com`, 'Multi Org User');
      const adminA = await registerAndLogin(`sec40-admina-${runId}@example.com`, 'Alpha Admin');
      const staffA = await registerAndLogin(`sec40-staffa-${runId}@example.com`, 'Alpha Staff');
      const viewerA = await registerAndLogin(`sec40-viewera-${runId}@example.com`, 'Alpha Viewer');
      const suspendedA = await registerAndLogin(`sec40-suspa-${runId}@example.com`, 'Alpha Suspended');
      const removedA = await registerAndLogin(`sec40-rema-${runId}@example.com`, 'Alpha Removed');
      const pendingEmail = `sec40-pending-${runId}@example.com`;

      // Org A (active)
      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Audit Org Alpha ${runId}`, slug: `audit-alpha-${runId}` });
      expect(orgARes.status).toBe(201);
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      // Org B (active, separate owner)
      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Audit Org Beta ${runId}`, slug: `audit-beta-${runId}` });
      expect(orgBRes.status).toBe(201);
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      // Org C (created by Owner A, then suspended)
      const orgCRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Audit Org Gamma ${runId}`, slug: `audit-gamma-${runId}` });
      expect(orgCRes.status).toBe(201);
      const orgCId = orgCRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgCId);

      // Seed Org A members: adminA, staffA, viewerA, multiUser, suspendedA, removedA
      const addAdmin = await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: adminA.email, roleCode: 'ORG_ADMIN' });
      expect(addAdmin.status).toBe(201);

      const addStaff = await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: staffA.email, roleCode: 'STAFF' });
      expect(addStaff.status).toBe(201);

      const addViewer = await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });
      expect(addViewer.status).toBe(201);

      const addMultiA = await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: multiUser.email, roleCode: 'STAFF' });
      expect(addMultiA.status).toBe(201);

      const addMultiB = await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId)
        .send({ email: multiUser.email, roleCode: 'VIEWER' });
      expect(addMultiB.status).toBe(201);

      const addSusp = await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: suspendedA.email, roleCode: 'STAFF' });
      expect(addSusp.status).toBe(201);
      const suspMembershipId = addSusp.body.data.member.id as string;

      const suspRes = await request(app)
        .post(`/api/v1/tenants/current/members/${suspMembershipId}/suspend`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ reason: 'Security audit suspension test' });
      expect(suspRes.status).toBe(200);

      const addRem = await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: removedA.email, roleCode: 'STAFF' });
      expect(addRem.status).toBe(201);
      const remMembershipId = addRem.body.data.member.id as string;

      const remRes = await request(app)
        .delete(`/api/v1/tenants/current/members/${remMembershipId}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ reason: 'Security audit removal test' });
      expect(remRes.status).toBe(200);

      // Seed Team in Org A and Team in Org B
      const teamARes = await request(app)
        .post('/api/v1/tenants/current/teams')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ name: 'Alpha Ops Team', description: 'Org A private team' });
      expect(teamARes.status).toBe(201);
      const teamAId = teamARes.body.data.team.id as string;

      const teamBRes = await request(app)
        .post('/api/v1/tenants/current/teams')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId)
        .send({ name: 'Beta Ops Team', description: 'Org B private team' });
      expect(teamBRes.status).toBe(201);
      const teamBId = teamBRes.body.data.team.id as string;

      // Seed Pending Invitation in Org A
      const inviteRes = await request(app)
        .post('/api/v1/tenants/current/invitations')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: pendingEmail, roleCode: 'VIEWER', teamIds: [teamAId] });
      expect(inviteRes.status).toBe(201);
      const pendingInviteToken = extractInviteToken(emails[emails.length - 1]!.text);

      // Suspend Org C
      const suspOrgC = await request(app)
        .patch('/api/v1/tenants/current/status')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgCId)
        .send({ status: 'SUSPENDED', reason: 'Compliance hold for audit test' });
      expect(suspOrgC.status).toBe(200);

      // ─── 2. Unauthenticated & Missing/Invalid Tenant Context ──────────────
      const unauthSummary = await request(app).get('/api/v1/tenants/current/workspace-summary');
      expect(unauthSummary.status).toBe(401);

      const missingTenant = await request(app)
        .get('/api/v1/tenants/current/workspace-summary')
        .set('Authorization', `Bearer ${ownerA.accessToken}`);
      expect([400, 403]).toContain(missingTenant.status);

      const bogusTenant = await request(app)
        .get('/api/v1/tenants/current/workspace-summary')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', '00000000-0000-4000-8000-000000000099');
      expect(bogusTenant.status).toBe(403);

      // ─── 3. Cross-Tenant Isolation (BOLA / IDOR) ──────────────────────────
      const crossOrgSummary = await request(app)
        .get('/api/v1/tenants/current/workspace-summary')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(crossOrgSummary.status).toBe(403);

      const crossOrgMembers = await request(app)
        .get('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(crossOrgMembers.status).toBe(403);

      const crossOrgSettings = await request(app)
        .get('/api/v1/tenants/current/settings')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(crossOrgSettings.status).toBe(403);

      // Owner B authenticated in Org B trying to reference Org A's team ID directly
      const crossTeamGet = await request(app)
        .get(`/api/v1/tenants/current/teams/${teamAId}`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId);
      expect(crossTeamGet.status).toBe(404);

      const crossTeamPatch = await request(app)
        .patch(`/api/v1/tenants/current/teams/${teamAId}`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId)
        .send({ name: 'Hijacked Team Name' });
      expect(crossTeamPatch.status).toBe(404);

      // Owner B authenticated in Org B trying to modify Org A's membership ID
      const crossMemberPatch = await request(app)
        .patch(`/api/v1/tenants/current/members/${addStaff.body.data.member.id as string}/role`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId)
        .send({ roleCode: 'VIEWER' });
      expect(crossMemberPatch.status).toBe(404);

      // MT-SEC-03 Regression: Owner A cannot attach Org B's teamId when creating an Org A invitation
      const foreignTeamInvite = await request(app)
        .post('/api/v1/tenants/current/invitations')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          email: `sec40-foreignteam-${runId}@example.com`,
          roleCode: 'STAFF',
          teamIds: [teamBId],
        });
      expect(foreignTeamInvite.status).toBe(404);

      // ─── 4. Role & Permission Matrix (BFLA & Privilege Escalation) ────────
      // Viewer can read workspace summary & members
      const viewerSummary = await request(app)
        .get('/api/v1/tenants/current/workspace-summary')
        .set('Authorization', `Bearer ${viewerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      expect(viewerSummary.status).toBe(200);

      // Viewer cannot mutate teams, settings, roles, or invite
      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/teams')
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ name: 'Unauthorized Viewer Team' })
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .patch('/api/v1/tenants/current/settings/general')
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ displayName: 'Viewer Hijack' })
        ).status
      ).toBe(403);

      // Staff cannot invite or create custom roles
      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/invitations')
            .set('Authorization', `Bearer ${staffA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ email: `sec40-staffinv-${runId}@example.com`, roleCode: 'VIEWER' })
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/roles')
            .set('Authorization', `Bearer ${staffA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({
              code: 'STAFF_ROLE',
              name: 'Staff Role',
              permissions: ['org.read'],
            })
        ).status
      ).toBe(403);

      // Admin cannot escalate to ORG_OWNER via invitation or suspend the organization
      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/invitations')
            .set('Authorization', `Bearer ${adminA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ email: `sec40-adm-own-${runId}@example.com`, roleCode: 'ORG_OWNER' })
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .patch('/api/v1/tenants/current/status')
            .set('Authorization', `Bearer ${adminA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ status: 'SUSPENDED', reason: 'Unauthorized admin suspend attempt' })
        ).status
      ).toBe(403);

      // Owner cannot remove themselves as the last active owner
      const ownerMembers = await request(app)
        .get('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      const ownerMembership = (
        ownerMembers.body.data.members as Array<{ id: string; userId: string }>
      ).find((m) => m.userId === ownerA.id);
      expect(ownerMembership).toBeDefined();

      const selfRemove = await request(app)
        .delete(`/api/v1/tenants/current/members/${ownerMembership!.id}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ reason: 'Last owner protection check' });
      expect([403, 409]).toContain(selfRemove.status);

      // ─── 5. Suspended Member, Revoked Member & Suspended Organization ─────
      expect(
        (
          await request(app)
            .get('/api/v1/tenants/current/workspace-summary')
            .set('Authorization', `Bearer ${suspendedA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .post('/api/v1/auth/switch-tenant')
            .set('Authorization', `Bearer ${suspendedA.accessToken}`)
            .send({ tenantId: orgAId })
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .get('/api/v1/tenants/current/workspace-summary')
            .set('Authorization', `Bearer ${removedA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .post('/api/v1/auth/switch-tenant')
            .set('Authorization', `Bearer ${removedA.accessToken}`)
            .send({ tenantId: orgAId })
        ).status
      ).toBe(403);

      // Suspended Organization C blocks operational requests and switching
      expect(
        (
          await request(app)
            .get('/api/v1/tenants/current/workspace-summary')
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgCId)
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .post('/api/v1/auth/switch-tenant')
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .send({ tenantId: orgCId })
        ).status
      ).toBe(403);

      // ─── 6. Mass Assignment & Strict Envelope Validation (MT-SEC-02) ──────
      const badLockVerPatch = await request(app)
        .patch('/api/v1/tenants/current/settings/general')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ expectedLockVersion: 'bypass-concurrency', displayName: 'Test' });
      expect(badLockVerPatch.status).toBe(422);

      const massAssignReset = await request(app)
        .post('/api/v1/tenants/current/settings/general/reset')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ tenantId: orgBId, injectedField: true });
      expect(massAssignReset.status).toBe(422);

      const massAssignCreateOrg = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: `MassAssign ${runId}`,
          ownerUserId: ownerB.id,
          status: 'ACTIVE',
        });
      expect(massAssignCreateOrg.status).toBe(422);

      const massAssignPatchOrg = await request(app)
        .patch('/api/v1/tenants/current/organization')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ status: 'SUSPENDED', tenantId: orgBId });
      expect(massAssignPatchOrg.status).toBe(422);

      // ─── 7. Concurrent Multi-Org Request Isolation ────────────────────────
      const concurrentResults = await Promise.all(
        Array.from({ length: 12 }, (_, idx) => {
          const targetTenant = idx % 2 === 0 ? orgAId : orgBId;
          return request(app)
            .get('/api/v1/tenants/current/workspace-summary')
            .set('Authorization', `Bearer ${multiUser.accessToken}`)
            .set('X-Tenant-Id', targetTenant)
            .then((res) => ({ expectedTenant: targetTenant, status: res.status, body: res.body }));
        })
      );

      for (const item of concurrentResults) {
        expect(item.status).toBe(200);
        expect(item.body.data.organization.tenantId).toBe(item.expectedTenant);
        const expectedRole = item.expectedTenant === orgAId ? 'STAFF' : 'VIEWER';
        expect(item.body.data.membership.roleCode).toBe(expectedRole);
      }

      // ─── 8. Invitation Preview Privacy & Rate Limiting (MT-SEC-01) ────────
      const previewOk = await request(app)
        .get('/api/v1/invitations/preview')
        .query({ token: pendingInviteToken });
      expect(previewOk.status).toBe(200);
      expect(previewOk.body.data.invitation.maskedEmail).toContain('***@example.com');
      expect(JSON.stringify(previewOk.body)).not.toContain(pendingInviteToken);

      // Exhaust the 30-req/15m IP rate limit (1 already used above -> 29 more allowed, 31st -> 429)
      let hit429 = false;
      for (let i = 0; i < 31; i += 1) {
        const probe = await request(app)
          .get('/api/v1/invitations/preview')
          .query({ token: `invalid-probe-token-${i}-0123456789abcdef` });
        if (probe.status === 429) {
          hit429 = true;
          break;
        }
      }
      expect(hit429).toBe(true);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
