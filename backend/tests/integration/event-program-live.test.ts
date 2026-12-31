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
  'Live PostgreSQL 18 Event Tracks, Speakers & Agenda Suite (PROMPT 045)',
  () => {
    const createdUserIds: string[] = [];
    const createdTenantIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const tenantId of createdTenantIds) {
          await adminPool.query('DELETE FROM "event_session_speakers" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_speakers" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "speaker_profiles" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_sessions" WHERE "tenant_id" = $1::uuid', [tenantId]);
          await adminPool.query('DELETE FROM "event_tracks" WHERE "tenant_id" = $1::uuid', [tenantId]);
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

    it('enforces tracks, reusable org speakers across events, session-speaker assignment, cross-event guards, RBAC, public agenda visibility & privacy, and cross-tenant isolation on live PostgreSQL 18', async () => {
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
        baseDir: path.join(os.tmpdir(), `aiscripto-ev45-${Date.now()}`),
        maxUploadBytes: 5 * 1024 * 1024,
      });
      const emails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            emails.push(msg);
            return { messageId: `ev45-${emails.length}`, provider: 'smtp', accepted: true };
          },
        },
        logger,
        maxAttempts: 1,
        baseRetryDelayMs: 0,
      });

      const authService = createDefaultAuthService({ config, logger, prisma, emailService });
      const tenantService = createDefaultTenantService({ prisma, authService, logger, emailService });
      const eventService = createEventService({ prisma, storage, logger });
      const app = createApp({ env, config, logger, authService, tenantService, eventService });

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
        expect(login.status).toBe(200);
        return {
          id: reg.body.data.user.id as string,
          email,
          accessToken: login.body.data.accessToken as string,
        };
      }

      const runId = Date.now().toString(36);
      const ownerA = await registerAndLogin(`ev45-ownera-${runId}@example.com`, 'Program Owner A');
      const viewerA = await registerAndLogin(`ev45-viewera-${runId}@example.com`, 'Program Viewer A');
      const ownerB = await registerAndLogin(`ev45-ownerb-${runId}@example.com`, 'Program Owner B');

      const orgASlug = `prog-org-a-${runId}`;
      const orgARes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: `Prog Org A ${runId}`, slug: orgASlug });
      const orgAId = orgARes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgAId);

      const orgBRes = await request(app)
        .post('/api/v1/tenants')
        .set('Authorization', `Bearer ${ownerB.accessToken}`)
        .send({ name: `Prog Org B ${runId}`, slug: `prog-org-b-${runId}` });
      const orgBId = orgBRes.body.data.organization.tenantId as string;
      createdTenantIds.push(orgBId);

      await request(app)
        .post('/api/v1/tenants/current/members')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ email: viewerA.email, roleCode: 'VIEWER' });

      // Create two events in Org A
      const ev1Slug = `summit-one-${runId}`;
      const ev1Res = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Summit One',
          slug: ev1Slug,
          eventFormat: 'VIRTUAL',
          summary: 'Public conference with tracks and speakers.',
          startAt: '2027-10-01T09:00:00.000Z',
          endAt: '2027-10-02T17:00:00.000Z',
          timezone: 'UTC',
          virtualJoinUrl: 'https://live.example.com/s1',
        });
      expect(ev1Res.status).toBe(201);
      const ev1Id = ev1Res.body.data.event.id as string;

      const ev2Res = await request(app)
        .post('/api/v1/tenants/current/events')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Summit Two',
          slug: `summit-two-${runId}`,
          eventFormat: 'VIRTUAL',
          summary: 'Second event reusing org speakers.',
          startAt: '2027-11-01T09:00:00.000Z',
          endAt: '2027-11-01T17:00:00.000Z',
          timezone: 'UTC',
          virtualJoinUrl: 'https://live.example.com/s2',
        });
      expect(ev2Res.status).toBe(201);
      const ev2Id = ev2Res.body.data.event.id as string;

      // 1. Track creation & update
      const tr1Res = await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/tracks`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ name: 'Platform Engineering', colorHex: '#2563EB', sortOrder: 1 });
      expect(tr1Res.status).toBe(201);
      const tr1Id = tr1Res.body.data.track.id as string;

      const tr1Upd = await request(app)
        .patch(`/api/v1/tenants/current/events/${ev1Id}/tracks/${tr1Id}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ description: 'Architecture and distributed systems track' });
      expect(tr1Upd.status).toBe(200);

      // 2. Reusable Organization Speaker Profile + reuse across Event 1 and Event 2
      const profRes = await request(app)
        .post('/api/v1/tenants/current/speakers')
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          fullName: 'Dr. Elena Vance',
          title: 'Principal Architect',
          organization: 'CloudScale Corp',
          bio: 'Distributed systems researcher.',
          expertiseTags: ['Kubernetes', 'PostgreSQL'],
          privateEmail: 'elena.private@secret.example.com',
          privateNotes: 'VIP-HONORARIUM-5000',
        });
      expect(profRes.status).toBe(201);
      const profileId = profRes.body.data.speaker.id as string;

      const profUpd = await request(app)
        .patch(`/api/v1/tenants/current/speakers/${profileId}`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ title: 'Chief Architect' });
      expect(profUpd.status).toBe(200);

      // Attach reusable profile to Event 1
      const ev1SpRes = await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/speakers`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ speakerProfileId: profileId, isFeatured: true, sortOrder: 1 });
      expect(ev1SpRes.status).toBe(201);
      const ev1SpeakerId = ev1SpRes.body.data.speaker.id as string;

      // Duplicate attachment of same profile to Event 1 -> 409 Conflict
      const dupAttach = await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/speakers`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ speakerProfileId: profileId });
      expect(dupAttach.status).toBe(409);

      // Reuse same profile cleanly on Event 2
      const ev2SpRes = await request(app)
        .post(`/api/v1/tenants/current/events/${ev2Id}/speakers`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ speakerProfileId: profileId });
      expect(ev2SpRes.status).toBe(201);
      const ev2SpeakerId = ev2SpRes.body.data.speaker.id as string;

      // 3. Create Session in Event 1 linked to Track 1 + Assign Speaker 1
      const sessRes = await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/sessions`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({
          title: 'Multi-Tenant RLS at Scale',
          trackId: tr1Id,
          startAt: '2027-10-01T10:00:00.000Z',
          endAt: '2027-10-01T11:00:00.000Z',
          sortOrder: 1,
        });
      expect(sessRes.status).toBe(201);
      const sessId = sessRes.body.data.session.id as string;

      // Cross-event speaker assignment (Event 2's speaker on Event 1's session) -> 404!
      const crossEvSpeaker = await request(app)
        .put(`/api/v1/tenants/current/events/${ev1Id}/sessions/${sessId}/speakers`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ speakers: [{ speakerId: ev2SpeakerId, speakerRole: 'KEYNOTE' }] });
      expect(crossEvSpeaker.status).toBe(404);

      // Valid speaker assignment
      const assignRes = await request(app)
        .put(`/api/v1/tenants/current/events/${ev1Id}/sessions/${sessId}/speakers`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({ speakers: [{ speakerId: ev1SpeakerId, speakerRole: 'KEYNOTE', sortOrder: 0 }] });
      expect(assignRes.status).toBe(200);
      expect(assignRes.body.data.speakers[0].speakerRole).toBe('KEYNOTE');

      // 4. Public Agenda visibility: DRAFT event -> 404
      const draftPublic = await request(app).get(`/api/v1/public/events/${orgASlug}/${ev1Slug}/agenda`);
      expect(draftPublic.status).toBe(404);

      // Publish Event 1 -> Public Agenda returns 200 and strips privateEmail / privateNotes
      const pubRes = await request(app)
        .post(`/api/v1/tenants/current/events/${ev1Id}/publish`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .set('X-Tenant-Id', orgAId)
        .send({});
      expect(pubRes.status).toBe(200);

      const pubAgenda = await request(app)
        .get(`/api/v1/public/events/${orgASlug}/${ev1Slug}/agenda`)
        .query({ trackId: tr1Id });
      expect(pubAgenda.status).toBe(200);
      expect(pubAgenda.body.data.agenda.totalSessions).toBe(1);
      expect(pubAgenda.body.data.agenda.days[0].sessions[0].speakers[0].fullName).toBe('Dr. Elena Vance');
      expect(JSON.stringify(pubAgenda.body)).not.toContain('elena.private@secret.example.com');
      expect(JSON.stringify(pubAgenda.body)).not.toContain('VIP-HONORARIUM-5000');

      // 5. RBAC & Cross-Tenant Isolation
      expect(
        (
          await request(app)
            .post(`/api/v1/tenants/current/events/${ev1Id}/tracks`)
            .set('Authorization', `Bearer ${viewerA.accessToken}`)
            .set('X-Tenant-Id', orgAId)
            .send({ name: 'Unauthorized Track' })
        ).status
      ).toBe(403);

      expect(
        (
          await request(app)
            .get(`/api/v1/tenants/current/events/${ev1Id}/agenda`)
            .set('Authorization', `Bearer ${ownerB.accessToken}`)
            .set('X-Tenant-Id', orgBId)
        ).status
      ).toBe(404);

      await prisma.close();
      await database.close();
    }, 60_000);
  }
);
