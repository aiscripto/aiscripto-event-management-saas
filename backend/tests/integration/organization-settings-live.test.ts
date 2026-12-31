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
  'Live PostgreSQL 18 Organization Settings, Entitlements & Concurrency Suite (PROMPT 035)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query(
            'DELETE FROM "organization_settings" WHERE "tenant_id" = $1::uuid',
            [tenantId]
          );
          await adminPool.query(
            'DELETE FROM "tenant_entitlements" WHERE "tenant_id" = $1::uuid',
            [tenantId]
          );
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

    it('enforces settings defaults, authorized updates, branding/schema validation, entitlement overrides, optimistic concurrency, reset, and cross-tenant isolation on live PostgreSQL 18', async () => {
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
            return { messageId: `set-${emails.length}`, provider: 'smtp', accepted: true };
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
          password: 'OrgSettings!2026#Secure',
          passwordConfirmation: 'OrgSettings!2026#Secure',
          acceptedTerms: true,
        });
        expect(reg.status).toBe(201);
        createdUserIds.push(reg.body.data.user.id as string);
        const token = extractVerifyToken(emails[emails.length - 1]!.text);
        await request(app).post('/api/v1/auth/verify-email').send({ token });
        const login = await request(app).post('/api/v1/auth/login').send({
          email,
          password: 'OrgSettings!2026#Secure',
        });
        return {
          userId: reg.body.data.user.id as string,
          accessToken: login.body.data.accessToken as string,
        };
      }

      try {
        const suffix = Date.now().toString(36);
        const adminA = await registerAndLogin(`set-admin-a-${suffix}@aiscripto.test`, 'Admin A');
        const adminB = await registerAndLogin(`set-admin-b-${suffix}@aiscripto.test`, 'Admin B');

        const orgA = await request(app)
          .post('/api/v1/tenants')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .send({ name: 'Settings Alpha Org', slug: `set-alpha-${suffix}` });
        expect(orgA.status).toBe(201);
        const tenantAId = orgA.body.data.tenantId as string;
        createdTenantIds.push(tenantAId);

        // 1 & 2. Settings defaults auto-creation & retrieval
        const getInitial = await request(app)
          .get('/api/v1/tenants/current/settings')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(getInitial.status).toBe(200);
        expect(getInitial.body.data.lockVersion).toBe(1);
        expect(getInitial.body.data.settings.general.displayName).toBe('Settings Alpha Org');
        expect(getInitial.body.data.settings.localization.timezone).toBe('UTC');

        // 3. Authorized category update (localization + branding) & lockVersion bump
        const patchLoc = await request(app)
          .patch('/api/v1/tenants/current/settings/localization')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({
            expectedLockVersion: 1,
            language: 'en-GB',
            timezone: 'Europe/London',
            dateFormat: 'DD/MM/YYYY',
            displayCurrency: 'GBP',
          });
        expect(patchLoc.status).toBe(200);
        expect(patchLoc.body.data.lockVersion).toBe(2);
        expect(patchLoc.body.data.settings.localization.timezone).toBe('Europe/London');

        // 4 & 6. Cross-tenant / unauthorized access blocked (403)
        const crossGet = await request(app)
          .get('/api/v1/tenants/current/settings')
          .set('Authorization', `Bearer ${adminB.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(crossGet.status).toBe(403);

        const crossPatch = await request(app)
          .patch('/api/v1/tenants/current/settings/branding')
          .set('Authorization', `Bearer ${adminB.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ primaryColor: '#000000' });
        expect(crossPatch.status).toBe(403);

        // 5 & 7. Invalid configuration & malicious branding asset rejected (422)
        const badBranding = await request(app)
          .patch('/api/v1/tenants/current/settings/branding')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ logoUrl: 'https://evil.example/xss.svg', primaryColor: 'not-hex' });
        expect(badBranding.status).toBe(422);

        const arbitraryJson = await request(app)
          .patch('/api/v1/tenants/current/settings')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ unapprovedSection: { foo: 'bar' } });
        expect(arbitraryJson.status).toBe(422);

        // 11. Optimistic concurrency conflict when using stale lockVersion (409)
        const staleUpdate = await request(app)
          .patch('/api/v1/tenants/current/settings/notifications')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ expectedLockVersion: 1, digestFrequency: 'DAILY' });
        expect(staleUpdate.status).toBe(409);

        // 10. Feature entitlement enforcement: seed a disabled entitlement for module.ai_assistants
        const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
        try {
          await adminPool.query(
            `INSERT INTO "feature_definitions" ("key", "name", "value_type")
             VALUES ('module.ai_assistants', 'AI Assistants', 'BOOLEAN')
             ON CONFLICT ("key") DO NOTHING`
          );
          await adminPool.query(
            `INSERT INTO "tenant_entitlements" ("tenant_id", "feature_key", "source", "is_enabled")
             VALUES ($1::uuid, 'module.ai_assistants', 'PLAN', false)
             ON CONFLICT ("tenant_id", "feature_key") DO UPDATE SET "is_enabled" = false`,
            [tenantAId]
          );
        } finally {
          await adminPool.end();
        }

        // Attempting to enable AI assistants toggle must fail with 403 Forbidden
        const bypassAttempt = await request(app)
          .patch('/api/v1/tenants/current/settings/features')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ expectedLockVersion: 2, aiAssistantsEnabled: true });
        expect(bypassAttempt.status).toBe(403);

        // Effective config forces effectiveFeatures.aiAssistantsEnabled = false and reports override
        const effRes = await request(app)
          .get('/api/v1/tenants/current/settings/effective')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .set('X-Tenant-Id', tenantAId);
        expect(effRes.status).toBe(200);
        expect(effRes.body.data.effectiveFeatures.aiAssistantsEnabled).toBe(false);
        expect(
          effRes.body.data.entitlementOverrides.some(
            (o: { entitlementKey: string }) => o.entitlementKey === 'module.ai_assistants'
          )
        ).toBe(true);

        // Reset localization category back to defaults
        const resetRes = await request(app)
          .post('/api/v1/tenants/current/settings/localization/reset')
          .set('Authorization', `Bearer ${adminA.accessToken}`)
          .set('X-Tenant-Id', tenantAId)
          .send({ expectedLockVersion: 2 });
        expect(resetRes.status).toBe(200);
        expect(resetRes.body.data.lockVersion).toBe(3);
        expect(resetRes.body.data.settings.localization.timezone).toBe('UTC');
      } finally {
        await prisma.close();
        await database.close();
      }
    });
  }
);
