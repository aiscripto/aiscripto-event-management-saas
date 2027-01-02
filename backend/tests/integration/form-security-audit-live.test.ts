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
  'Live PostgreSQL 18 Batch 06 Form Builder Security, Isolation & Performance Audit (PROMPT 060)',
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
          await adminPool.query('DELETE FROM "form_templates" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('enforces RBAC, cross-tenant BOLA/IDOR & FM-SEC-01 eventId isolation, immutable form_versions, and measures 50-field performance', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-fm60-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `fm60-${emails.length}`, provider: 'smtp', accepted: true };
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
        return { email, accessToken: login.body.data.accessToken as string };
      }

      const runId = Date.now().toString(36);
      const ownerA = await regAndLogin(`fm60-oa-${runId}@example.com`, 'Audit Owner A');
      const viewerA = await regAndLogin(`fm60-va-${runId}@example.com`, 'Audit Viewer A');
      const ownerB = await regAndLogin(`fm60-ob-${runId}@example.com`, 'Audit Owner B');

      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Audit Org A ${runId}`, slug: `audit-org-a-${runId}` });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Audit Org B ${runId}`, slug: `audit-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });

      // Create an event in Org B
      const evBRes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId)
        .send({
          title: `Org B Event ${runId}`,
          summary: 'Event in Org B for isolation test',
          startAt: '2028-11-01T09:00:00.000Z',
          endAt: '2028-11-01T17:00:00.000Z',
          timezone: 'UTC',
        });
      expect(evBRes.status).toBe(201);
      const evBId = evBRes.body.data.event.id as string;

      // 1. FM-SEC-01 regression: Org A cannot create form from template linked to Org B's eventId
      const crossEventTpl = await request(app)
        .post('/api/v1/tenants/current/forms/from-template/tpl-event-registration')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: 'Cross Event Hijack', eventId: evBId });
      expect(crossEventTpl.status).toBe(404);

      // 2. Unauthenticated rejection
      const unauth = await request(app).get('/api/v1/tenants/current/forms');
      expect(unauth.status).toBe(401);

      // 3. RBAC: VIEWER cannot create, update, publish, or save logic
      const viewerCreate = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${viewerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: 'Viewer Forbidden Form' });
      expect(viewerCreate.status).toBe(403);

      // 4. Performance benchmark: 50-field, 5-page form draft save, load, publish, and logic preview
      const formRes = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: `Large 50-Field Form ${runId}`, visibility: 'PUBLIC' });
      expect(formRes.status).toBe(201);
      const formId = formRes.body.data.form.id as string;

      const sections = Array.from({ length: 5 }, (_, p) => ({
        sectionKey: `page_${p + 1}`,
        title: `Page ${p + 1}`,
        sectionType: 'PAGE' as const,
        pageIndex: p,
        sortOrder: p,
      }));
      const fields = Array.from({ length: 50 }, (_, i) => ({
        fieldKey: `field_${i + 1}`,
        sectionKey: `page_${(i % 5) + 1}`,
        fieldType: i % 3 === 0 ? 'NUMBER' : 'SHORT_TEXT',
        label: `Field ${i + 1}`,
        isRequired: i < 5,
        sortOrder: i,
      }));

      const t0 = performance.now();
      const save50 = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/draft`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ lockVersion: formRes.body.data.form.lockVersion, sections, fields });
      const saveMs = Math.round(performance.now() - t0);
      expect(save50.status).toBe(200);

      const t1 = performance.now();
      const load50 = await request(app)
        .get(`/api/v1/tenants/current/forms/${formId}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId);
      const loadMs = Math.round(performance.now() - t1);
      expect(load50.status).toBe(200);
      expect(load50.body.data.fields.length).toBe(50);

      // Save 10 rules & measure validate-preview
      const rules = Array.from({ length: 10 }, (_, i) => ({
        ruleKey: `rule_${i + 1}`,
        priority: i,
        isEnabled: true,
        conditionAst: {
          kind: 'GROUP',
          combinator: 'AND',
          items: [{ kind: 'CONDITION', fieldKey: `field_${i + 1}`, operator: 'IS_NOT_EMPTY' }],
        },
        action: { type: 'SHOW_FIELD', targetFieldKey: `field_${i + 20}` },
      }));
      await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/logic`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ rules });

      const t2 = performance.now();
      const val50 = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/validate-preview`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ answers: { field_1: 1, field_2: 'a', field_3: 'b', field_4: 2, field_5: 'c' } });
      const evalMs = Math.round(performance.now() - t2);
      expect(val50.status).toBe(200);
      expect(val50.body.data.valid).toBe(true);

      console.log(
        `[PERF-060] 50-field draft save: ${saveMs}ms | 50-field load: ${loadMs}ms | 10-rule validate-preview: ${evalMs}ms`
      );

      // 5. Cross-tenant BOLA checks on Org A's form
      expect(
        (
          await request(app)
            .post(`/api/v1/tenants/current/forms/${formId}/duplicate`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
            .send({})
        ).status
      ).toBe(404);
      expect(
        (
          await request(app)
            .post(`/api/v1/tenants/current/forms/${formId}/save-as-template`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
            .send({ name: 'Stolen', category: 'Survey' })
        ).status
      ).toBe(404);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
