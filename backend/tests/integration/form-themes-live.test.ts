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
import { AISCRIPTO_THEME_PRESETS, createFormService } from '../../src/forms/index.ts';
import { createLogger } from '../../src/logging/logger.ts';
import { LocalFilesystemStorageAdapter } from '../../src/storage/storage.ts';
import { createDefaultTenantService } from '../../src/tenancy/index.ts';

const hasLiveDb = Boolean(process.env.DATABASE_URL && process.env.DIRECT_DATABASE_URL);

function extractVerifyToken(text: string): string {
  const match = /\/verify-email\?token=([A-Za-z0-9_-]+)/.exec(text);
  if (!match?.[1]) throw new Error('Verification token not found in email');
  return decodeURIComponent(match[1]);
}

// Valid 1x1 PNG bytes
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe.skipIf(!hasLiveDb)(
  'Live PostgreSQL 18 Form Themes, Branding & Asset Storage Suite (PROMPT 056)',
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
          await adminPool.query('UPDATE "forms" SET "active_version_id" = NULL, "theme_id" = NULL WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('ALTER TABLE "form_versions" DISABLE TRIGGER "trg_form_versions_immutable"');
          await adminPool.query('DELETE FROM "form_versions" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('ALTER TABLE "form_versions" ENABLE TRIGGER "trg_form_versions_immutable"');
          await adminPool.query('DELETE FROM "forms" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "form_themes" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "file_objects" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('manages custom themes, uploads/serves validated branding assets, snapshots theme on publish, and enforces cross-tenant isolation', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-fm56-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `fm56-${emails.length}`, provider: 'smtp', accepted: true };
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
      const tokenA = await regAndLogin(`fm56-a-${runId}@example.com`, 'Theme Owner A');
      const tokenB = await regAndLogin(`fm56-b-${runId}@example.com`, 'Theme Owner B');

      const orgSlugA = `theme-org-a-${runId}`;
      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: `Theme Org A ${runId}`, slug: orgSlugA });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ name: `Theme Org B ${runId}`, slug: `theme-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      // 1. List presets
      const listRes = await request(app)
        .get('/api/v1/tenants/current/forms/themes')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.themes.length).toBe(6);

      // 2. Upload valid PNG branding asset & reject spoofed magic bytes
      const badUpload = await request(app)
        .post('/api/v1/tenants/current/forms/themes/assets')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          fileName: 'evil.png',
          mimeType: 'image/png',
          base64Data: Buffer.from('<script>alert(1)</script>').toString('base64'),
        });
      expect(badUpload.status).toBe(400);

      const goodUpload = await request(app)
        .post('/api/v1/tenants/current/forms/themes/assets')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          fileName: 'logo.png',
          mimeType: 'image/png',
          base64Data: TINY_PNG_BASE64,
        });
      expect(goodUpload.status).toBe(201);
      const assetUrl = goodUpload.body.data.asset.url as string;

      const assetGet = await request(app).get(assetUrl);
      expect(assetGet.status).toBe(200);
      expect(assetGet.headers['content-type']).toContain('image/png');

      // 3. Create custom theme with sanitized branding text
      const baseTokens = AISCRIPTO_THEME_PRESETS[3]!.tokens;
      const createThemeRes = await request(app)
        .post('/api/v1/tenants/current/forms/themes')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          name: 'Summit Indigo',
          tokens: {
            ...baseTokens,
            branding: {
              ...baseTokens.branding,
              logoUrl: assetUrl,
              footerText: '<script>x</script>Acme Summit 2027',
              successTitle: 'Registered!',
            },
          },
        });
      expect(createThemeRes.status).toBe(201);
      const themeId = createThemeRes.body.data.theme.id as string;
      expect(createThemeRes.body.data.theme.tokens.branding.footerText).toBe('xAcme Summit 2027');

      // 4. Rename & duplicate theme
      const renameRes = await request(app)
        .patch(`/api/v1/tenants/current/forms/themes/${themeId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ name: 'Summit Indigo v2' });
      expect(renameRes.status).toBe(200);
      expect(renameRes.body.data.theme.name).toBe('Summit Indigo v2');

      const dupRes = await request(app)
        .post(`/api/v1/tenants/current/forms/themes/${themeId}/duplicate`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId);
      expect(dupRes.status).toBe(201);
      const dupThemeId = dupRes.body.data.theme.id as string;

      // 5. Cross-tenant isolation: Org B cannot update or delete Org A's theme
      const crossUpdate = await request(app)
        .patch(`/api/v1/tenants/current/forms/themes/${themeId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .set('X-Tenant-Id', orgBId)
        .send({ name: 'Hijacked' });
      expect(crossUpdate.status).toBe(404);

      const crossDelete = await request(app)
        .delete(`/api/v1/tenants/current/forms/themes/${themeId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .set('X-Tenant-Id', orgBId);
      expect(crossDelete.status).toBe(404);

      // 6. Apply theme to a form, publish, and verify public form snapshot includes theme
      const formRes = await request(app)
        .post('/api/v1/tenants/current/forms')
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: `Themed Form ${runId}`, themeId, visibility: 'PUBLIC' });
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
          fields: [{ fieldKey: 'full_name', sectionKey: 'page_1', fieldType: 'SHORT_TEXT', label: 'Full Name', isRequired: true, sortOrder: 0 }],
        });

      const pubRes = await request(app)
        .post(`/api/v1/tenants/current/forms/${formId}/publish`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId)
        .send({});
      expect(pubRes.status).toBe(200);

      const pubGet = await request(app).get(`/api/v1/public/forms/${orgSlugA}/${formSlug}`);
      expect(pubGet.status).toBe(200);
      expect(pubGet.body.data.version.schemaJson.theme.branding.logoUrl).toBe(assetUrl);
      expect(pubGet.body.data.version.schemaJson.theme.branding.successTitle).toBe('Registered!');

      // 7. Delete duplicated custom theme
      const delRes = await request(app)
        .delete(`/api/v1/tenants/current/forms/themes/${dupThemeId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Tenant-Id', orgAId);
      expect(delRes.status).toBe(200);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
