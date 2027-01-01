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
  'Live PostgreSQL 18 Form Data Model & Persistence Suite (PROMPT 052)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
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

    it('enforces standalone & event-linked forms, draft persistence, immutable form_versions, access rules, collaborators, RBAC, and cross-tenant isolation', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-fm52-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `fm52-${emails.length}`, provider: 'smtp', accepted: true };
          },
        },
        logger,
        maxAttempts: 1,
        baseRetryDelayMs: 0,
      });

      const authService = createDefaultAuthService({ config, logger, prisma, emailService });
      const tenantService = createDefaultTenantService({ prisma, authService, logger, emailService });
      const eventService = createEventService({ prisma, storage, logger });
      const formService = createFormService({ prisma, logger });

      const app = createApp({ env, config, logger, authService, tenantService, eventService, formService });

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
          id: reg.body.data.user.id as string,
          email,
          accessToken: login.body.data.accessToken as string,
        };
      }

      const runId = Date.now().toString(36);
      const ownerA = await registerAndLogin(`fm52-ownera-${runId}@example.com`, 'Form Owner A');
      const viewerA = await registerAndLogin(`fm52-viewera-${runId}@example.com`, 'Form Viewer A');
      const ownerB = await registerAndLogin(`fm52-ownerb-${runId}@example.com`, 'Form Owner B');

      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Form Org A ${runId}`, slug: `form-org-a-${runId}` });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Form Org B ${runId}`, slug: `form-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });

      // 1. Standalone form creation (no eventId)
      const standaloneRes = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Customer Intake ${runId}`,
          formKind: 'CLASSIC',
          settings: { confirmationTitle: 'Received', showProgressBar: true },
        });
      expect(standaloneRes.status).toBe(201);
      const formId = standaloneRes.body.data.form.id as string;
      expect(standaloneRes.body.data.form.eventId).toBeNull();
      expect(standaloneRes.body.data.sections).toHaveLength(1);

      // 2. Event-linked form creation & cross-tenant eventId rejection
      const evARes = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Form Linked Event ${runId}`,
          summary: 'Event for form linking',
          startAt: '2028-11-01T09:00:00.000Z',
          endAt: '2028-11-01T17:00:00.000Z',
          timezone: 'UTC',
        });
      expect(evARes.status).toBe(201);
      const eventAId = evARes.body.data.event.id as string;

      const linkedFormRes = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: `Event Registration ${runId}`,
          formKind: 'REGISTRATION',
          eventId: eventAId,
        });
      expect(linkedFormRes.status).toBe(201);
      expect(linkedFormRes.body.data.form.eventId).toBe(eventAId);

      // Cross-tenant eventId in Org B must fail with 404
      const crossEventForm = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .set('X-Tenant-Id', orgBId)
        .send({
          title: `Cross Tenant Form ${runId}`,
          eventId: eventAId,
        });
      expect(crossEventForm.status).toBe(404);

      // 3. Save draft structure (pages, nested section, typed fields) & optimistic lock check
      const saveDraftRes = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/draft`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          lockVersion: 1,
          sections: [
            { sectionKey: 'page-1', title: 'Applicant Info', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 },
            { sectionKey: 'sec-contact', parentSectionKey: 'page-1', title: 'Contact Details', sectionType: 'SECTION', pageIndex: 0, sortOrder: 1 },
          ],
          fields: [
            {
              fieldKey: 'email',
              sectionKey: 'sec-contact',
              fieldType: 'EMAIL',
              label: 'Work Email',
              isRequired: true,
              piiClassification: 'PII',
              isIndexedForBi: true,
              sortOrder: 0,
            },
            {
              fieldKey: 'plan_tier',
              sectionKey: 'sec-contact',
              fieldType: 'DROPDOWN',
              label: 'Plan Tier',
              options: [
                { value: 'PRO', label: 'Pro' },
                { value: 'ENT', label: 'Enterprise' },
              ],
              sortOrder: 1,
            },
          ],
        });
      expect(saveDraftRes.status).toBe(200);
      expect(saveDraftRes.body.data.form.lockVersion).toBe(2);
      expect(saveDraftRes.body.data.sections).toHaveLength(2);
      expect(saveDraftRes.body.data.fields).toHaveLength(2);

      // Stale lockVersion -> 409 Conflict
      const staleSave = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/draft`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ lockVersion: 1, sections: [], fields: [] });
      expect(staleSave.status).toBe(409);

      // 4. Publish Form -> mints immutable FormVersion v1 & verify DB immutability trigger
      const pubRes = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ changeSummary: 'Initial release' });
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.data.form.status).toBe('PUBLISHED');
      expect(pubRes.body.data.version.versionNumber).toBe(1);
      const versionId = pubRes.body.data.version.id as string;

      const checkPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        await expect(
          checkPool.query(
            `UPDATE "form_versions" SET "change_summary" = 'Tampered' WHERE "id" = $1::uuid`,
            [versionId]
          )
        ).rejects.toThrow();
      } finally {
        await checkPool.end();
      }

      // 5. Access Rules (PASSWORD_PROTECTED) & Collaborators
      const accessRes = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/access-rules`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          accessMode: 'PASSWORD_PROTECTED',
          password: 'SecretFormPass!2027',
          allowedDomains: ['aiscripto.com'],
        });
      expect(accessRes.status).toBe(200);
      expect(accessRes.body.data.accessRule.hasPassword).toBe(true);
      expect(JSON.stringify(accessRes.body)).not.toContain('SecretFormPass!2027');

      const collabRes = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/collaborators`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ userId: viewerA.id, collaboratorRole: 'SUBMISSION_REVIEWER' });
      expect(collabRes.status).toBe(200);
      expect(collabRes.body.data.collaborator.collaboratorRole).toBe('SUBMISSION_REVIEWER');

      // 6. Lifecycle transitions & soft delete guard
      const pauseRes = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/status`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ targetStatus: 'PAUSED' });
      expect(pauseRes.status).toBe(200);

      // Cannot delete PAUSED form -> 409
      expect(
        (
          await request(app)
            .delete(`/api/v1/tenants/current/forms/${formId}`)
            .set('Authorization', `Bearer ${ownerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
        ).status
      ).toBe(409);

      // 7. RBAC & Cross-Tenant Isolation
      expect(
        (
          await request(app)
            .post('/api/v1/tenants/current/forms')
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ title: 'Viewer Form' })
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/forms/${formId}`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
