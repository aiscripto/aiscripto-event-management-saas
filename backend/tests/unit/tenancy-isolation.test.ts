import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import type { AuthenticatedContext } from '../../src/auth/service.ts';
import { generateUuidV7 } from '../../src/database/uuid.ts';
import { getRequestContext, createLogger } from '../../src/logging/logger.ts';
import { LocalFilesystemStorageAdapter } from '../../src/storage/storage.ts';
import {
  createTenantCache,
  createTenantFileAccessService,
  createTenantJobExecutor,
  createTenantJobEnvelope,
  createTenantRealtimeAuthorizer,
  getTrustedTenantContext,
  requireTrustedTenantContext,
  runWithTrustedTenantContext,
  type TenantService,
  type TrustedTenantContext,
} from '../../src/tenancy/index.ts';

function silentLogger() {
  return createLogger({
    level: 'silent',
    destination: new Writable({
      write(_c, _e, cb) {
        cb();
      },
    }),
  });
}

function makeTrustedCtx(tenantId: string, userId: string): TrustedTenantContext {
  return Object.freeze({
    tenantId,
    tenantSlug: `slug-${tenantId.slice(0, 6)}`,
    tenantName: `Tenant ${tenantId.slice(0, 6)}`,
    tenantStatus: 'ACTIVE',
    organizationId: generateUuidV7(),
    organizationSlug: `org-${tenantId.slice(0, 6)}`,
    organizationName: `Org ${tenantId.slice(0, 6)}`,
    membershipId: generateUuidV7(),
    userId,
    roleId: generateUuidV7(),
    roleCode: 'ORG_OWNER',
    roleName: 'Organization Owner',
    permissions: new Set(['org.read', 'org.manage']),
    actorType: 'USER',
  });
}

describe('Prompt 032 — Tenant Context, Concurrent Isolation, Cache, Realtime, Files & Jobs', () => {
  const tenantA = generateUuidV7();
  const tenantB = generateUuidV7();
  const userA = generateUuidV7();
  const userB = generateUuidV7();

  it('isolates TrustedTenantContext across concurrent async requests and fails closed when missing', async () => {
    expect(getTrustedTenantContext()).toBeUndefined();
    expect(() => requireTrustedTenantContext()).toThrow(/verified tenant execution context/i);

    const ctxA = makeTrustedCtx(tenantA, userA);
    const ctxB = makeTrustedCtx(tenantB, userB);

    const [resA, resB] = await Promise.all([
      runWithTrustedTenantContext(ctxA, 'corr-a', async () => {
        await new Promise((r) => setTimeout(r, 15));
        const active = requireTrustedTenantContext();
        return { tenantId: active.tenantId, corr: getRequestContext()?.correlationId };
      }),
      runWithTrustedTenantContext(ctxB, 'corr-b', async () => {
        await new Promise((r) => setTimeout(r, 5));
        const active = requireTrustedTenantContext();
        return { tenantId: active.tenantId, corr: getRequestContext()?.correlationId };
      }),
    ]);

    expect(resA).toEqual({ tenantId: tenantA, corr: 'corr-a' });
    expect(resB).toEqual({ tenantId: tenantB, corr: 'corr-b' });
    // Context does not leak after execution completes
    expect(getTrustedTenantContext()).toBeUndefined();
  });

  it('isolates cache keys per tenant and invalidates only the target tenant namespace', async () => {
    const cache = createTenantCache();

    await cache.set(tenantA, 'events', 'featured', { title: 'Alpha Conf' }, 60);
    await cache.set(tenantB, 'events', 'featured', { title: 'Beta Conf' }, 60);

    expect(await cache.get(tenantA, 'events', 'featured')).toEqual({ title: 'Alpha Conf' });
    expect(await cache.get(tenantB, 'events', 'featured')).toEqual({ title: 'Beta Conf' });

    const removed = await cache.invalidateTenant(tenantA, 'events');
    expect(removed).toBe(1);
    expect(await cache.get(tenantA, 'events', 'featured')).toBeNull();
    // Tenant B's identically named key remains untouched
    expect(await cache.get(tenantB, 'events', 'featured')).toEqual({ title: 'Beta Conf' });
  });

  it('authorizes realtime channel joins and blocks cross-tenant broadcasts', async () => {
    const logger = silentLogger();
    const ctxA = makeTrustedCtx(tenantA, userA);

    const mockTenantService = {
      async resolveAuthorizedTenantContext(auth: AuthenticatedContext, reqTenantId?: string) {
        if (auth.userId === userA && reqTenantId === tenantA) return ctxA;
        throw new Error('Forbidden');
      },
    } as unknown as TenantService;

    const realtime = createTenantRealtimeAuthorizer(mockTenantService, logger);
    const authA = { userId: userA } as AuthenticatedContext;
    const authB = { userId: userB } as AuthenticatedContext;

    const joinOk = await realtime.authorizeChannelJoin(authA, {
      tenantId: tenantA,
      scope: 'event',
      resourceId: 'evt-99',
    });
    expect(joinOk.authorized).toBe(true);
    expect(joinOk.room).toBe(`t:${tenantA}:event:evt-99`);

    await expect(
      realtime.authorizeChannelJoin(authB, {
        tenantId: tenantA,
        scope: 'event',
        resourceId: 'evt-99',
      })
    ).rejects.toThrow();

    expect(() => realtime.assertBroadcastScope(ctxA, `t:${tenantA}:event:evt-99`)).not.toThrow();
    expect(() => realtime.assertBroadcastScope(ctxA, `t:${tenantB}:event:evt-99`)).toThrow(
      /does not belong to the active tenant/i
    );
  });

  it('enforces tenant ownership on file upload, download, signed URLs, and deletion', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ef-p032-storage-'));
    try {
      const storage = new LocalFilesystemStorageAdapter({
        baseDir: tmpDir,
        maxUploadBytes: 1024 * 1024,
      });
      const files = createTenantFileAccessService(storage, silentLogger());
      const ctxA = makeTrustedCtx(tenantA, userA);
      const ctxB = makeTrustedCtx(tenantB, userB);

      const uploaded = await files.upload(ctxA, {
        module: 'events',
        originalFilename: 'agenda.txt',
        contentType: 'text/plain',
        data: Buffer.from('Confidential Alpha Agenda', 'utf8'),
      });
      expect(uploaded.tenantId).toBe(tenantA);
      expect(uploaded.objectKey.startsWith(`tenants/${tenantA}/`)).toBe(true);

      // Tenant A can download & sign its own file
      const downloaded = await files.download(ctxA, uploaded.objectKey);
      expect(downloaded.data.toString('utf8')).toBe('Confidential Alpha Agenda');
      const signed = await files.createSignedDownloadUrl(ctxA, uploaded.objectKey, 120);
      expect(signed.url).toContain('sig=');

      // Tenant B cannot inspect, download, sign, or delete Tenant A's file (404)
      await expect(files.getMetadata(ctxB, uploaded.objectKey)).rejects.toThrow(/not found/i);
      await expect(files.download(ctxB, uploaded.objectKey)).rejects.toThrow(/not found/i);
      await expect(files.delete(ctxB, uploaded.objectKey)).rejects.toThrow(/not found/i);

      // Tenant A can delete its own file
      await files.delete(ctxA, uploaded.objectKey);
      await expect(files.download(ctxA, uploaded.objectKey)).rejects.toThrow(/not found/i);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('revalidates tenant operational status before executing background jobs', async () => {
    const suspendedTenant = generateUuidV7();
    const missingTenant = generateUuidV7();

    const executor = createTenantJobExecutor({
      tenantRepository: {
        async getTenantStatus(id) {
          if (id === tenantA) return 'ACTIVE';
          if (id === suspendedTenant) return 'SUSPENDED';
          return null;
        },
      },
      logger: silentLogger(),
    });

    const okResult = await executor.runTenantJob(
      createTenantJobEnvelope({
        tenantId: tenantA,
        jobType: 'events.notify',
        payload: { count: 3 },
        correlationId: 'job-corr-1',
      }),
      async (dbCtx, payload) => {
        expect(getRequestContext()?.tenantId).toBe(tenantA);
        expect(dbCtx.tenantId).toBe(tenantA);
        return payload.count * 2;
      }
    );
    expect(okResult).toBe(6);

    // Suspended tenant job blocked
    await expect(
      executor.runTenantJob(
        createTenantJobEnvelope({
          tenantId: suspendedTenant,
          jobType: 'events.notify',
          payload: {},
        }),
        async () => 'should-not-run'
      )
    ).rejects.toThrow(/not active/i);

    // Nonexistent tenant job blocked
    await expect(
      executor.runTenantJob(
        createTenantJobEnvelope({
          tenantId: missingTenant,
          jobType: 'events.notify',
          payload: {},
        }),
        async () => 'should-not-run'
      )
    ).rejects.toThrow(/does not exist/i);
  });
});
