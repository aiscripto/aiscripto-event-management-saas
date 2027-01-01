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
import { createFormService } from '../../src/forms/index.ts';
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
  'Live PostgreSQL 18 Form Settings, Access Control & Submission Limits Suite (PROMPT 058)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "form_submission_answers" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "form_submissions" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "form_logic_rules" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "form_collaborators" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "form_access_rules" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "form_fields" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "form_sections" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('UPDATE "forms" SET "active_version_id" = NULL WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('ALTER TABLE "form_versions" DISABLE TRIGGER "trg_form_versions_immutable"');
          await adminPool.query('DELETE FROM "form_versions" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('ALTER TABLE "form_versions" ENABLE TRIGGER "trg_form_versions_immutable"');
          await adminPool.query('DELETE FROM "forms" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('enforces password protection + brute-force lockout, org membership gate, submission limits, duplicate email policy, domain restriction, and open-redirect validation', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-fm58-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `fm58-${emails.length}`, provider: 'smtp', accepted: true };
          },
        },
        logger,
        maxAttempts: 1,
        baseRetryDelayMs: 0,
      });

      const authService = createDefaultAuthService({ config, logger, prisma, emailService });
      const tenantService = createDefaultTenantService({ prisma, authService, logger, emailService });
      const eventService = createEventService({ prisma, storage, logger });
      const formService = createFormService({ prisma, storage, logger });
      const app = createApp({ env, config, logger, authService, tenantService, eventService, formService });

      async function regAndLogin(email: string, name: string) {
        const reg = await request(app).post('/api/v1/auth/register').send({
          fullName: name,
          email,
          password: 'Harbor!Lantern#9284',
          passwordConfirmation: 'Harbor!Lantern#9284',
          acceptedTerms: true,
        });
        createdUserIds.push(reg.body.data.user.id as string);
        const token = extractVerifyToken(emails[emails.length - 1]!.text);
        await request(app).post('/api/v1/auth/verify-email').send({ token });
        const login = await request(app).post('/api/v1/auth/login').send({
          email,
          password: 'Harbor!Lantern#9284',
        });
        return login.body.data.accessToken as string;
      }

      const runId = Date.now().toString(36);
      const tokenA = await regAndLogin(`fm58-a-${runId}@example.com`, 'Access Owner A');
      const tokenB = await regAndLogin(`fm58-b-${runId}@example.com`, 'Outsider B');

      const orgSlugA = `access-org-a-${runId}`;
      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: `Access Org A ${runId}`, slug: orgSlugA });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      // Reject open redirect javascript: URL
      const badRedirect = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Bad Redirect Form',
          settings: { redirectUrl: 'javascript:alert(1)' },
        });
      expect(badRedirect.status).toBe(422);

      // Create form with limit = 2 and duplicatePolicy = BLOCK_BY_EMAIL
      const formRes = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Gated Form ${runId}`,
          visibility: 'PUBLIC',
          submissionLimit: 2,
          settings: {
            duplicatePolicy: 'BLOCK_BY_EMAIL',
            confirmationMode: 'CONFIRMATION_PAGE',
            confirmationTitle: 'Confirmed!',
            notifications: { notifyOwnerOnSubmit: true, ownerEmails: ['owner@acme.com'] },
          },
        });
      expect(formRes.status).toBe(201);
      const formId = formRes.body.data.form.id as string;
      const formSlug = formRes.body.data.form.slug as string;

      await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/draft`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          lockVersion: formRes.body.data.form.lockVersion,
          sections: [{ sectionKey: 'page_1', title: 'Page 1', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
          fields: [
            { fieldKey: 'email', sectionKey: 'page_1', fieldType: 'EMAIL', label: 'Email', isRequired: true, sortOrder: 0 },
          ],
        });

      await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/publish`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({});

      // 1. Set PASSWORD_PROTECTED + allowedDomains = ['acme.com']
      const setPw = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/access-rules`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          accessMode: 'PASSWORD_PROTECTED',
          password: 'SecretFormPass!123',
          allowedDomains: ['acme.com'],
        });
      expect(setPw.status).toBe(200);
      expect(setPw.body.data.accessRule.hasPassword).toBe(true);
      expect(setPw.body.data.accessRule.passwordHash).toBeUndefined();

      // Public GET conceals schemaJson until password verified
      const lockedGet = await request(app).get(`/api/v1/public/forms/${orgSlugA}/${formSlug}`);
      expect(lockedGet.status).toBe(200);
      expect(lockedGet.body.data.requiresPassword).toBe(true);
      expect(lockedGet.body.data.version).toBeNull();

      // Submit without token fails 401
      const unauthSub = await request(app)
        .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/submit`)
        .send({ answers: { email: 'alice@acme.com' }, respondentEmail: 'alice@acme.com' });
      expect(unauthSub.status).toBe(401);

      // Verify password succeeds & returns formAccessToken
      const unlock = await request(app)
        .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/verify-password`)
        .send({ password: 'SecretFormPass!123' });
      expect(unlock.status).toBe(200);
      const accessToken = unlock.body.data.formAccessToken as string;
      expect(unlock.body.data.version.schemaJson.fields.length).toBe(1);

      // Domain restriction blocks gmail.com (403)
      const badDomainSub = await request(app)
        .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/submit`)
        .send({
          answers: { email: 'bob@gmail.com' },
          respondentEmail: 'bob@gmail.com',
          formAccessToken: accessToken,
        });
      expect(badDomainSub.status).toBe(403);

      // Valid submission 1 succeeds (201) and persists to form_submissions
      const okSub1 = await request(app)
        .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/submit`)
        .send({
          answers: { email: 'alice@acme.com' },
          respondentEmail: 'alice@acme.com',
          formAccessToken: accessToken,
        });
      expect(okSub1.status).toBe(201);
      expect(okSub1.body.data.referenceCode).toMatch(/^SUB-/);

      // Duplicate email blocked (409)
      const dupEmail = await request(app)
        .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/submit`)
        .send({
          answers: { email: 'alice@acme.com' },
          respondentEmail: 'alice@acme.com',
          formAccessToken: accessToken,
        });
      expect(dupEmail.status).toBe(409);

      // Valid submission 2 hits submissionLimit = 2
      const okSub2 = await request(app)
        .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/submit`)
        .send({
          answers: { email: 'bob@acme.com' },
          respondentEmail: 'bob@acme.com',
          formAccessToken: accessToken,
        });
      expect(okSub2.status).toBe(201);

      // Submission 3 blocked by submissionLimit (403)
      const overLimit = await request(app)
        .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/submit`)
        .send({
          answers: { email: 'carol@acme.com' },
          respondentEmail: 'carol@acme.com',
          formAccessToken: accessToken,
        });
      expect(overLimit.status).toBe(403);

      // 2. Switch to AUTHENTICATED_ORG: outsider B gets 403, owner A gets 200
      await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/access-rules`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ accessMode: 'AUTHENTICATED_ORG', clearPassword: true });

      const unauthOrgGet = await request(app).get(`/api/v1/public/forms/${orgSlugA}/${formSlug}`);
      expect(unauthOrgGet.status).toBe(401);

      const outsiderOrgGet = await request(app)
        .get(`/api/v1/public/forms/${orgSlugA}/${formSlug}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(outsiderOrgGet.status).toBe(403);

      const memberOrgGet = await request(app)
        .get(`/api/v1/public/forms/${orgSlugA}/${formSlug}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(memberOrgGet.status).toBe(200);
      expect(memberOrgGet.body.data.form.submissionOpen).toBe(false);

      // 3. Brute-force lockout on password-protected form
      await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/access-rules`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ accessMode: 'PASSWORD_PROTECTED', password: 'AnotherSecret!123' });

      for (let i = 0; i < 5; i += 1) {
        const bad = await request(app)
          .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/verify-password`)
          .send({ password: 'WrongPassword' });
        expect(bad.status).toBe(401);
      }
      const lockedOut = await request(app)
        .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/verify-password`)
        .send({ password: 'AnotherSecret!123' });
      expect(lockedOut.status).toBe(429);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
