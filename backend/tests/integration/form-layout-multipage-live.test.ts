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
  'Live PostgreSQL 18 Multi-Page Form Layout & Public Rendering Suite (PROMPT 055)',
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

    it('persists multi-page sections, layout metadata, and navigation settings, and serves published snapshots via public route', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-fm55-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `fm55-${emails.length}`, provider: 'smtp', accepted: true };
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
      const email = `fm55-owner-${runId}@example.com`;
      const reg = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Layout Owner',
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

      const orgSlug = `layout-org-${runId}`;
      const orgRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: `Layout Org ${runId}`, slug: orgSlug });
      const orgId = orgRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgId);

      const formRes = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('X-Tenant-Id', orgId)
        .send({
          title: `Multi-Page Intake ${runId}`,
          formKind: 'CLASSIC',
          visibility: 'PUBLIC',
          settings: {
            layoutMode: 'TWO_COLUMN',
            sectionSpacing: 'RELAXED',
            progressStyle: 'STEPS',
            showPageNumbers: true,
            prevButtonLabel: 'Back',
            nextButtonLabel: 'Continue',
            submitButtonLabel: 'Finish',
          },
        });
      expect(formRes.status).toBe(201);
      const formId = formRes.body.data.form.id as string;
      const formSlug = formRes.body.data.form.slug as string;
      const lock1 = formRes.body.data.form.lockVersion as number;

      // Unpublished draft must NOT be exposed on public route
      const unpubRes = await request(app).get(`/api/v1/public/forms/${orgSlug}/${formSlug}`);
      expect(unpubRes.status).toBe(404);

      // Save multi-page structure with section descriptions & layout metadata
      const draftRes = await request(app)
        .put(`/api/v1/tenants/current/forms/${formId}/draft`)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('X-Tenant-Id', orgId)
        .send({
          lockVersion: lock1,
          sections: [
            {
              sectionKey: 'page_1',
              title: 'Attendee Details',
              description: 'Tell us who is attending.',
              sectionType: 'PAGE',
              pageIndex: 0,
              sortOrder: 0,
              layout: { columns: 2, nextPageKey: 'page_2' },
            },
            {
              sectionKey: 'sec_contact',
              parentSectionKey: 'page_1',
              title: 'Contact Information',
              description: 'Primary contact fields.',
              sectionType: 'SECTION',
              pageIndex: 0,
              sortOrder: 1,
              layout: { columns: 2, collapsible: true, showDivider: true },
            },
            {
              sectionKey: 'page_2',
              title: 'Preferences',
              description: 'Session and dietary choices.',
              sectionType: 'PAGE',
              pageIndex: 1,
              sortOrder: 2,
              layout: { columns: 1 },
            },
          ],
          fields: [
            {
              fieldKey: 'first_name',
              sectionKey: 'sec_contact',
              fieldType: 'SHORT_TEXT',
              label: 'First Name',
              isRequired: true,
              validation: { width: 'half' },
              sortOrder: 0,
            },
            {
              fieldKey: 'email_addr',
              sectionKey: 'sec_contact',
              fieldType: 'EMAIL',
              label: 'Work Email',
              isRequired: true,
              validation: { width: 'half' },
              sortOrder: 1,
            },
            {
              fieldKey: 'dietary_notes',
              sectionKey: 'page_2',
              fieldType: 'LONG_TEXT',
              label: 'Dietary Notes',
              isRequired: false,
              validation: { width: 'full' },
              sortOrder: 2,
            },
          ],
        });
      expect(draftRes.status).toBe(200);
      expect(draftRes.body.data.sections.length).toBe(3);
      const secContact = draftRes.body.data.sections.find(
        (s: { sectionKey: string }) => s.sectionKey === 'sec_contact'
      );
      expect(secContact.description).toBe('Primary contact fields.');
      expect(secContact.layout.columns).toBe(2);
      expect(secContact.layout.collapsible).toBe(true);

      // Publish form
      const pubRes = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/publish`)
        .set('Authorization', `Bearer ${accessToken}`)
        .set('X-Tenant-Id', orgId)
        .send({ changeSummary: 'Initial multi-page release' });
      expect(pubRes.status).toBe(200);

      // Public route now returns published snapshot with pages, sections, and layout settings
      const publicGet = await request(app).get(`/api/v1/public/forms/${orgSlug}/${formSlug}`);
      expect(publicGet.status).toBe(200);
      expect(publicGet.body.data.organization.slug).toBe(orgSlug);
      expect(publicGet.body.data.form.settingsJson.layoutMode).toBe('TWO_COLUMN');
      expect(publicGet.body.data.form.settingsJson.progressStyle).toBe('STEPS');
      expect(publicGet.body.data.version.schemaJson.sections.length).toBe(3);
      expect(publicGet.body.data.version.schemaJson.fields.length).toBe(3);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
