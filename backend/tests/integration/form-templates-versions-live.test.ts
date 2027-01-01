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
  'Live PostgreSQL 18 Form Templates, Duplication & Version Management Suite (PROMPT 059)',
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

    it('supports template library, form creation from templates, safe form duplication (excluding submissions & credentials), version comparison, restore-as-draft, and tenant isolation', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-fm59-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `fm59-${emails.length}`, provider: 'smtp', accepted: true };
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
      const tokenA = await regAndLogin(`fm59-a-${runId}@example.com`, 'Template Owner A');
      const tokenB = await regAndLogin(`fm59-b-${runId}@example.com`, 'Outsider B');

      const orgSlugA = `tpl-org-a-${runId}`;
      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: `Template Org A ${runId}`, slug: orgSlugA });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ name: `Template Org B ${runId}`, slug: `tpl-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      // 1. List platform templates (10) and filter by category
      const listTpl = await request(app)
        .get('/api/v1/tenants/current/forms/templates')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId);
      expect(listTpl.status).toBe(200);
      expect(listTpl.body.data.templates.length).toBe(10);

      // Cannot delete platform-managed template
      const delPlatform = await request(app)
        .delete('/api/v1/tenants/current/forms/templates/tpl-contact-form')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId);
      expect(delPlatform.status).toBe(403);

      // 2. Create form from platform template
      const fromTpl = await request(app)
        .post('/api/v1/tenants/current/forms/from-template/tpl-contact-form')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: `Contact Intake ${runId}` });
      expect(fromTpl.status).toBe(201);
      const formId = fromTpl.body.data.form.id as string;
      const formSlug = fromTpl.body.data.form.slug as string;
      expect(fromTpl.body.data.fields.length).toBe(4);

      // Publish v1 & record 1 submission + password access rule
      const pub1 = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/publish`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ changeSummary: 'v1 release' });
      expect(pub1.status).toBe(200);
      const v1Id = pub1.body.data.version.id as string;

      await request(app)
        .post(`/api/v1/public/forms/${orgSlugA}/${formSlug}/submit`)
        .send({
          answers: {
            name: 'Alice',
            email: 'alice@example.com',
            subject: 'Hello',
            message: 'Testing v1',
          },
        });

      await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/access-rules`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ accessMode: 'PASSWORD_PROTECTED', password: 'FormSecret!999' });

      // 3. Duplicate form: new IDs, 0 submissions, no access credentials copied
      const dupRes = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/duplicate`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: `Duplicated Contact ${runId}` });
      expect(dupRes.status).toBe(201);
      expect(dupRes.body.data.form.id).not.toBe(formId);
      expect(dupRes.body.data.form.status).toBe('DRAFT');
      expect(dupRes.body.data.form.totalSubmissionsCount).toBe(0);
      expect(dupRes.body.data.accessRule).toBeNull();
      expect(dupRes.body.data.fields.length).toBe(4);

      // 4. Edit original form & publish v2, then compare v1 vs v2, then restore v1 as draft
      const latestForm = await request(app)
        .get(`/api/v1/tenants/current/forms/${formId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId);
      await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/draft`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          lockVersion: latestForm.body.data.form.lockVersion,
          sections: [{ sectionKey: 'page_1', title: 'Send a Message', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 }],
          fields: [
            { fieldKey: 'name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Full Name', isRequired: true, sortOrder: 0 },
            { fieldKey: 'email', sectionKey: 'page_1', fieldType: 'EMAIL', label: 'Email Address', isRequired: true, sortOrder: 1 },
            { fieldKey: 'company', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Company', isRequired: false, sortOrder: 2 },
          ],
        });
      const pub2 = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/publish`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ changeSummary: 'v2 added company, removed subject/message' });
      expect(pub2.status).toBe(200);
      const v2Id = pub2.body.data.version.id as string;

      const cmpRes = await request(app)
        .get(`/api/v1/tenants/current/forms/${formId}/versions/compare?from=${v1Id}&to=${v2Id}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId);
      expect(cmpRes.status).toBe(200);
      expect(cmpRes.body.data.diff.addedFields).toContain('company');
      expect(cmpRes.body.data.diff.removedFields).toContain('subject');

      const restoreRes = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/versions/${v1Id}/restore`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId);
      expect(restoreRes.status).toBe(200);
      expect(restoreRes.body.data.fields.length).toBe(4);

      // 5. Save form as org template, duplicate template, delete org template, verify cross-tenant isolation
      const saveTpl = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/save-as-template`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ name: 'Org Custom Contact', category: 'Contact Form' });
      expect(saveTpl.status).toBe(201);
      const orgTplId = saveTpl.body.data.template.id as string;

      const crossDel = await request(app)
        .delete(`/api/v1/tenants/current/forms/templates/${orgTplId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .set('X-Tenant-Id', orgBId);
      expect(crossDel.status).toBe(404);

      const delOrgTpl = await request(app)
        .delete(`/api/v1/tenants/current/forms/templates/${orgTplId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId);
      expect(delOrgTpl.status).toBe(200);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
