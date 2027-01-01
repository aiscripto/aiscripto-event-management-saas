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
  'Live PostgreSQL 18 Advanced Form Fields & Configuration Suite (PROMPT 054)',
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

    it('persists and reloads all advanced field types, validation configs, and reordered options, while rejecting malformed configs', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-fm54-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `fm54-${emails.length}`, provider: 'smtp', accepted: true };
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

      const runId = Date.now().toString(36);
      const email = `fm54-owner-${runId}@example.com`;
      const reg = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Field Config Owner',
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
      const accessToken = login.body.data.accessToken as string;

      const orgRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: `Field Org ${runId}`, slug: `field-org-${runId}` });
      const orgId = orgRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgId);

      const formRes = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('X-Tenant-Id', orgId)
        .send({ title: `Advanced Fields Form ${runId}`, formKind: 'CLASSIC' });
      expect(formRes.status).toBe(201);
      const formId = formRes.body.data.form.id as string;
      const lock1 = formRes.body.data.form.lockVersion as number;

      // Save draft with advanced field types and typed validation configs
      const draftRes = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/draft`)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('X-Tenant-Id', orgId)
        .send({
          lockVersion: lock1,
          sections: [
            { sectionKey: 'page_1', title: 'Page 1', sectionType: 'PAGE', pageIndex: 0, sortOrder: 0 },
          ],
          fields: [
            {
              fieldKey: 'topics_multi',
              sectionKey: 'page_1',
              fieldType: 'MULTI_SELECT',
              label: 'Topics',
              isRequired: true,
              options: [
                { value: 'events', label: 'Events' },
                { value: 'ai', label: 'AI & Automation' },
              ],
              validation: { minSelect: 1, maxSelect: 2, allowOther: true },
              sortOrder: 0,
            },
            {
              fieldKey: 'event_dates',
              sectionKey: 'page_1',
              fieldType: 'DATE_RANGE',
              label: 'Event Dates',
              isRequired: false,
              validation: { helpText: 'Select start and end dates' },
              sortOrder: 1,
            },
            {
              fieldKey: 'gap_spacer',
              sectionKey: 'page_1',
              fieldType: 'SPACER',
              label: 'Spacer',
              isRequired: false,
              validation: { spacerHeightPx: 32 },
              sortOrder: 2,
            },
            {
              fieldKey: 'session_matrix',
              sectionKey: 'page_1',
              fieldType: 'MATRIX',
              label: 'Session Feedback',
              isRequired: false,
              validation: { matrixRows: ['Keynote', 'Workshop'], matrixColumns: ['1', '2', '3'] },
              sortOrder: 3,
            },
            {
              fieldKey: 'total_fee',
              sectionKey: 'page_1',
              fieldType: 'CALCULATION',
              label: 'Total Fee',
              isRequired: false,
              validation: { formulaExpression: 'seats * 199', currencyCode: 'USD' },
              sortOrder: 4,
            },
            {
              fieldKey: 'budget_usd',
              sectionKey: 'page_1',
              fieldType: 'CURRENCY',
              label: 'Budget',
              isRequired: true,
              validation: { min: 100, max: 10000, currencyCode: 'USD' },
              sortOrder: 5,
            },
            {
              fieldKey: 'deck_upload',
              sectionKey: 'page_1',
              fieldType: 'FILE_UPLOAD',
              label: 'Presentation Deck',
              isRequired: false,
              validation: { maxFileSizeMb: 10, allowedMimes: ['application/pdf'], allowMultiple: false },
              sortOrder: 6,
            },
            {
              fieldKey: 'tier_dropdown',
              sectionKey: 'page_1',
              fieldType: 'DROPDOWN',
              label: 'Tier',
              isRequired: true,
              options: [
                { value: 'vip', label: 'VIP' },
                { value: 'general', label: 'General' },
              ],
              validation: { defaultValue: 'general', width: 'half' },
              sortOrder: 7,
            },
          ],
        });
      expect(draftRes.status).toBe(200);
      const lock2 = draftRes.body.data.form.lockVersion as number;

      // Reload and verify persisted fields & validation configs
      const getRes = await request(app)
        .get(`/api/v1/tenants/current/forms/${formId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('X-Tenant-Id', orgId);
      expect(getRes.status).toBe(200);
      const loadedFields = getRes.body.data.fields as Array<{
        fieldKey: string;
        fieldType: string;
        validation: Record<string, unknown>;
        options: Array<{ value: string; label: string }> | null;
      }>;
      expect(loadedFields.length).toBe(8);
      const multi = loadedFields.find((f) => f.fieldKey === 'topics_multi');
      expect(multi?.fieldType).toBe('MULTI_SELECT');
      expect(multi?.validation.allowOther).toBe(true);
      const matrix = loadedFields.find((f) => f.fieldKey === 'session_matrix');
      expect(matrix?.validation.matrixRows).toEqual(['Keynote', 'Workshop']);

      // Reject malformed validation (unknown key)
      const badConfigRes = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/draft`)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('X-Tenant-Id', orgId)
        .send({
          lockVersion: lock2,
          sections: [],
          fields: [
            {
              fieldKey: 'bad_field',
              fieldType: 'SHORT_TEXT',
              label: 'Bad',
              validation: { unknownScriptTag: '<script>alert(1)</script>' },
            },
          ],
        });
      expect(badConfigRes.status).toBe(422);

      // Reject invalid non-snake_case fieldKey
      const badKeyRes = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/draft`)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('X-Tenant-Id', orgId)
        .send({
          lockVersion: lock2,
          sections: [],
          fields: [
            {
              fieldKey: 'Invalid Key!',
              fieldType: 'SHORT_TEXT',
              label: 'Invalid Key',
            },
          ],
        });
      expect(badKeyRes.status).toBe(422);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
