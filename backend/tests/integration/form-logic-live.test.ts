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
  'Live PostgreSQL 18 Form Validation & Conditional Logic Suite (PROMPT 057)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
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

    it('persists conditional logic rules, rejects circular rules, enforces server-authoritative validation, snapshots rules on publish, and isolates tenants', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-fm57-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `fm57-${emails.length}`, provider: 'smtp', accepted: true };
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
      const tokenA = await regAndLogin(`fm57-a-${runId}@example.com`, 'Logic Owner A');
      const tokenB = await regAndLogin(`fm57-b-${runId}@example.com`, 'Logic Owner B');

      const orgSlugA = `logic-org-a-${runId}`;
      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: `Logic Org A ${runId}`, slug: orgSlugA });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ name: `Logic Org B ${runId}`, slug: `logic-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      const formRes = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: `Logic Form ${runId}`, visibility: 'PUBLIC' });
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
            { fieldKey: 'role', sectionKey: 'page_1', fieldType: 'DROPDOWN', label: 'Role', isRequired: true, sortOrder: 0 },
            { fieldKey: 'org_name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Org Name', isRequired: false, isHiddenDefault: true, sortOrder: 1 },
          ],
        });

      // Reject circular dependency
      const badCycle = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/logic`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          rules: [
            {
              ruleKey: 'c1',
              priority: 0,
              isEnabled: true,
              conditionAst: { kind: 'GROUP', combinator: 'AND', items: [{ kind: 'CONDITION', fieldKey: 'role', operator: 'IS_NOT_EMPTY' }] },
              action: { type: 'SHOW_FIELD', targetFieldKey: 'org_name' },
            },
            {
              ruleKey: 'c2',
              priority: 1,
              isEnabled: true,
              conditionAst: { kind: 'GROUP', combinator: 'AND', items: [{ kind: 'CONDITION', fieldKey: 'org_name', operator: 'IS_NOT_EMPTY' }] },
              action: { type: 'REQUIRE_FIELD', targetFieldKey: 'role' },
            },
          ],
        });
      expect(badCycle.status).toBe(422);

      // Save valid conditional rules
      const saveLogic = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/logic`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          rules: [
            {
              ruleKey: 'show_org',
              priority: 0,
              isEnabled: true,
              conditionAst: { kind: 'GROUP', combinator: 'AND', items: [{ kind: 'CONDITION', fieldKey: 'role', operator: 'EQUALS', value: 'sponsor' }] },
              action: { type: 'SHOW_FIELD', targetFieldKey: 'org_name' },
            },
            {
              ruleKey: 'req_org',
              priority: 1,
              isEnabled: true,
              conditionAst: { kind: 'GROUP', combinator: 'AND', items: [{ kind: 'CONDITION', fieldKey: 'role', operator: 'EQUALS', value: 'sponsor' }] },
              action: { type: 'REQUIRE_FIELD', targetFieldKey: 'org_name' },
            },
          ],
        });
      expect(saveLogic.status).toBe(200);
      expect(saveLogic.body.data.bundle.logicRules.length).toBe(2);

      // Server-authoritative validation: sponsor without org_name fails
      const valFail = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/validate-preview`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ answers: { role: 'sponsor' } });
      expect(valFail.status).toBe(200);
      expect(valFail.body.data.valid).toBe(false);
      expect(valFail.body.data.errors.org_name).toBeDefined();

      // Non-sponsor with hidden org_name strips hidden answer
      const valOk = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/validate-preview`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ answers: { role: 'attendee', org_name: 'SecretHidden' } });
      expect(valOk.status).toBe(200);
      expect(valOk.body.data.valid).toBe(true);
      expect(valOk.body.data.normalizedAnswers.org_name).toBeUndefined();

      // Publish & verify public snapshot includes logicRules
      const pubRes = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/publish`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({});
      expect(pubRes.status).toBe(200);

      const pubGet = await request(app).get(`/api/v1/public/forms/${orgSlugA}/${formSlug}`);
      expect(pubGet.status).toBe(200);
      expect(pubGet.body.data.version.schemaJson.logicRules.length).toBe(2);

      // Cross-tenant isolation
      const crossLogic = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/logic`)
        .set('Authorization', `Bearer ${tokenB}`)
        .set('X-Tenant-Id', orgBId)
        .send({ rules: [] });
      expect(crossLogic.status).toBe(404);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
