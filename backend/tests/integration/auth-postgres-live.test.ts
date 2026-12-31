import 'dotenv/config';
import crypto from 'node:crypto';
import { Writable } from 'node:stream';
import pg from 'pg';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.ts';
import {
  createDefaultAuthService,
  generateTotpCodeForTimestep,
  getCurrentTotpTimestep,
} from '../../src/auth/index.ts';
import { buildAppConfig } from '../../src/config/config.ts';
import { loadEnvOrThrow } from '../../src/config/env.ts';
import { createDatabaseManager } from '../../src/database/connection.ts';
import { createPrismaClientManager } from '../../src/database/prisma.ts';
import { createEmailService, type EmailMessage } from '../../src/email/index.ts';
import { createLogger } from '../../src/logging/logger.ts';

const hasLiveDb = Boolean(process.env.DATABASE_URL && process.env.DIRECT_DATABASE_URL);

function extractToken(text: string, pathPrefix: string): string {
  const escaped = pathPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`${escaped}\\?token=([A-Za-z0-9_-]+)`).exec(text);
  if (!match?.[1]) throw new Error(`Token not found for ${pathPrefix}`);
  return decodeURIComponent(match[1]);
}

describe.skipIf(!hasLiveDb)(
  'Live PostgreSQL 18 Authentication Persistence & Security Integration Tests (PROMPT 030)',
  () => {
    const testRunId = crypto.randomBytes(6).toString('hex');
    const testEmail = `p030-audit-${testRunId}@test.local.invalid`;
    const createdUserIds: string[] = [];

    afterAll(async () => {
      if (!process.env.DIRECT_DATABASE_URL || createdUserIds.length === 0) return;
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });
      try {
        for (const userId of createdUserIds) {
          await adminPool.query('DELETE FROM "users" WHERE "id" = $1::uuid', [userId]);
        }
      } finally {
        await adminPool.end();
      }
    });

    it('persists Argon2id hashes, hashed tokens, encrypted MFA secrets, and pre-tenant auth_audit_logs under FORCE RLS on live PostgreSQL', async () => {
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
      const capturedEmails: EmailMessage[] = [];
      const emailService = createEmailService({
        provider: {
          name: 'smtp',
          configured: true,
          async send(msg) {
            capturedEmails.push(msg);
            return { messageId: `live-${capturedEmails.length}`, provider: 'smtp', accepted: true };
          },
        },
        logger,
        maxAttempts: 1,
        baseRetryDelayMs: 0,
      });

      const authService = createDefaultAuthService({ config, logger, prisma, emailService });
      const app = createApp({ env, config, logger, authService });
      const adminPool = new pg.Pool({ connectionString: process.env.DIRECT_DATABASE_URL });

      try {
        // 1. Register real user in PostgreSQL
        const regRes = await request(app).post('/api/v1/auth/register').send({
          email: testEmail,
          password: 'Harbor!Lantern#9284',
          passwordConfirmation: 'Harbor!Lantern#9284',
          fullName: 'Live PG Audit User',
          acceptedTerms: true,
        });
        expect(regRes.status).toBe(201);
        const userId = regRes.body.data.user.id as string;
        createdUserIds.push(userId);

        // Verify password stored as Argon2id (never plaintext)
        const credRow = await adminPool.query(
          'SELECT password_hash FROM user_credentials WHERE user_id = $1::uuid',
          [userId]
        );
        expect(credRow.rows[0]?.password_hash).toMatch(/^\$argon2id\$/);
        expect(credRow.rows[0]?.password_hash).not.toContain('Harbor!Lantern#9284');

        // Verify verification token stored as SHA-256 hash (never raw token)
        const rawVerifyToken = extractToken(capturedEmails[0]!.text, '/verify-email');
        const vtRow = await adminPool.query(
          'SELECT token_hash, consumed_at FROM account_verification_tokens WHERE user_id = $1::uuid',
          [userId]
        );
        expect(vtRow.rows).toHaveLength(1);
        expect(vtRow.rows[0]?.token_hash).toMatch(/^[a-f0-9]{64}$/);
        expect(vtRow.rows[0]?.token_hash).not.toBe(rawVerifyToken);

        // 2. Verify email against live PostgreSQL
        const verifyRes = await request(app)
          .post('/api/v1/auth/verify-email')
          .send({ token: rawVerifyToken });
        expect(verifyRes.status).toBe(200);

        // 3. Login & verify refresh token hash stored in auth_sessions
        const loginRes = await request(app).post('/api/v1/auth/login').send({
          email: testEmail,
          password: 'Harbor!Lantern#9284',
        });
        expect(loginRes.status).toBe(200);
        const accessToken = loginRes.body.data.accessToken as string;

        const sessRow = await adminPool.query(
          'SELECT id, refresh_token_hash FROM auth_sessions WHERE user_id = $1::uuid',
          [userId]
        );
        expect(sessRow.rows).toHaveLength(1);
        expect(sessRow.rows[0]?.refresh_token_hash).toMatch(/^[a-f0-9]{64}$/);

        // 4. Enroll & activate TOTP MFA -> verify ciphertext encrypted in user_mfa_factors
        const enrollRes = await request(app)
          .post('/api/v1/auth/mfa/totp/enroll')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ currentPassword: 'Harbor!Lantern#9284' });
        expect(enrollRes.status).toBe(200);
        const { factorId, manualEntryKey } = enrollRes.body.data as {
          factorId: string;
          manualEntryKey: string;
        };

        const factorRow = await adminPool.query(
          'SELECT totp_secret_ciphertext FROM user_mfa_factors WHERE id = $1::uuid',
          [factorId]
        );
        const cipherBuf = factorRow.rows[0]?.totp_secret_ciphertext as Buffer;
        expect(Buffer.isBuffer(cipherBuf)).toBe(true);
        expect(cipherBuf.toString('utf8')).not.toContain(manualEntryKey);

        const activateRes = await request(app)
          .post('/api/v1/auth/mfa/totp/activate')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            factorId,
            code: generateTotpCodeForTimestep(manualEntryKey, getCurrentTotpTimestep()),
          });
        expect(activateRes.status).toBe(200);
        expect(activateRes.body.data.recoveryCodes).toHaveLength(10);

        // 5. VULN-05 verification: pre-tenant auth_audit_logs persisted by app_runtime under FORCE RLS
        const auditRows = await adminPool.query(
          'SELECT event_type, outcome FROM auth_audit_logs WHERE user_id = $1::uuid ORDER BY occurred_at ASC',
          [userId]
        );
        const eventTypes = auditRows.rows.map((r: { event_type: string }) => r.event_type);
        expect(eventTypes).toContain('auth.register.succeeded');
        expect(eventTypes).toContain('auth.email_verification.verified');
        expect(eventTypes).toContain('auth.login.succeeded');
        expect(eventTypes).toContain('auth.mfa.enabled');

        // 6. Database constraint verification: chk_users_status rejects invalid status
        await expect(
          adminPool.query(`UPDATE users SET status = 'HACKED' WHERE id = $1::uuid`, [userId])
        ).rejects.toThrow();

        // Immutability trigger blocks UPDATE on auth_audit_logs
        await expect(
          adminPool.query(`UPDATE auth_audit_logs SET outcome = 'TAMPERED' WHERE user_id = $1::uuid`, [
            userId,
          ])
        ).rejects.toThrow();
      } finally {
        await adminPool.end();
        await prisma.close();
        await database.close();
      }
    });
  }
);
