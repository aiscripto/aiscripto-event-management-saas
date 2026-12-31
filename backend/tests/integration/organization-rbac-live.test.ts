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
  'Live PostgreSQL 18 Organization RBAC, Custom Roles & Escalation Suite (PROMPT 038)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "org_memberships" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "workspace_memberships" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "workspaces" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "organizations" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "role_permissions" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "roles" WHERE "tenant_id" = $1::uuid', [tenantId]);
        }
        for (const userId of createdUserIds) {
          await adminPool.query('DELETE FROM "users" WHERE "id" = $1::uuid', [userId]);
        }
      } finally {
        await adminPool.end();
      }
    });

    it('enforces built-in role protection, custom role CRUD, delegation anti-escalation, cache invalidation, assigned-role archival guard, and cross-tenant isolation on live PostgreSQL 18', async () => {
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
            return { messageId: `rbac-${emails.length}`, provider: 'smtp', accepted: true };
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
        const ownerA = await registerAndLogin(`rbac-owner-a-${suffix}@aiscripto.test`, 'Owner A');
        const adminA = await registerAndLogin(`rbac-admin-a-${suffix}@aiscripto.test`, 'Admin A');
        const staffA = await registerAndLogin(`rbac-staff-a-${suffix}@aiscripto.test`, 'Staff A');
        const ownerB = await registerAndLogin(`rbac-owner-b-${suffix}@aiscripto.test`, 'Owner B');

        const orgA = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .send({ name: 'RBAC Org A', slug: `rbac-org-a-${suffix}` });
        expect(orgA.status).toBe(201);
        const tenantAId = orgA.body.data.tenantId as string;
        createdTenantIds.push(tenantAId);

        const orgB = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${ownerB.accessToken}`)
          .send({ name: 'RBAC Org B', slug: `rbac-org-b-${suffix}` });
        expect(orgB.status).toBe(201);
        const tenantBId = orgB.body.data.tenantId as string;
        createdTenantIds.push(tenantBId);

        // Add adminA (ORG_ADMIN — no billing.manage) and staffA (STAFF) to Org A
        const addAdmin = await request(app)
          .post('/api/v1/tenants/current/members')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ email: adminA.email, roleCode: 'ORG_ADMIN' });
        expect(addAdmin.status).toBe(201);

        const addStaff = await request(app)
          .post('/api/v1/tenants/current/members')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ email: staffA.email, roleCode: 'STAFF' });
        expect(addStaff.status).toBe(201);
        const staffMembershipId = addStaff.body.data.member.id as string;

        // 1. Permission catalog & built-in roles listing
        const permsRes = await request(app)
          .get('/api/v1/tenants/current/permissions')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(permsRes.status).toBe(200);
        expect(permsRes.body.data.permissions.length).toBeGreaterThanOrEqual(25);

        const rolesRes = await request(app)
          .get('/api/v1/tenants/current/roles')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(rolesRes.status).toBe(200);
        const builtinOwnerRole = rolesRes.body.data.roles.find(
          (r: { code: string }) => r.code === 'ORG_OWNER'
        );
        expect(builtinOwnerRole).toBeDefined();

        // Built-in system role cannot be modified or archived (403)
        const tamperBuiltin = await request(app)
          .patch(`/api/v1/tenants/current/roles/${builtinOwnerRole.id}`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ name: 'Hacked Owner' });
        expect(tamperBuiltin.status).toBe(403);

        // 2, 3, 4. Custom role creation, update & permission cache invalidation
        const createCustom = await request(app)
          .post('/api/v1/tenants/current/roles')
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({
            name: 'Event Analyst',
            description: 'Read-only access to events and analytics',
            permissions: ['org.read', 'events.read', 'analytics.read'],
          });
        expect(createCustom.status).toBe(201);
        const customRoleId = createCustom.body.data.role.id as string;

        // Fetch populates tenant-scoped cache; update invalidates it immediately
        await request(app)
          .get(`/api/v1/tenants/current/roles/${customRoleId}`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(tenantService.rbac!.getCachedRolePermissions(tenantAId, customRoleId)).toBeDefined();

        const updateCustom = await request(app)
          .patch(`/api/v1/tenants/current/roles/${customRoleId}`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({
            name: 'Senior Event Analyst',
            permissions: ['org.read', 'events.read', 'analytics.read', 'forms.read'],
          });
        expect(updateCustom.status).toBe(200);
        expect(updateCustom.body.data.role.permissions).toContain('forms.read');
        expect(tenantService.rbac!.getCachedRolePermissions(tenantAId, customRoleId)).toBeUndefined();

        // 5 & 13. Privilege escalation blocked:
        // - ORG_ADMIN (lacks billing.manage) cannot create a role granting billing.manage (403)
        const adminEscalate = await request(app)
          .post('/api/v1/tenants/current/roles')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({
            name: 'Escalated Billing Role',
            permissions: ['org.read', 'billing.manage'],
          });
        expect(adminEscalate.status).toBe(403);

        // - STAFF (lacks roles.manage) cannot create roles at all (403)
        const staffCreateRole = await request(app)
          .post('/api/v1/tenants/current/roles')
          .set('Authorization', `Bearer ${staffA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ name: 'Unauthorized Role', permissions: ['org.read'] });
        expect(staffCreateRole.status).toBe(403);

        // 6 & 11. Assign custom role to staffA -> backend immediately enforces new permissions
        const assignCustom = await request(app)
          .post(`/api/v1/tenants/current/roles/${customRoleId}/assign`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ membershipId: staffMembershipId });
        expect(assignCustom.status).toBe(200);

        // staffA now has analytics.read so workspace report succeeds (200)
        const staffReport = await request(app)
          .get('/api/v1/tenants/current/workspaces/report')
          .set('Authorization', `Bearer ${staffA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(staffReport.status).toBe(200);

        // Assigned custom role cannot be archived while still assigned (409)
        const archiveAssigned = await request(app)
          .delete(`/api/v1/tenants/current/roles/${customRoleId}`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(archiveAssigned.status).toBe(409);

        // Reassign staffA back to STAFF, then archive custom role succeeds (200)
        await request(app)
          .patch(`/api/v1/tenants/current/members/${staffMembershipId}/role`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ roleCode: 'STAFF' });

        const archiveUnassigned = await request(app)
          .delete(`/api/v1/tenants/current/roles/${customRoleId}`)
          .set('Authorization', `Bearer ${ownerA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(archiveUnassigned.status).toBe(200);

        // 9. Cross-tenant role access: Owner B cannot view Org A's custom role (404)
        const crossRoleRead = await request(app)
          .get(`/api/v1/tenants/current/roles/${customRoleId}`)
          .set('Authorization', `Bearer ${ownerB.accessToken}`)
          .set('X-Tenant-Id', tenantBId);
        expect(crossRoleRead.status).toBe(404);
      } finally {
        await prisma.close();
        await database.close();
      }
    });
  }
);
