import { Writable } from 'node:stream';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.ts';
import {
  createAuthAuditLogger,
  createAuthRateLimiter,
  createAuthService,
  createDefaultAuthService,
  createJwtManager,
  createTokenRevocationStore,
  type AuthRepository,
  type AuthSessionRecord,
  type CreateAuthAuditLogInput,
  type UserWithAuthRelations,
} from '../../server/auth/index.ts';
import { buildAppConfig } from '../../server/config/config.ts';
import { loadEnvOrThrow } from '../../server/config/env.ts';
import { createDatabaseManager } from '../../server/database/connection.ts';
import { createPrismaClientManager } from '../../server/database/prisma.ts';
import { generateUuidV7 } from '../../server/database/uuid.ts';
import { ConflictError } from '../../server/errors/app-error.ts';
import { createLogger } from '../../server/logging/logger.ts';

/**
 * Contract-faithful in-memory AuthRepository test harness for HTTP/service tests
 * when no live PostgreSQL daemon is available in the container.
 * Production runtime strictly uses createPrismaAuthRepository against PostgreSQL.
 */
function createTestAuthRepository() {
  const users = new Map<string, UserWithAuthRelations>();
  const emailIndex = new Map<string, string>();
  const sessions = new Map<string, AuthSessionRecord>();
  const auditLogs: CreateAuthAuditLogInput[] = [];

  const repo: AuthRepository = {
    configured: true,

    async findUserByEmail(emailNormalized) {
      const id = emailIndex.get(emailNormalized);
      return id ? (users.get(id) ?? null) : null;
    },

    async findUserById(userId) {
      return users.get(userId) ?? null;
    },

    async createUserWithCredential(input) {
      if (emailIndex.has(input.emailNormalized)) {
        throw new ConflictError('A record with the same unique value already exists.');
      }
      const now = new Date();
      const id = generateUuidV7();
      const relation: UserWithAuthRelations = {
        user: {
          id,
          emailNormalized: input.emailNormalized,
          emailVerifiedAt: null,
          status: 'ACTIVE',
          isPlatformAdmin: false,
          lastLoginAt: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
        credential: {
          id: generateUuidV7(),
          userId: id,
          passwordHash: input.passwordHash,
          pepperVersion: input.pepperVersion,
          passwordChangedAt: now,
          failedLoginCount: 0,
          lockedUntil: null,
        },
        profile: {
          fullName: input.fullName,
          displayName: null,
          jobTitle: null,
          locale: input.locale ?? 'en-US',
          timezone: input.timezone ?? 'UTC',
        },
        security: {
          isMfaEnabled: false,
          mfaEnforcedAt: null,
        },
        memberships: [],
      };
      users.set(id, relation);
      emailIndex.set(input.emailNormalized, id);
      return relation;
    },

    async recordFailedLogin(userId, failedLoginCount, lockedUntil) {
      const existing = users.get(userId);
      if (!existing || !existing.credential) return;
      users.set(userId, {
        ...existing,
        user: lockedUntil ? { ...existing.user, status: 'LOCKED' } : existing.user,
        credential: { ...existing.credential, failedLoginCount, lockedUntil },
      });
    },

    async recordSuccessfulLogin(userId, at) {
      const existing = users.get(userId);
      if (!existing || !existing.credential) return;
      users.set(userId, {
        ...existing,
        user: { ...existing.user, status: 'ACTIVE', lastLoginAt: at },
        credential: { ...existing.credential, failedLoginCount: 0, lockedUntil: null },
      });
    },

    async updatePasswordAndRevokeOtherSessions(params) {
      const existing = users.get(params.userId);
      if (existing && existing.credential) {
        users.set(params.userId, {
          ...existing,
          credential: {
            ...existing.credential,
            passwordHash: params.passwordHash,
            pepperVersion: params.pepperVersion,
            passwordChangedAt: params.changedAt,
            failedLoginCount: 0,
            lockedUntil: null,
          },
        });
      }
      const revokedIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === params.userId && !session.revokedAt && sid !== params.currentSessionId) {
          sessions.set(sid, { ...session, revokedAt: params.changedAt, revokeReason: 'PASSWORD_CHANGED' });
          revokedIds.push(sid);
        }
      }
      return revokedIds;
    },

    async updateAccountStatus(params) {
      const existing = users.get(params.userId);
      if (existing) {
        users.set(params.userId, {
          ...existing,
          user: { ...existing.user, status: params.targetStatus, deletedAt: params.deletedAt },
        });
      }
      if (!params.revokeSessions) return [];
      const revokedIds: string[] = [];
      const now = new Date();
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === params.userId && !session.revokedAt) {
          sessions.set(sid, { ...session, revokedAt: now, revokeReason: params.revokeReason });
          revokedIds.push(sid);
        }
      }
      return revokedIds;
    },

    async createSession(input) {
      const now = new Date();
      const record: AuthSessionRecord = {
        id: generateUuidV7(),
        userId: input.userId,
        activeTenantId: input.activeTenantId,
        familyId: input.familyId,
        refreshTokenHash: input.refreshTokenHash,
        previousTokenHash: null,
        previousTokenGraceUntil: null,
        ipPrefix: input.ipPrefix,
        userAgent: input.userAgent,
        mfaVerifiedAt: null,
        expiresAt: input.expiresAt,
        lastSeenAt: now,
        revokedAt: null,
        revokeReason: null,
        createdAt: now,
      };
      sessions.set(record.id, record);
      return record;
    },

    async findSessionById(sessionId) {
      return sessions.get(sessionId) ?? null;
    },

    async findSessionByRefreshTokenHash(tokenHash) {
      for (const session of sessions.values()) {
        if (session.refreshTokenHash === tokenHash || session.previousTokenHash === tokenHash) {
          return session;
        }
      }
      return null;
    },

    async rotateSessionRefreshToken(params) {
      const existing = sessions.get(params.sessionId);
      if (!existing || existing.revokedAt || existing.refreshTokenHash !== params.previousTokenHash) {
        return null;
      }
      const next: AuthSessionRecord = {
        ...existing,
        previousTokenHash: params.previousTokenHash,
        previousTokenGraceUntil: params.graceUntil,
        refreshTokenHash: params.newRefreshTokenHash,
        expiresAt: params.expiresAt,
        lastSeenAt: params.now,
        ipPrefix: params.ipPrefix,
        userAgent: params.userAgent,
      };
      sessions.set(next.id, next);
      return next;
    },

    async revokeSession(sessionId, reason, now = new Date()) {
      const existing = sessions.get(sessionId);
      if (existing && !existing.revokedAt) {
        sessions.set(sessionId, { ...existing, revokedAt: now, revokeReason: reason });
      }
    },

    async revokeSessionFamily(familyId, reason, now = new Date()) {
      const revokedIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.familyId === familyId && !session.revokedAt) {
          sessions.set(sid, { ...session, revokedAt: now, revokeReason: reason });
          revokedIds.push(sid);
        }
      }
      return revokedIds;
    },

    async revokeAllUserSessions(userId, reason, now = new Date()) {
      const revokedIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === userId && !session.revokedAt) {
          sessions.set(sid, { ...session, revokedAt: now, revokeReason: reason });
          revokedIds.push(sid);
        }
      }
      return revokedIds;
    },

    async insertAuthAuditLog(input) {
      auditLogs.push(input);
    },
  };

  return {
    repo,
    users,
    sessions,
    auditLogs,
    promoteToAdmin(userId: string) {
      const existing = users.get(userId);
      if (existing) {
        users.set(userId, { ...existing, user: { ...existing.user, isPlatformAdmin: true } });
      }
    },
    enableMfa(userId: string) {
      const existing = users.get(userId);
      if (existing) {
        users.set(userId, {
          ...existing,
          security: { isMfaEnabled: true, mfaEnforcedAt: new Date() },
        });
      }
    },
    expirePreviousGrace(sessionId: string) {
      const existing = sessions.get(sessionId);
      if (existing) {
        sessions.set(sessionId, {
          ...existing,
          previousTokenGraceUntil: new Date(Date.now() - 10_000),
        });
      }
    },
  };
}

function buildAuthTestApp() {
  const env = loadEnvOrThrow({ NODE_ENV: 'test', PASSWORD_PEPPER: 'unit-test-pepper' });
  const config = buildAppConfig(env);
  const logger = createLogger({
    level: 'silent',
    destination: new Writable({
      write(_chunk, _enc, cb) {
        cb();
      },
    }),
  });
  const harness = createTestAuthRepository();
  const jwt = createJwtManager({
    issuer: config.security.authIssuer,
    audience: config.security.authAudience,
    accessTokenTtlSeconds: config.security.accessTokenTtlSeconds,
  });
  const rateLimiter = createAuthRateLimiter();
  const revocationStore = createTokenRevocationStore();
  const auditLogger = createAuthAuditLogger(logger, harness.repo);

  const authService = createAuthService({
    config,
    logger,
    repository: harness.repo,
    jwt,
    rateLimiter,
    revocationStore,
    auditLogger,
  });

  const app = createApp({ env, config, logger, authService });
  return { app, harness, rateLimiter, jwt };
}

function extractRefreshCookie(setCookieHeader: string | string[] | undefined): string {
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader] : [];
  const line = list.find((c) => c.startsWith('ef_refresh='));
  if (!line) throw new Error('Missing ef_refresh Set-Cookie header');
  return line.split(';')[0] ?? '';
}

describe('Authentication API integration tests (supertest)', () => {
  it('exposes public Ed25519 JWKS on /.well-known/jwks.json', async () => {
    const { app } = buildAuthTestApp();
    const res = await request(app).get('/.well-known/jwks.json');

    expect(res.status).toBe(200);
    expect(res.body.keys).toHaveLength(1);
    expect(res.body.keys[0].alg).toBe('EdDSA');
    expect(res.body.keys[0].d).toBeUndefined();
  });

  it('registers a user, hashes password with Argon2id, blocks duplicates & mass-assignment, and returns /me', async () => {
    const { app, harness } = buildAuthTestApp();

    // Mass-assignment attempt rejected
    const massAssignRes = await request(app).post('/api/v1/auth/register').send({
      email: 'Maya@Example.com',
      password: 'Harbor!Lantern#9284',
      fullName: 'Maya Chen',
      isPlatformAdmin: true,
    });
    expect(massAssignRes.status).toBe(422);

    // Weak password rejected
    const weakRes = await request(app).post('/api/v1/auth/register').send({
      email: 'Maya@Example.com',
      password: 'password12345',
      fullName: 'Maya Chen',
    });
    expect(weakRes.status).toBe(422);

    // Successful registration
    const res = await request(app).post('/api/v1/auth/register').send({
      email: '  Maya@Example.com  ',
      password: 'Harbor!Lantern#9284',
      fullName: 'Maya Chen',
    });

    expect(res.status).toBe(201);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data.user.email).toBe('maya@example.com');
    expect(res.body.data.user.isPlatformAdmin).toBe(false);
    expect(res.body.data.user.passwordHash).toBeUndefined();
    const refreshCookie = extractRefreshCookie(res.headers['set-cookie']);
    expect(refreshCookie).toMatch(/^ef_refresh=/);

    const stored = await harness.repo.findUserByEmail('maya@example.com');
    expect(stored?.credential?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored?.credential?.passwordHash).not.toContain('Harbor!Lantern#9284');

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      email: 'MAYA@example.com',
      password: 'Cedar!Bridge#4419',
      fullName: 'Maya Clone',
    });
    expect(dupRes.status).toBe(409);

    // Protected /me & /users/me succeed with Bearer token
    const token = res.body.data.accessToken as string;
    const meRes = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe('maya@example.com');

    const aliasRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(aliasRes.status).toBe(200);
    expect(aliasRes.body.data.id).toBe(meRes.body.data.id);

    // Protected routes reject unauthenticated / malformed / expired requests
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer bad.token.val')).status
    ).toBe(401);
  });

  it('handles generic invalid credentials, 5-attempt account lockout (423), and MFA challenge (403 ERR-003)', async () => {
    const { app, harness } = buildAuthTestApp();

    const reg = await request(app).post('/api/v1/auth/register').send({
      email: 'alex@example.com',
      password: 'Cedar!Bridge#4419',
      fullName: 'Alex Rivera',
    });
    const userId = reg.body.data.user.id as string;

    // Unknown email vs wrong password emit identical generic 401 ERR-001 detail
    const unknownRes = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@example.com',
      password: 'WrongPassword!123',
    });
    const wrongRes = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'WrongPassword!123',
    });

    expect(unknownRes.status).toBe(401);
    expect(wrongRes.status).toBe(401);
    expect(unknownRes.body.errId).toBe('ERR-001');
    expect(wrongRes.body.errId).toBe('ERR-001');
    expect(unknownRes.body.detail).toBe(wrongRes.body.detail);

    // 4 more failures trigger 423 lockout on attempt #5
    for (let i = 0; i < 3; i++) {
      const fail = await request(app).post('/api/v1/auth/login').send({
        email: 'alex@example.com',
        password: 'WrongPassword!123',
      });
      expect(fail.status).toBe(401);
    }

    const lockedRes = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'WrongPassword!123',
    });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.errId).toBe('ERR-002');

    // Even valid password blocked while locked
    const whileLocked = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'Cedar!Bridge#4419',
    });
    expect(whileLocked.status).toBe(423);

    // Unlock via repository and enable MFA -> login returns 403 ERR-003
    await harness.repo.recordSuccessfulLogin(userId, new Date());
    harness.enableMfa(userId);
    const mfaRes = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'Cedar!Bridge#4419',
    });
    expect(mfaRes.status).toBe(403);
    expect(mfaRes.body.errId).toBe('ERR-003');
  });

  it('rotates refresh cookies, requires CSRF header/Origin, detects replay reuse, and revokes on logout', async () => {
    const { app, harness } = buildAuthTestApp();

    const reg = await request(app).post('/api/v1/auth/register').send({
      email: 'sam@example.com',
      password: 'Orchid!Compass#7731',
      fullName: 'Sam Patel',
    });
    const cookie1 = extractRefreshCookie(reg.headers['set-cookie']);

    // Session probe accurately reflects missing vs present refresh cookie without 401 noise
    const probeEmpty = await request(app).get('/api/v1/auth/session');
    expect(probeEmpty.status).toBe(200);
    expect(probeEmpty.body.data).toEqual({
      hasSessionCookie: false,
      databaseConfigured: true,
    });

    const probePresent = await request(app).get('/api/v1/auth/session').set('Cookie', cookie1);
    expect(probePresent.status).toBe(200);
    expect(probePresent.body.data).toEqual({
      hasSessionCookie: true,
      databaseConfigured: true,
    });

    // CSRF rejection without Origin or X-Requested-With
    const csrfFail = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1);
    expect(csrfFail.status).toBe(403);

    // Valid refresh rotates cookie
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie1)
      .set('X-Requested-With', 'EventFlow-Web');
    expect(refresh1.status).toBe(200);
    const cookie2 = extractRefreshCookie(refresh1.headers['set-cookie']);
    expect(cookie2).not.toBe(cookie1);

    // Expire grace window and replay old cookie1 -> triggers family revocation (401 ERR-004)
    const [sessionId] = harness.sessions.keys();
    harness.expirePreviousGrace(sessionId!);

    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie1)
      .set('X-Requested-With', 'EventFlow-Web');
    expect(replay.status).toBe(401);
    expect(replay.body.errId).toBe('ERR-004');

    // Newly rotated cookie2 is now also revoked because entire family was killed
    const afterReuse = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie2)
      .set('X-Requested-With', 'EventFlow-Web');
    expect(afterReuse.status).toBe(401);

    // Fresh login + logout immediately revokes access token
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'sam@example.com',
      password: 'Orchid!Compass#7731',
    });
    const accessToken = login.body.data.accessToken as string;
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(logoutRes.status).toBe(204);

    const postLogoutMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(postLogoutMe.status).toBe(401);
  });

  it('supports password change (revoking other sessions) and admin account suspension/reactivation', async () => {
    const { app, harness } = buildAuthTestApp();

    const userReg = await request(app).post('/api/v1/auth/register').send({
      email: 'jordan@example.com',
      password: 'Harbor!Lantern#9284',
      fullName: 'Jordan Lee',
    });
    const userId = userReg.body.data.user.id as string;
    const sessionAToken = userReg.body.data.accessToken as string;

    const sessionBLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'jordan@example.com',
      password: 'Harbor!Lantern#9284',
    });
    const sessionBToken = sessionBLogin.body.data.accessToken as string;

    // Password change revokes session B while keeping current session A valid
    const changeRes = await request(app)
      .post('/api/v1/auth/password/change')
      .set('Authorization', `Bearer ${sessionAToken}`)
      .send({
        currentPassword: 'Harbor!Lantern#9284',
        newPassword: 'Summit!Beacon#5521',
      });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.data.revokedOtherSessions).toBe(1);

    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${sessionBToken}`))
        .status
    ).toBe(401);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${sessionAToken}`))
        .status
    ).toBe(200);

    // Non-admin rejected from status lifecycle endpoint
    const nonAdminSuspend = await request(app)
      .patch(`/api/v1/auth/users/${userId}/status`)
      .set('Authorization', `Bearer ${sessionAToken}`)
      .send({ action: 'suspend', reason: 'Unauthorized attempt' });
    expect(nonAdminSuspend.status).toBe(403);

    // Admin suspends user -> active token immediately blocked
    const adminReg = await request(app).post('/api/v1/auth/register').send({
      email: 'admin@example.com',
      password: 'Vault!Anchor#8812',
      fullName: 'Platform Admin',
    });
    harness.promoteToAdmin(adminReg.body.data.user.id as string);

    const suspendRes = await request(app)
      .patch(`/api/v1/auth/users/${userId}/status`)
      .set('Authorization', `Bearer ${adminReg.body.data.accessToken as string}`)
      .send({ action: 'suspend', reason: 'Policy investigation' });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.status).toBe('SUSPENDED');

    // Active session was immediately revoked upon suspension -> 401
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${sessionAToken}`))
        .status
    ).toBe(401);

    const suspendedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'jordan@example.com',
      password: 'Summit!Beacon#5521',
    });
    expect(suspendedLogin.status).toBe(403);

    // Admin reactivates user -> login succeeds again
    const reactivateRes = await request(app)
      .patch(`/api/v1/auth/users/${userId}/status`)
      .set('Authorization', `Bearer ${adminReg.body.data.accessToken as string}`)
      .send({ action: 'activate', reason: 'Investigation cleared' });
    expect(reactivateRes.status).toBe(200);
    expect(reactivateRes.body.data.status).toBe('ACTIVE');

    // Audit log recorded events without leaking raw passwords or tokens
    const serializedAudits = JSON.stringify(harness.auditLogs);
    expect(harness.auditLogs.length).toBeGreaterThanOrEqual(6);
    expect(serializedAudits).not.toContain('Harbor!Lantern#9284');
    expect(serializedAudits).not.toContain('Summit!Beacon#5521');
    expect(serializedAudits).not.toContain(sessionAToken);
  });

  it('throttles repeated login requests with 429 Too Many Requests', async () => {
    const { app } = buildAuthTestApp();
    let hitRateLimit = false;
    for (let i = 0; i < 12; i++) {
      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'throttle@example.com',
        password: 'WrongPassword!123',
      });
      if (res.status === 429) {
        hitRateLimit = true;
        expect(res.body.errId).toBe('ERR-094');
        expect(res.headers['retry-after']).toBeDefined();
        break;
      }
    }
    expect(hitRateLimit).toBe(true);
  });

  it('fails closed with honest 503 Service Unavailable when PostgreSQL is not configured (zero fake auth)', async () => {
    const env = loadEnvOrThrow({ NODE_ENV: 'test' });
    const config = buildAppConfig(env);
    const logger = createLogger({
      level: 'silent',
      destination: new Writable({
        write(_chunk, _enc, cb) {
          cb();
        },
      }),
    });
    const db = createDatabaseManager(config, logger);
    const prisma = createPrismaClientManager(config, logger, db);
    const authService = createDefaultAuthService({ config, logger, prisma });
    const app = createApp({ env, config, logger, authService });

    const sessionProbe = await request(app).get('/api/v1/auth/session');
    expect(sessionProbe.status).toBe(200);
    expect(sessionProbe.body.data).toEqual({
      hasSessionCookie: false,
      databaseConfigured: false,
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'real@example.com',
      password: 'AnyPassword!1234',
    });

    expect(loginRes.status).toBe(503);
    expect(loginRes.headers['content-type']).toContain('application/problem+json');
    expect(loginRes.body.code).toBe('SERVICE_OVERLOADED_RETRY_AFTER');
  });
});
